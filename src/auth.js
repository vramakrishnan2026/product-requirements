// ================= Accounts, team list, spec access and OAuth for Claude / ChatGPT =================
// Switched on only when both secrets exist: RESEND_API_KEY (sends codes) and ADMIN_EMAILS (comma-separated).
// Until then the shared password and the /mcp/<MCP_TOKEN> address work as before.
const authOn = env => !!(env.RESEND_API_KEY && adminList(env).length);
const adminList = env => String(env.ADMIN_EMAILS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
const APP = 'Product Spec Configurator';
const MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR;
const WEB_TTL = 30 * DAY, ACCESS_TTL = HOUR, REFRESH_TTL = 60 * DAY;
const PW_ROUNDS = 100000; // the most Workers allows
const AUTH_SCHEMA = [
  'CREATE TABLE IF NOT EXISTS users (email TEXT PRIMARY KEY, name TEXT NOT NULL, pw TEXT NOT NULL, failed INTEGER NOT NULL DEFAULT 0, locked_until INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)',
  "CREATE TABLE IF NOT EXISTS team (email TEXT PRIMARY KEY, role TEXT NOT NULL DEFAULT 'member', added_by TEXT, added_at INTEGER NOT NULL)",
  'CREATE TABLE IF NOT EXISTS otps (email TEXT PRIMARY KEY, code_hash TEXT NOT NULL, expires_at INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, last_sent INTEGER NOT NULL, window_start INTEGER NOT NULL, sent INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, kind TEXT NOT NULL, email TEXT NOT NULL, client_id TEXT, expires_at INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS idx_sessions_email ON sessions(email)',
  'CREATE TABLE IF NOT EXISTS oauth_clients (id TEXT PRIMARY KEY, redirect_uris TEXT NOT NULL, created_at INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS oauth_codes (code_hash TEXT PRIMARY KEY, client_id TEXT NOT NULL, redirect_uri TEXT NOT NULL, challenge TEXT NOT NULL, email TEXT NOT NULL, expires_at INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS spec_access (spec_id TEXT NOT NULL, email TEXT NOT NULL, PRIMARY KEY (spec_id, email))',
];
const AUTH_MIGRATIONS = ['ALTER TABLE specs ADD COLUMN owner TEXT'];

class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const b64u = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const randomToken = () => b64u(crypto.getRandomValues(new Uint8Array(32)));
const sha = async s => b64u(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))));
function sameText(a, b) { let d = a.length ^ b.length; for (let i = 0; i < Math.min(a.length, b.length); i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
async function pbkdf2(password, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  return b64u(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PW_ROUNDS }, key, 256)));
}
async function hashPw(password) { const salt = crypto.getRandomValues(new Uint8Array(16)); return `${b64u(salt)}.${await pbkdf2(password, salt)}`; }
async function checkPw(password, stored) { const [salt, hash] = stored.split('.'); return sameText(await pbkdf2(password, unb64u(salt)), hash); }
function cleanEmail(v) {
  const e = String(v || '').trim().toLowerCase();
  if (e.length > 200 || !/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[a-z]{2,}$/.test(e)) throw new HttpError(400, 'Enter a valid work email.');
  return e;
}
// null = not allowed in; admins in ADMIN_EMAILS can never be locked out by the list
async function teamRole(env, email) {
  if (adminList(env).includes(email)) return 'admin';
  return (await env.DB.prepare('SELECT role FROM team WHERE email = ?').bind(email).first())?.role || null;
}
async function userFor(env, token, kind) {
  if (!token) return null;
  const r = await env.DB.prepare('SELECT s.email, u.name FROM sessions s JOIN users u ON u.email = s.email WHERE s.token_hash = ? AND s.kind = ? AND s.expires_at > ?').bind(await sha(token), kind, Date.now()).first();
  if (!r) return null;
  const role = await teamRole(env, r.email); // checked every time, so removing someone takes effect at once
  return role ? { email: r.email, name: r.name, admin: role === 'admin' } : null;
}
const cookieOf = req => (req.headers.get('cookie') || '').match(/(?:^|;\s*)psc_user=([\w-]+)/)?.[1];
const userCookie = (value, maxAge, url) => `psc_user=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${url.protocol === 'https:' ? '; Secure' : ''}`;
async function startSession(env, email, kind, ttl, clientId = null) {
  const t = randomToken();
  await env.DB.prepare('INSERT INTO sessions (token_hash, kind, email, client_id, expires_at) VALUES (?,?,?,?,?)').bind(await sha(t), kind, email, clientId, Date.now() + ttl).run();
  return t;
}

