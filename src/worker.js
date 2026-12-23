// Product Spec Configurator — Cloudflare Worker (Phase 1)
// Bindings expected:
//   DB               D1 database (product-spec-db)
//   ACCESS_PASSWORD  secret: the shared password
//   SESSION_SECRET   secret (optional but recommended): random string used to sign login cookies
//   MCP_TOKEN        secret (optional): enables the old token address /mcp/<MCP_TOKEN>. Delete it once everyone signs in.
//   RESEND_API_KEY   secret: sends sign-in codes  } both set = personal sign-in is on (src/auth.js)
//   ADMIN_EMAILS     secret: permanent admins     }
//
// The page HTML is injected at build time (see build.mjs) as HTML below.

const HTML = "__HTML__";
const SCHEMA = "__SCHEMA__";
let schemaReady = null; // creates tables on first request (safe to repeat)

// ---- shared form definition (src/form.js, inlined at build) ----
/*__FORM__*/

/*__AUTH__*/


const COOKIE = 'psc_session';
const SESSION_DAYS = 30;
const enc = new TextEncoder();

export default {
  async fetch(req, env) {
    try {
      return await route(req, env);
    } catch (err) {
      if (err instanceof HttpError) return json({ error: err.message }, err.status);
      console.error(err);
      return json({ error: 'Server error: ' + (err.message || err) }, 500);
    }
  },
};