// ---- which specs a caller may use: { all } | { legacy } | { email, admin }
function specScope(who) {
  if (who.all || who.admin) return { sql: '1=1', args: [] };
  if (who.legacy) return { sql: 'owner IS NULL', args: [] }; // old token address: never sees specs that belong to a person
  return { sql: '(owner = ? OR id IN (SELECT spec_id FROM spec_access WHERE email = ?))', args: [who.email, who.email] };
}
async function findSpec(env, who, id) {
  const s = specScope(who);
  return env.DB.prepare(`SELECT * FROM specs WHERE id = ? AND ${s.sql}`).bind(id, ...s.args).first();
}

// ---- account API (only when sign-in is on). Returns a Response, or null if the path isn't ours.
async function accountApi(req, env, url, me) {
  const path = url.pathname, now = Date.now(), db = env.DB;
  const body = req.method === 'POST' ? await req.json().catch(() => ({})) || {} : {};
  if (req.method === 'GET' && path === '/api/me') return json({ user: me });
  if (req.method === 'POST' && path === '/api/code') {
    const email = cleanEmail(body.email);
    const o = await db.prepare('SELECT * FROM otps WHERE email = ?').bind(email).first();
    if (o && now - o.last_sent < MIN) throw new HttpError(429, 'Wait a minute before asking for another code.');
    const fresh = !o || now - o.window_start > HOUR, sent = fresh ? 0 : o.sent;
    if (sent >= 5) throw new HttpError(429, 'Too many codes requested. Try again in an hour.');
    const n = new Uint32Array(1); do crypto.getRandomValues(n); while (n[0] >= 4294000000);
    const code = String(n[0] % 1e6).padStart(6, '0');
    // same answer and same bookkeeping either way, so the page doesn't reveal who is on the list
    await db.prepare('INSERT INTO otps (email, code_hash, expires_at, attempts, last_sent, window_start, sent) VALUES (?,?,?,0,?,?,?) ON CONFLICT(email) DO UPDATE SET code_hash=excluded.code_hash, expires_at=excluded.expires_at, attempts=0, last_sent=excluded.last_sent, window_start=excluded.window_start, sent=excluded.sent')
      .bind(email, await sha(`${email}:${code}`), now + 10 * MIN, now, fresh ? now : o.window_start, sent + 1).run();
    if (await teamRole(env, email)) await sendCode(env, email, code);
    return json({ ok: true });
  }
  if (req.method === 'POST' && path === '/api/verify') {
    const email = cleanEmail(body.email), code = String(body.code || '').replace(/\s/g, ''), pw = String(body.password || ''), name = String(body.name || '').trim().slice(0, 80);
    if (!/^\d{6}$/.test(code)) throw new HttpError(400, 'Enter the 6-digit code from the email.');
    if (pw.length < 10) throw new HttpError(400, 'Use at least 10 characters for the password.');
    if (pw.length > 200) throw new HttpError(400, 'That password is too long.');
    // counts the try before checking, so parallel guesses can't get extra tries
    const o = await db.prepare('UPDATE otps SET attempts = attempts + 1 WHERE email = ? AND expires_at > ? AND attempts < 5 RETURNING code_hash').bind(email, now).first();
    if (!o) throw new HttpError(400, 'That code has expired or was already used. If you just chose a password, go to Sign in and use it. Otherwise ask for a new code.');
    if (!sameText(await sha(`${email}:${code}`), o.code_hash) || !(await teamRole(env, email))) throw new HttpError(400, 'That code isn’t right. Check the email, or ask for a new one.');
    const user = await db.prepare('SELECT name FROM users WHERE email = ?').bind(email).first();
    if (!user && name.length < 2) throw new HttpError(400, 'Enter your full name.');
    const hash = await hashPw(pw);
    await db.batch([
      db.prepare('INSERT INTO users (email, name, pw, created_at) VALUES (?,?,?,?) ON CONFLICT(email) DO UPDATE SET pw=excluded.pw, name=excluded.name, failed=0, locked_until=0').bind(email, name || user.name, hash, now),
      db.prepare('DELETE FROM otps WHERE email = ?').bind(email),
      db.prepare('DELETE FROM sessions WHERE email = ?').bind(email), // a reset signs out every device and app
    ]);
    return json({ ok: true }, 200, { 'set-cookie': userCookie(await startSession(env, email, 'web', WEB_TTL), WEB_TTL / 1000, url) });
  }
  if (req.method === 'POST' && path === '/api/login') {
    const email = cleanEmail(body.email), pw = String(body.password || '').slice(0, 200);
    const u = await db.prepare('SELECT * FROM users WHERE email = ?').bind(email).first();
    if (u && u.locked_until > now) throw new HttpError(429, 'Too many wrong passwords. Try again in 15 minutes, or use Forgot password.');
    const ok = u ? await checkPw(pw, u.pw) : (await hashPw(pw), false);
    if (!ok || !(await teamRole(env, email))) {
      if (u && !ok) await db.prepare('UPDATE users SET locked_until = CASE WHEN failed >= 4 THEN ? ELSE 0 END, failed = CASE WHEN failed >= 4 THEN 0 ELSE failed + 1 END WHERE email = ?').bind(now + 15 * MIN, email).run();
      throw new HttpError(401, 'Wrong email or password.');
    }
    await db.batch([
      db.prepare('UPDATE users SET failed = 0, locked_until = 0 WHERE email = ?').bind(email),
      db.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now), db.prepare('DELETE FROM oauth_codes WHERE expires_at < ?').bind(now), db.prepare('DELETE FROM otps WHERE window_start < ?').bind(now - DAY),
    ]);
    return json({ ok: true }, 200, { 'set-cookie': userCookie(await startSession(env, email, 'web', WEB_TTL), WEB_TTL / 1000, url) });
  }
  if (req.method === 'POST' && path === '/api/logout') {
    const t = cookieOf(req); if (t) await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha(t)).run();
    return json({ ok: true }, 200, { 'set-cookie': userCookie('', 0, url) });
  }
  if (!me) return json({ error: 'unauthorized' }, 401);

  if (path === '/api/oauth/approve' && req.method === 'POST') {
    const r = await checkAuthorize(env, new URLSearchParams(String(body.query || '')), url);
    if (r.error) throw new HttpError(400, r.error);
    const to = new URL(r.redirect);
    if (r.state) to.searchParams.set('state', r.state);
    to.searchParams.set('iss', url.origin);
    if (body.allow === true) {
      const code = randomToken();
      await db.prepare('INSERT INTO oauth_codes (code_hash, client_id, redirect_uri, challenge, email, expires_at) VALUES (?,?,?,?,?,?)').bind(await sha(code), r.client, r.redirect, r.challenge, me.email, now + 5 * MIN).run();
      to.searchParams.set('code', code);
    } else to.searchParams.set('error', 'access_denied');
    return json({ redirect: to.href });
  }

  if (path === '/api/team') {
    if (req.method === 'GET') {
      const { results } = await db.prepare('SELECT t.email, t.role, u.name FROM team t LEFT JOIN users u ON u.email = t.email ORDER BY t.email').all();
      const list = results.filter(r => !adminList(env).includes(r.email));
      for (const e of adminList(env)) list.unshift({ email: e, role: 'admin', fixed: true, name: (await db.prepare('SELECT name FROM users WHERE email = ?').bind(e).first())?.name || null });
      return json({ team: list });
    }
    if (!me.admin) throw new HttpError(403, 'Only an admin can change the team list.');
    if (req.method === 'POST') {
      const email = cleanEmail(body.email), role = body.role === 'admin' ? 'admin' : 'member';
      if (adminList(env).includes(email)) throw new HttpError(400, 'That person is already a permanent admin.');
      if (body.remove === true) await db.batch([db.prepare('DELETE FROM team WHERE email = ?').bind(email), db.prepare('DELETE FROM sessions WHERE email = ?').bind(email), db.prepare('DELETE FROM otps WHERE email = ?').bind(email)]);
      else await db.prepare('INSERT INTO team (email, role, added_by, added_at) VALUES (?,?,?,?) ON CONFLICT(email) DO UPDATE SET role = excluded.role').bind(email, role, me.email, now).run();
      return json({ ok: true });
    }
  }

  const share = path.match(/^\/api\/specs\/([\w-]+)\/people$/);
  if (share) {
    const spec = await findSpec(env, me, share[1]);
    if (!spec) return json({ error: 'Not found' }, 404);
    const mayShare = me.admin || spec.owner === me.email;
    if (req.method === 'POST') {
      if (!mayShare) throw new HttpError(403, 'Only the owner or an admin can change who has access.');
      const email = cleanEmail(body.email);
      if (body.remove === true) await db.prepare('DELETE FROM spec_access WHERE spec_id = ? AND email = ?').bind(spec.id, email).run();
      else {
        if (!(await teamRole(env, email))) throw new HttpError(400, 'That person isn’t on the approved team list. Ask an admin to add them first.');
        if (body.owner === true) await db.batch([db.prepare('UPDATE specs SET owner = ? WHERE id = ?').bind(email, spec.id), db.prepare('DELETE FROM spec_access WHERE spec_id = ? AND email = ?').bind(spec.id, email)]);
        else if (email !== spec.owner) await db.prepare('INSERT OR IGNORE INTO spec_access (spec_id, email) VALUES (?,?)').bind(spec.id, email).run();
      }
    }
    const { results } = await db.prepare('SELECT email FROM spec_access WHERE spec_id = ? ORDER BY email').bind(spec.id).all();
    const owner = (await db.prepare('SELECT owner FROM specs WHERE id = ?').bind(spec.id).first()).owner;
    return json({ owner, people: results.map(r => r.email), mayShare });
  }
  return null;
}
async function sendCode(env, to, code) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env.EMAIL_FROM || `${APP} <login@mail.goarena.in>`, to: [to], subject: `Your ${APP} code: ${code}`,
      text: `Your ${APP} code is ${code}\n\nIt expires in 10 minutes. If you didn't ask for it, ignore this email.`,
      html: `<div style="font-family:Segoe UI,Arial,sans-serif;font-size:15px;color:#14233b"><p>Your ${APP} code is:</p><p style="font-size:30px;font-weight:700;letter-spacing:6px;margin:12px 0">${code}</p><p style="color:#51617a">It expires in 10 minutes. If you didn't ask for it, ignore this email.</p></div>` }),
  });
  if (!res.ok) { console.error('Resend error', res.status, await res.text().catch(() => '')); throw new HttpError(502, 'Couldn’t send the email. Try again in a minute.'); }
}

// ---- OAuth: only Claude, ChatGPT and Claude Code on the person's own computer may connect
function appFor(uri) {
  let u; try { u = new URL(uri); } catch { return null; }
  if (u.username || u.password || u.hash) return null;
  if (u.protocol === 'https:' && ['claude.ai', 'claude.com'].includes(u.host)) return 'Claude';
  if (u.protocol === 'https:' && u.host === 'chatgpt.com') return 'ChatGPT';
  if (u.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(u.hostname)) return 'an app on this computer';
  return null;
}
const loopback = uri => { const u = new URL(uri); return u.protocol === 'http:' ? `${u.hostname}${u.pathname}` : uri; }; // local apps pick a new port each time
async function checkAuthorize(env, q, url) {
  const client = await env.DB.prepare('SELECT * FROM oauth_clients WHERE id = ?').bind(q.get('client_id') || '').first();
  const redirect = q.get('redirect_uri') || '', app = appFor(redirect);
  if (!client || !app || !JSON.parse(client.redirect_uris).some(u => loopback(u) === loopback(redirect))) return { error: 'This connection request isn’t valid. Go back to Claude or ChatGPT and connect again.' };
  if (q.get('response_type') !== 'code' || q.get('code_challenge_method') !== 'S256' || !/^[\w-]{43}$/.test(q.get('code_challenge') || '')) return { error: 'This app asked to connect in a way that isn’t supported.' };
  if (q.get('resource') && !okResource(q.get('resource'), url)) return { error: 'This connection request is for a different service.' };
  return { client: client.id, redirect, app, challenge: q.get('code_challenge'), state: q.get('state') };
}
const okResource = (r, url) => [url.origin, `${url.origin}/mcp`].includes(r.replace(/\/$/, ''));
function wellKnown(url) {
  if (url.pathname.startsWith('/.well-known/oauth-protected-resource')) return json({ resource: `${url.origin}/mcp`, authorization_servers: [url.origin], bearer_methods_supported: ['header'], scopes_supported: ['specs'], resource_name: APP });
  if (/^\/\.well-known\/(oauth-authorization-server|openid-configuration)/.test(url.pathname)) return json({
    issuer: url.origin, authorization_endpoint: `${url.origin}/authorize`, token_endpoint: `${url.origin}/token`, registration_endpoint: `${url.origin}/register`,
    response_types_supported: ['code'], grant_types_supported: ['authorization_code', 'refresh_token'], code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none'], scopes_supported: ['specs'], authorization_response_iss_parameter_supported: true });
  return json({ error: 'Not found' }, 404);
}
async function registerClient(req, env) {
  const b = await req.json().catch(() => null), uris = b?.redirect_uris;
  if (!Array.isArray(uris) || !uris.length || uris.length > 10 || !uris.every(u => typeof u === 'string' && u.length < 500 && appFor(u))) return json({ error: 'invalid_redirect_uri', error_description: 'Only Claude and ChatGPT can connect.' }, 400);
  await env.DB.prepare('DELETE FROM oauth_clients WHERE created_at < ? AND id NOT IN (SELECT client_id FROM sessions WHERE client_id IS NOT NULL)').bind(Date.now() - 30 * DAY).run();
  const id = randomToken();
  await env.DB.prepare('INSERT INTO oauth_clients (id, redirect_uris, created_at) VALUES (?,?,?)').bind(id, JSON.stringify(uris), Date.now()).run();
  return json({ client_id: id, client_id_issued_at: Math.floor(Date.now() / 1000), redirect_uris: uris, client_name: appFor(uris[0]), grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none', scope: 'specs' }, 201);
}
async function tokenEndpoint(req, env, url) {
  const raw = await req.text();
  let q; try { q = (req.headers.get('content-type') || '').includes('json') ? new URLSearchParams(JSON.parse(raw)) : new URLSearchParams(raw); } catch { q = new URLSearchParams(); }
  const no = (error, d) => json({ error, error_description: d }, 400), now = Date.now(), client = q.get('client_id') || '';
  if (q.get('resource') && !okResource(q.get('resource'), url)) return no('invalid_target', 'Unknown resource');
  let email;
  if (q.get('grant_type') === 'authorization_code') {
    // deleted as it is read, so a code works once
    const c = await env.DB.prepare('DELETE FROM oauth_codes WHERE code_hash = ? RETURNING *').bind(await sha(q.get('code') || '')).first();
    if (!c || c.expires_at < now || c.client_id !== client || c.redirect_uri !== q.get('redirect_uri') || !sameText(await sha(q.get('code_verifier') || ''), c.challenge)) return no('invalid_grant', 'Connect again');
    email = c.email;
  } else if (q.get('grant_type') === 'refresh_token') {
    const h = await sha(q.get('refresh_token') || '');
    const s = await env.DB.prepare("SELECT * FROM sessions WHERE token_hash = ? AND kind = 'refresh' AND expires_at > ?").bind(h, now).first();
    if (!s || s.client_id !== client) return no('invalid_grant', 'Sign in again');
    email = s.email;
    await env.DB.prepare('UPDATE sessions SET expires_at = MIN(expires_at, ?) WHERE token_hash = ?').bind(now + MIN, h).run(); // a minute's grace if the reply gets lost
  } else return no('unsupported_grant_type');
  if (!(await teamRole(env, email))) return no('invalid_grant', 'No longer on the team list');
  return json({ access_token: await startSession(env, email, 'access', ACCESS_TTL, client), token_type: 'Bearer', expires_in: ACCESS_TTL / 1000, refresh_token: await startSession(env, email, 'refresh', REFRESH_TTL, client), scope: 'specs' });
}