async function route(req, env) {
  const url = new URL(req.url);
  const path = url.pathname;
  const method = req.method;

  const on = authOn(env);
  if (path.startsWith('/.well-known/')) return on ? wellKnown(url) : json({ error: 'Not found' }, 404);
  if (on && method === 'POST' && (path === '/register' || path === '/token')) {
    await ready(env);
    return path === '/register' ? registerClient(req, env) : tokenEndpoint(req, env, url);
  }

  if (path === '/mcp' || path.startsWith('/mcp/')) {
    if (!env.DB) return json({ error: 'D1 binding "DB" is not set' }, 500);
    await ready(env);
    return handleMcp(req, env, url);
  }

  if (!path.startsWith('/api/')) {
    let connect = null;
    if (on && path === '/authorize') { await ready(env); const r = await checkAuthorize(env, url.searchParams, url); connect = r.error ? { error: r.error } : { app: r.app }; }
    const boot = JSON.stringify({ signIn: on, connect }).replace(/</g, '\\u003c');
    return new Response(HTML.replace('{"signIn":false}', () => boot), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', ...securityHeaders() } });
  }

  if (!on && !env.ACCESS_PASSWORD) return json({ error: 'ACCESS_PASSWORD secret is not set on this Worker' }, 500);
  if (!env.DB) return json({ error: 'D1 binding "DB" is not set on this Worker' }, 500);
  await ready(env);

  // ---- auth ----
  let who = { all: true };
  if (on) {
    // the browser sends Origin on every change; anything from another site is refused
    if (method !== 'GET' && req.headers.get('origin') !== url.origin) return json({ error: 'Request blocked' }, 403);
    who = await userFor(env, cookieOf(req), 'web');
    const r = await accountApi(req.clone(), env, url, who);
    if (r) return r;
  } else {
  if (path === '/api/me') return json({ user: null });
  if (path === '/api/login' && method === 'POST') {
    const { password } = await req.json().catch(() => ({}));
    if (!(await safeEqual(String(password || ''), env.ACCESS_PASSWORD, env))) {
      await new Promise(r => setTimeout(r, 600)); // slow down guessing
      return json({ error: 'Wrong password' }, 401);
    }
    const exp = Date.now() + SESSION_DAYS * 864e5;
    const token = `${exp}.${await sign(String(exp), env)}`;
    return json({ ok: true }, 200, { 'set-cookie': cookie(token, SESSION_DAYS * 86400, url) });
  }
  if (path === '/api/logout' && method === 'POST') {
    return json({ ok: true }, 200, { 'set-cookie': cookie('', 0, url) });
  }
  if (!(await authed(req, env))) return json({ error: 'unauthorized' }, 401);
  }

  // ---- data ----
  if (path === '/api/families' && method === 'GET') {
    const { results } = await env.DB.prepare('SELECT id, name, notes FROM product_families WHERE active = 1 ORDER BY sort_order, name').all();
    return json({ families: results });
  }

  if (path === '/api/specs' && method === 'GET') {
    const { results } = await env.DB.prepare(
      `SELECT id, title, product_type, product_family, status, requested_by, owner, created_at, updated_at FROM specs WHERE ${specScope(who).sql} ORDER BY updated_at DESC LIMIT 500`
    ).bind(...specScope(who).args).all();
    return json({ specs: results });
  }

  if (path === '/api/specs' && method === 'POST') {
    const body = await readSpecBody(req);
    if (body.error) return json(body, 400);
    return json({ spec: await saveSpec(env, null, body.data, body.status, null, who.email) }, 201);
  }

  const m = path.match(/^\/api\/specs\/([\w-]+)(\/history)?$/);
  if (m) {
    const id = m[1];
    const existing = await findSpec(env, who, id);
    if (!existing) return json({ error: 'Not found' }, 404);

    if (m[2] && method === 'GET') {
      const { results } = await env.DB.prepare('SELECT status, saved_at, data FROM spec_history WHERE spec_id = ? ORDER BY saved_at DESC LIMIT 50').bind(id).all();
      return json({ history: results.map(h => ({ ...h, data: JSON.parse(h.data) })) });
    }
    if (method === 'GET') return json({ spec: await getSpec(env, id) });

    if (method === 'PUT') {
      const body = await readSpecBody(req);
      if (body.error) return json(body, 400);
      return json({ spec: await saveSpec(env, id, body.data, body.status, existing) });
    }

    if (method === 'DELETE') {
      if (!who.all && !who.admin && existing.owner !== who.email) return json({ error: 'Only the owner or an admin can delete this' }, 403);
      await env.DB.batch([
        env.DB.prepare('DELETE FROM spec_access WHERE spec_id = ?').bind(id),
        env.DB.prepare('DELETE FROM spec_values WHERE spec_id = ?').bind(id),
        env.DB.prepare('DELETE FROM spec_history WHERE spec_id = ?').bind(id),
        env.DB.prepare('DELETE FROM specs WHERE id = ?').bind(id),
      ]);
      return json({ ok: true });
    }
  }

  return json({ error: 'Not found' }, 404);
}

// ---------------- saving (shared by the page and MCP) ----------------
async function saveSpec(env, id, data, status, existing, owner = null) {
  const row = specColumns({ data, status });
  if (!id) {
    id = newId();
    await env.DB.batch([
      env.DB.prepare('INSERT INTO specs (id, title, product_type, product_family, status, requested_by, data, owner) VALUES (?,?,?,?,?,?,?,?)')
        .bind(id, row.title, row.product_type, row.product_family, row.status, row.requested_by, row.data, owner),
      ...flattenStatements(env, id, data),
    ]);
  } else {
    await env.DB.batch([
      env.DB.prepare('INSERT INTO spec_history (spec_id, data, status) VALUES (?,?,?)').bind(id, existing.data, existing.status),
      env.DB.prepare(`UPDATE specs SET title=?, product_type=?, product_family=?, status=?, requested_by=?, data=?, updated_at=datetime('now') WHERE id=?`)
        .bind(row.title, row.product_type, row.product_family, row.status, row.requested_by, row.data, id),
      env.DB.prepare('DELETE FROM spec_values WHERE spec_id = ?').bind(id),
      ...flattenStatements(env, id, data),
    ]);
  }
  return getSpec(env, id);
}

// ---------------- MCP (ChatGPT plugin / Claude connector) ----------------
const MCP_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const FIELDS = Object.fromEntries(SECTIONS.flatMap(s => s.fields.map(f => [f.key, { ...f, section: s.id }])));

const INTERVIEW_GUIDE = `You are interviewing a product manager to capture a new product requirement for the Product Spec Configurator (building-automation hardware: thermostats, sensors, controllers, I/O modules).
Workflow:
1. Call get_spec_form first. It lists every question (key, label, type, allowed option values, and showIf conditions). Ask only questions whose showIf conditions are met by answers so far.
2. Ask whether to start a new requirement or continue one (list_specs / get_spec).
3. Why and What come right after the overview: ask open questions (why is this needed, for whom, what exists today, markets; what will the product do, for which equipment and applications), then read back a short Why and What in the user's own words and save them as why.text and what.text after they confirm.
4. The form adapts to the product and you control its sections: follow how_to in the get_spec_form result. After Overview, Why and What, use only the library sections that fit, add fields and new sections where something is missing, and set the order. Ask one short question at a time (this often runs in voice). Accept "skip" and "not sure" and move on, or offer to ask engineering.
5. Follow branches: e.g. RS-485 selected -> ask its protocols; Modbus RTU -> ask role; display other than none/LED -> ask size and orientation; reuse plastics = yes -> ask which family, no/tbd -> ask for an enclosure description.
6. Map spoken answers to the exact option values from get_spec_form. If an answer is ambiguous or doesn't fit (e.g. a thermostat described as a sensor, conflicting numbers), ask a clarifying question; never guess.
7. Save progress with save_spec after each section (merge=true), so nothing is lost if the call drops. The first save needs overview.title.
8. When a profile with its own section is selected (e.g. 2-pipe or 4-pipe FCU), call get_profile. Walk through it group by group: give a one-line summary of the group's features and ask "standard, or anything to change or drop?". Record only exceptions: prof.<profile>.<feature> = chg with prof.<profile>.<feature>.notes, or = no. Unanswered features count as Standard. Mention "to confirm" items only if the user asks.
9. Put every requirement in its own field; use extra.fields for anything the form lacks. Ask the user before creating a new section. There is no open-questions list: settle product decisions in the interview and word the rest as requests to engineering (need: engineering).
10. If save_spec returns rejected answers, fix and save them again; over-long text is rejected, not shortened. Before finishing, go through unanswered_in_these_sections and ask the follow-ups that matter (protocols, ports and uses of each interface, battery, mounting).
11. At the end, read back a short summary, ask for corrections, set status to "submitted" if the user agrees, and give them the page link returned by save_spec.`;

const TOOLS = [
  { name: 'get_spec_form',
    description: 'Use this first in every requirements interview. Returns all sections and questions of the product requirement form: field keys, labels, types, allowed option values and showIf conditions (which earlier answers make a question relevant).',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, title: 'Get requirement form' } },
  { name: 'get_profile',
    description: 'Use this when a control profile (e.g. 2-pipe or 4-pipe FCU) is selected, before asking about its features. Returns the profile summary, default port mapping and each reusable feature with its standard behaviour, tuner defaults and open points.',
    inputSchema: { type: 'object', properties: { profile: { type: 'string', enum: Object.keys(PROFILES), description: 'Profile id as used in fw.profiles' } }, required: ['profile'], additionalProperties: false },
    annotations: { readOnlyHint: true, title: 'Get profile' } },
  { name: 'list_specs',
    description: 'Use this when the user wants to continue, review or find an existing product requirement. Returns saved requirements (id, title, status, last updated), newest first.',
    inputSchema: { type: 'object', properties: { search: { type: 'string', description: 'Optional text to filter by title or requester' } }, additionalProperties: false },
    annotations: { readOnlyHint: true, title: 'List requirements' } },
  { name: 'get_spec',
    description: 'Use this to load one saved requirement with all its answers, e.g. to continue an interview or summarise it.',
    inputSchema: { type: 'object', properties: { id: { type: 'string', description: 'Requirement id from list_specs or save_spec' } }, required: ['id'], additionalProperties: false },
    annotations: { readOnlyHint: true, title: 'Get requirement' } },
  { name: 'save_spec',
    description: 'Use this to save answers to a product requirement. Omit id to create a new one (answers must then include overview.title). With merge=true (default) only the given keys change; pass null for a key to clear it. Values must use field keys and option values from get_spec_form. Returns the saved requirement, any rejected answers with reasons, the questions still unanswered, and a link to the page.',
    inputSchema: { type: 'object', properties: {
      id: { type: 'string', description: 'Existing requirement id; omit to create a new one' },
      answers: { type: 'object', additionalProperties: true, description: 'Map of field key -> value. text/textarea/date: string; number: number; select: one option value; multi: array of option values; ynt: "yes" | "no" | "tbd"; features: array of {name, need, notes}' },
      status: { type: 'string', enum: ['draft', 'submitted', 'in_review', 'approved', 'archived'], description: 'Defaults to the current status (draft for new)' },
      merge: { type: 'boolean', description: 'Merge with saved answers (default true). false replaces all answers.' } },
      required: ['answers'], additionalProperties: false },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, title: 'Save requirement' } },
];

async function handleMcp(req, env, url) {
  const token = url.pathname.slice(5).replace(/\/$/, '');
  let who;
  if (authOn(env) && !token) {
    const bearer = (req.headers.get('authorization') || '').match(/^Bearer\s+([\w-]+)$/i)?.[1];
    who = await userFor(env, bearer, 'access');
    if (!who) return json({ error: 'Sign in to use this' }, 401, { 'www-authenticate': `Bearer ${bearer ? 'error="invalid_token", ' : ''}resource_metadata="${url.origin}/.well-known/oauth-protected-resource/mcp", scope="specs"` });
  } else {
    if (!env.MCP_TOKEN) return json({ error: 'MCP is not enabled: set the MCP_TOKEN secret on this Worker' }, authOn(env) ? 404 : 503);
    if (!(await safeEqual(token, env.MCP_TOKEN, env))) return json({ error: 'Not found' }, 404);
    who = authOn(env) ? { legacy: true } : { all: true };
  }
  if (req.method === 'GET' && !(req.headers.get('accept') || '').includes('text/event-stream')) {
    // Opening the URL in a browser: quick health check
    return json({ ok: true, mcp: 'ready', server: 'product-spec-configurator', tools: TOOLS.map(t => t.name) });
  }
  if (req.method === 'GET' || req.method === 'DELETE' || req.method === 'HEAD') return new Response(null, { status: 405, headers: { allow: 'POST' } });
  if (req.method !== 'POST') return new Response(null, { status: 405 });

  const msg = await req.json().catch(() => null);
  if (!msg) return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400);
  if (Array.isArray(msg)) {
    const out = (await Promise.all(msg.map(m => mcpMessage(m, env, url, who)))).filter(Boolean);
    return out.length ? json(out) : new Response(null, { status: 202 });
  }
  const res = await mcpMessage(msg, env, url, who);
  return res ? json(res) : new Response(null, { status: 202 });
}

async function mcpMessage(msg, env, url, who) {
  const { id, method, params = {} } = msg || {};
  const isNotification = id === undefined || id === null;
  const ok = result => isNotification ? null : { jsonrpc: '2.0', id, result };
  const fail = (code, message) => isNotification ? null : { jsonrpc: '2.0', id, error: { code, message } };
  try {
    switch (method) {
      case 'initialize': {
        const v = MCP_VERSIONS.includes(params.protocolVersion) ? params.protocolVersion : MCP_VERSIONS[0];
        return ok({ protocolVersion: v, capabilities: { tools: { listChanged: false } },
          serverInfo: { name: 'product-spec-configurator', title: 'Product Spec Configurator', version: '1.0.0' },
          instructions: INTERVIEW_GUIDE });
      }
      case 'ping': return ok({});
      case 'tools/list': return ok({ tools: TOOLS });
      case 'tools/call': {
        const r = await callTool(params.name, params.arguments || {}, env, url, who);
        return ok({ content: [{ type: 'text', text: JSON.stringify(r.data) }], structuredContent: r.data, isError: !!r.isError });
      }
      default:
        if (method?.startsWith('notifications/')) return null;
        return fail(-32601, `Method not found: ${method}`);
    }
  } catch (e) {
    console.error(e);
    return isNotification ? null : { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: 'Error: ' + e.message }], isError: true } };
  }
}

async function familyOptions(env) {
  const { results } = await env.DB.prepare('SELECT id, name FROM product_families WHERE active = 1 ORDER BY sort_order, name').all();
  return [...results.map(r => ({ v: r.id, l: r.name })), { v: 'tbd', l: 'TBD' }];
}
const optionsOf = (f, fams) => f.options === '@families' ? fams : (f.options || []);

function condOk(c, d) {
  const v = d[c.k];
  if ('eq' in c) return v === c.eq;
  if ('in' in c) return c.in.includes(v);
  if ('has' in c) return Array.isArray(v) && v.includes(c.has);
  if ('lacks' in c) return !(Array.isArray(v) && v.includes(c.lacks));
  if ('gt' in c) return Number(v) > c.gt;
  return true;
}
const fieldVisible = (f, d) => f.hidden || f.legacy || !f.showIf || [].concat(f.showIf).every(c => condOk(c, d));

function describeCond(c) {
  if ('eq' in c) return `${c.k} = ${c.eq}`;
  if ('in' in c) return `${c.k} in [${c.in.join(', ')}]`;
  if ('has' in c) return `${c.k} includes ${c.has}`;
  if ('lacks' in c) return `${c.k} does not include ${c.lacks}`;
  if ('gt' in c) return `${c.k} > ${c.gt}`;
  return '';
}

const MAX_TEXT = 5000; // longer answers are rejected with a reason, never cut
function checkValue(f, v, fams) {
  const allowed = optionsOf(f, fams).map(o => o.v);
  switch (f.type) {
    case 'text': case 'textarea': case 'date':
      if (typeof v !== 'string') return { err: 'expected a string' };
      if (f.legacy) return { err: 'this field is closed. Decided facts go in their section; use extra.fields for the rest, one row each, with need "engineering" for a request to engineering, "proposed" for suggested parts, "estimate" for estimates. Pass null here to clear the old text' };
      if (!['why.text', 'what.text'].includes(f.key) && v.length > (f.type === 'textarea' ? 1200 : 300)) return { err: `not saved: ${v.length} characters is too long for "${f.label}". Split it into separate fields; use extra.fields for anything without one` };
      return v.length > MAX_TEXT ? { err: `too long: ${v.length} characters, limit ${MAX_TEXT}. Not saved. Move requirements to their own fields or feat.custom, or shorten it` } : { v };
    case 'number': {
      const n = typeof v === 'string' ? Number(v) : v;
      return typeof n === 'number' && isFinite(n) && n >= 0 ? { v: n } : { err: 'expected a number >= 0' };
    }
    case 'select': case 'feature':
      return allowed.includes(v) ? { v } : { err: `expected one of: ${allowed.join(', ')}` };
    case 'multi': {
      const arr = Array.isArray(v) ? v : [v];
      const bad = arr.filter(x => !allowed.includes(x));
      return bad.length ? { err: `unknown option(s) ${bad.join(', ')}; allowed: ${allowed.join(', ')}` } : { v: [...new Set(arr)] };
    }
    case 'yesno': case 'ynt': {
      const ok = f.type === 'ynt' ? ['yes', 'no', 'tbd'] : ['yes', 'no'];
      return ok.includes(v) ? { v } : { err: `expected one of: ${ok.join(', ')}` };
    }
    case 'features': {
      if (!Array.isArray(v)) return { err: 'expected an array of {name, need, notes}' };
      const long = v.find(r => r && (String(r.name || '').trim().length > 200 || String(r.notes || '').length > 1000));
      if (long) return { err: `feature "${String(long.name).slice(0, 60)}" is too long (name limit 200, notes limit 1000 characters). Not saved` };
      const rows = v.filter(r => r && typeof r.name === 'string' && r.name.trim()).map(r => ({
        name: r.name.trim(), need: ['required', 'nice', 'no', 'tbd'].includes(r.need) ? r.need : 'tbd', notes: String(r.notes || '') }));
      return { v: rows };
    }
  }
  return { err: 'unsupported field type' };
}

// Added fields: rows are matched on section + label, so a save only touches the rows it names.
function mergeExtras(current, rows, rejected) {
  const out = [...(current || [])];
  if (!Array.isArray(rows)) { rejected.push({ key: 'extra.fields', reason: 'expected an array of {section, label, value, need}' }); return out; }
  for (const r of rows) {
    const label = String(r?.label ?? '').trim(), section = resolveSection(r?.section);
    const bad = reason => rejected.push({ key: 'extra.fields', section, label, reason });
    if (!label || !section) { bad('section and label are required'); continue; }
    const i = out.findIndex(x => x.section.toLowerCase() === section.toLowerCase() && x.label.toLowerCase() === label.toLowerCase());
    if (r.value === null) { if (i >= 0) out.splice(i, 1); continue; }
    const value = Array.isArray(r.value) ? r.value.join('\n') : String(r.value ?? '').trim();
    const need = r.need === undefined ? (i >= 0 ? out[i].need : 'required') : r.need;
    if (!(need in EXTRA_NEEDS)) { bad(`need must be one of: ${Object.keys(EXTRA_NEEDS).join(', ')}`); continue; }
    if (!value) { bad('value is required (pass null to remove the row)'); continue; }
    if (NO_EXTRAS.includes(section)) { bad('fields cannot be added to this section; pick a library section or name a new one'); continue; }
    if (section.length > 60 || label.length > 80 || value.length > 600) { bad('too long: section 60, label 80, value 600 characters. Use one row per fact'); continue; }
    const exists = SECTIONS.some(s => s.id === section) || out.some(x => x.section.toLowerCase() === section.toLowerCase());
    if (!exists && r.section_approved !== true) { bad(`"${section}" would be a new section and the user has not approved it. Ask them, e.g. "I'd like to add a section called ${section} for this. OK?", then resend with section_approved: true. If they say no, use the section they prefer`); continue; }
    const same = need === 'required' && SECTIONS.find(s => s.id === section)?.fields.find(f => f.label.toLowerCase() === label.toLowerCase());
    if (same) { bad(`the form already has this field: use key ${same.key}`); continue; }
    const row = { section: i >= 0 ? out[i].section : out.find(x => x.section.toLowerCase() === section.toLowerCase())?.section || section, label, value, need };
    if (i >= 0) out[i] = row; else out.push(row);
  }
  return out;
}
function checkLayout(v) {
  if (!Array.isArray(v)) return { err: 'expected an array of {section, title, hidden}, in display order' };
  const out = [];
  for (const e of v) {
    const o = typeof e === 'string' ? { section: e } : e || {}, section = resolveSection(o.section);
    if (!section) return { err: 'every entry needs a section (library id or the name of an added section)' };
    if (SECTIONS.find(s => s.id === section)?.core) continue; // Overview, Why and What stay first
    if (String(o.title || '').length > 60) return { err: 'section titles are limited to 60 characters' };
    out.push({ section, ...(o.title ? { title: String(o.title).trim() } : {}), ...(o.hidden === true ? { hidden: true } : {}) });
  }
  return { v: out };
}
const sectionView = d => specSections(d).map(s => ({ section: s.key, title: s.title, ...(s.hidden ? { hidden: true } : {}) }));
function cleanupHint(d) {
  const old = ['notes.open', 'notes.proposed'].filter(k => d[k]);
  return old.length ? `${old.join(' and ')} hold old free-text notes that no longer appear in the document. Sort every item: decided facts into their section, requests to engineering, proposals and estimates into extra.fields. Skip anything already recorded, settle product decisions with the user, then set these keys to null` : undefined;
}
const HOW_TO = `This form adapts to the product, and you control its sections.
- Always present: overview, why, what. Every other section is a library section: use it only if its use_when fits this product. It appears by itself once you save an answer in it. Do not ask about, or fill with zeros/"none"/"not applicable", a section that does not apply; leave it out.
- Something important has no field or no section? Add it: answers["extra.fields"] = [{section, label, value, need}]. section is a library id (adds a field to that section) or a new name. need: required (default) | preferred (nice to have) | engineering (see below) | proposed (suggested part or design, not a requirement) | estimate. Rows are matched on section + label: send only new or changed rows; value null removes one. One fact per row, short label, short value.
- Prefer an existing section: power sources and battery go in power; screen, touch, buttons, camera and audio in display (User interface); radios and ports in comms (Connectivity). Only when none fits, propose a new section BY NAME and wait for the user to approve it; then send its first row with section_approved: true. If they decline, use the section they choose. Never create one silently.
- Order, rename or hide sections: answers["form.sections"] = [{section, title?, hidden?}] in the order you want; it replaces the previous layout. Overview, Why and What stay first. Put what matters most for this product first. Ask before you rename a section or hide one that has answers.
- There is no open-questions section. First settle every product decision with the user in this interview. What truly needs engineering becomes a row with need "engineering" in the section it belongs to: label = the topic, value = a clear request that says what product needs and why, with the target or constraint, e.g. "Target is 2 hours of backup; current estimate is 49-72 minutes. Please confirm the battery capacity needed, or the runtime achievable." Never write "TBD", "open" or "unclear". When engineering answers, save the same row again with the answer as value and need "required" (or save the library field and remove the row).
- Working from a document: list its facts, put each in a library field or an extra field, then ask about gaps and conflicts one at a time. If leftovers need a new section, propose it first.
- Finish by checking the "sections" returned by save_spec: would a reader who knows nothing about this product find each fact where they expect it?`;

async function callTool(name, args, env, url, who) {
  const base = `${url.origin}/`;
  if (name === 'get_spec_form') {
    const fams = await familyOptions(env);
    return { data: { how_to: HOW_TO, note: 'Profile sections (Profile: …) list each reusable control feature; values std (default) | chg | no. Call get_profile for the standard behaviour text before discussing a profile.',
      sections: SECTIONS.map(s => ({ id: s.id, title: s.title, always_present: s.core || undefined, use_when: s.when, note: s.desc || undefined, later_phase: s.phase || undefined,
      ask_only_if: s.profile ? `fw.profiles includes ${s.profile}` : undefined,
      features_by_group: s.profile ? s.fields.filter(f => f.type === 'feature').reduce((g, f) => ((g[f.group] ||= []).push(f.key.split('.').pop()), g), {}) : undefined,
      key_pattern: s.profile ? `prof.${s.profile}.<feature>` : undefined,
      values: s.profile ? 'std (default) | chg (then set <key>.notes) | no; free text in prof.' + s.profile + '.other' : undefined,
      questions: s.profile ? undefined : s.fields.filter(f => !f.hidden && !f.legacy).map(f => ({ key: f.key, label: f.label, type: f.type, unit: f.unit, hint: f.hint,
        options: f.options ? optionsOf(f, fams).map(o => ({ value: o.v, label: o.l })) : undefined,
        ask_only_if: f.showIf ? [].concat(f.showIf).map(describeCond).join(' AND ') : undefined })) })) } };
  }
  if (name === 'get_profile') {
    const P = PROFILES[args.profile];
    if (!P) return { isError: true, data: { error: `Unknown profile. Available: ${Object.keys(PROFILES).join(', ')}` } };
    return { data: { profile: args.profile, name: P.name, summary: P.summary, typical_io: P.typicalIO, port_sets: P.portSets,
      features: profileFeatures(args.profile).map(f => { return { key: `prof.${args.profile}.${f.id}`, name: f.name, group: f.group, standard_behaviour: f.behaviour, tuner_defaults: f.tuners, to_confirm: f.confirm.length ? f.confirm : undefined }; }) } };
  }
  if (name === 'list_specs') {
    const q = `%${String(args.search || '').toLowerCase()}%`;
    const { results } = await env.DB.prepare(
      `SELECT id, title, status, requested_by, updated_at FROM specs WHERE (lower(title) LIKE ? OR lower(coalesce(requested_by,'')) LIKE ?) AND ${specScope(who).sql} ORDER BY updated_at DESC LIMIT 50`).bind(q, q, ...specScope(who).args).all();
    return { data: { specs: results.map(r => ({ ...r, link: `${base}#spec/${r.id}` })) } };
  }
  if (name === 'get_spec') {
    const s = await findSpec(env, who, String(args.id || '')) && await getSpec(env, String(args.id));
    if (!s) return { isError: true, data: { error: 'No requirement with that id. Use list_specs.' } };
    return { data: { id: s.id, title: s.title, status: s.status, updated_at: s.updated_at, sections: sectionView(s.data), cleanup_needed: cleanupHint(s.data), answers: s.data, link: `${base}#spec/${s.id}` } };
  }
  if (name === 'save_spec') {
    const answers = args.answers && typeof args.answers === 'object' && !Array.isArray(args.answers) ? args.answers : null;
    if (!answers) return { isError: true, data: { error: 'answers must be an object of field key -> value' } };
    let existing = null, data = {};
    if (args.id) {
      existing = await findSpec(env, who, String(args.id));
      if (!existing) return { isError: true, data: { error: 'No requirement with that id. Omit id to create a new one.' } };
      if (args.merge !== false) data = JSON.parse(existing.data);
    }
    const fams = await familyOptions(env);
    const rejected = [];
    if (data['overview.problem'] && !data['why.text']) { data['why.text'] = data['overview.problem']; }
    delete data['overview.problem'];
    for (const [k0, v] of Object.entries(answers)) {
      if (k0 === 'overview.problem' && 'why.text' in answers) continue;
      const k = k0 === 'overview.problem' ? 'why.text' : k0;
      const f = FIELDS[k];
      if (!f) { rejected.push({ key: k, reason: 'unknown field key (see get_spec_form)' }); continue; }
      if (v === null || v === '' || (Array.isArray(v) && !v.length)) { delete data[k]; continue; }
      if (k === 'extra.fields') { data[k] = mergeExtras(data[k], v, rejected); if (!data[k].length) delete data[k]; continue; }
      const r = k === 'form.sections' ? checkLayout(v) : checkValue(f, v, fams);
      if (r.err) rejected.push({ key: k, value: typeof v === 'string' ? v.slice(0, 120) : v, reason: r.err }); else data[k] = r.v;
    }
    // drop answers to questions that no longer apply (same rule as the page)
    const dropped = [];
    for (const k of Object.keys(data)) if (!FIELDS[k] || !fieldVisible(FIELDS[k], data)) { dropped.push(k); delete data[k]; }
    if (!data['overview.title']) return { isError: true, data: { error: 'overview.title is required before the first save', rejected } };
    const status = STATUSES.includes(args.status) ? args.status : (existing?.status || 'draft');
    const s = await saveSpec(env, existing?.id || null, data, status, existing, who.email);
    const inUse = specSections(data);
    const unanswered = inUse.filter(x => x.def && !x.def.profile && !x.def.phase && x.key !== 'notes').flatMap(x => x.def.fields.filter(f => !f.hidden && !f.legacy && fieldVisible(f, data) && !(f.key in data)).map(f => f.key));
    return { data: { id: s.id, title: s.title, status: s.status, saved_answers: Object.keys(data).length,
      rejected: rejected.length ? rejected : undefined, removed_no_longer_applicable: dropped.length ? dropped : undefined,
      sections: sectionView(data), cleanup_needed: cleanupHint(data),
      unanswered_in_these_sections: unanswered, link: `${base}#spec/${s.id}` } };
  }
  return { isError: true, data: { error: `Unknown tool ${name}` } };
}

// ---------------- helpers ----------------
// Runs schema.sql (all IF NOT EXISTS / INSERT OR IGNORE) once per Worker instance.
async function ensureSchema(env) {
  const stmts = SCHEMA.split('\n').filter(l => !l.trim().startsWith('--')).join('\n')
    .split(';').map(x => x.trim()).filter(Boolean);
  await env.DB.batch([...stmts, ...AUTH_SCHEMA].map(sql => env.DB.prepare(sql)));
  for (const sql of AUTH_MIGRATIONS) await env.DB.prepare(sql).run().catch(e => { if (!/duplicate column/i.test(String(e?.message))) throw e; });
}
function ready(env) { return schemaReady ??= ensureSchema(env).catch(e => { schemaReady = null; throw e; }); }

const STATUSES = ['draft', 'submitted', 'in_review', 'approved', 'archived'];

async function readSpecBody(req) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body.data !== 'object' || Array.isArray(body.data)) return { error: 'Body must be { data: {...}, status }' };
  const title = String(body.data['overview.title'] || '').trim();
  if (!title) return { error: 'overview.title is required' };
  const raw = JSON.stringify(body.data);
  if (raw.length > 200_000) return { error: 'Spec is too large' };
  return { data: body.data, status: STATUSES.includes(body.status) ? body.status : 'draft' };
}

function specColumns({ data, status }) {
  const fam = data['mech.reuse'] === 'yes' ? data['mech.family'] : data['overview.base_family'];
  return {
    title: String(data['overview.title']).slice(0, 200),
    product_type: data['overview.product_type'] || null,
    product_family: fam || null,
    status,
    requested_by: data['overview.requested_by'] ? String(data['overview.requested_by']).slice(0, 200) : null,
    data: JSON.stringify(data),
  };
}

// One row per answer (one per option for multi-selects). Phase 2 matching and
// Phase 3 BOQ costing read from spec_values instead of parsing JSON.
function flattenStatements(env, specId, data) {
  const rows = [];
  for (const [key, v] of Object.entries(data)) {
    const section = key.split('.')[0];
    if (Array.isArray(v)) {
      for (const item of v) {
        if (key === 'extra.fields') {
          rows.push(['extra', `extra.${slug(item.section)}.${slug(item.label)}`, String(item.value).slice(0, 2000), null]);
        } else if (key === 'form.sections') {               // layout only, nothing to match on
        } else if (item && typeof item === 'object') {    // feature list rows
          const name = String(item.name || '').trim();
          if (!name) continue;
          rows.push([section, key, name.toLowerCase(), null]);
          rows.push([section, `${key}.${slug(name)}`, String(item.need || ''), null]);
        } else {
          rows.push([section, key, String(item), null]);
        }
      }
    } else if (typeof v === 'number') {
      rows.push([section, key, String(v), v]);
    } else if (v !== null && v !== undefined && v !== '') {
      rows.push([section, key, String(v).slice(0, 2000), null]);
    }
  }
  return rows.map(r => env.DB.prepare('INSERT INTO spec_values (spec_id, section, key, value, num_value) VALUES (?,?,?,?,?)').bind(specId, ...r));
}

async function getSpec(env, id) {
  const s = await env.DB.prepare('SELECT * FROM specs WHERE id = ?').bind(id).first();
  return s ? { ...s, data: JSON.parse(s.data) } : null;
}

const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 60);

function newId() {
  const t = Date.now().toString(36);
  const r = crypto.getRandomValues(new Uint8Array(6));
  return `spec-${t}-${[...r].map(b => b.toString(16).padStart(2, '0')).join('')}`;
}

function json(obj, status = 200, headers = {}) {
  return new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });
}

function securityHeaders() {
  return { 'x-frame-options': 'DENY', 'referrer-policy': 'same-origin', 'x-content-type-options': 'nosniff' };
}

function cookie(value, maxAge, url) {
  const secure = url.protocol === 'https:' ? '; Secure' : '';
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

async function hmacKey(env) {
  // Changing the password (or SESSION_SECRET) signs everyone out.
  const secret = `${env.SESSION_SECRET || ''}::${env.ACCESS_PASSWORD || ''}`;
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
}
async function sign(msg, env) {
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(env), enc.encode(msg));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function safeEqual(a, b, env) {
  // compare HMACs so timing does not leak the password
  const [x, y] = await Promise.all([sign('pw:' + a, env), sign('pw:' + b, env)]);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.min(x.length, y.length); i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}
async function authed(req, env) {
  const c = req.headers.get('cookie') || '';
  const m = c.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!m) return false;
  const [exp, sig] = m[1].split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  return safeEqual(sig, await sign(exp, env), env);
}
