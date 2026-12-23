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

const HTML = "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>Product Spec Configurator</title>\n<style>\n  :root{\n    --bg:#f5f7fa; --panel:#fff; --ink:#18212f; --muted:#5d6b7e; --line:#dde3ea;\n    --brand:#0b4ea2; --brand-ink:#fff; --brand-soft:#e8f0fb; --warn:#9a5b00; --warn-soft:#fff4e0;\n    --ok:#1d7a46; --ok-soft:#e6f5ec; --radius:10px;\n  }\n  *{box-sizing:border-box}\n  body{margin:0;font:14px/1.45 system-ui,-apple-system,\"Segoe UI\",Roboto,sans-serif;background:var(--bg);color:var(--ink)}\n  button,input,select,textarea{font:inherit;color:inherit}\n  header{display:flex;align-items:center;gap:12px;padding:10px 20px;background:var(--panel);border-bottom:1px solid var(--line);position:sticky;top:0;z-index:5}\n  header h1{font-size:16px;margin:0;font-weight:650}\n  header .sp{flex:1}\n  .btn{border:1px solid var(--line);background:var(--panel);padding:7px 12px;border-radius:8px;cursor:pointer}\n  .btn:hover{border-color:#b9c3cf}\n  .btn.primary{background:var(--brand);border-color:var(--brand);color:var(--brand-ink)}\n  .btn.primary:hover{filter:brightness(1.08)}\n  .btn.ghost{border-color:transparent;background:transparent;color:var(--muted)}\n  .btn.danger{color:#b42318}\n  .hidden{display:none!important}\n  main{max-width:1320px;margin:0 auto;padding:20px}\n  /* sign in */\n  .auth{position:fixed;inset:0;z-index:20;overflow:auto;background:#f3f5f8;color:#14233b;font-size:15px;line-height:1.5;display:grid;grid-template-columns:minmax(340px,42%) 1fr}\n  .auth .side{background:#0a2f6b;color:#fff;padding:44px 48px;display:flex;flex-direction:column}\n  .auth .brand{display:flex;align-items:center;gap:12px;font-weight:600;font-size:16px}\n  .auth .brand svg{width:38px;height:38px;border:1px solid rgba(255,255,255,.35);border-radius:8px}\n  .auth .big{font-size:32px;line-height:1.2;font-weight:600;margin:auto 0 14px;max-width:11em}\n  .auth .side p{margin:0 0 auto;color:#c9d7ee;max-width:30em}\n  .auth .side small{color:#a9bcdd;font-size:13px}\n  .auth .main{display:flex;align-items:center;justify-content:center;padding:40px 24px}\n  .auth form{width:100%;max-width:392px}\n  .auth h2{font-size:24px;font-weight:600;margin:0 0 6px}\n  .auth .lead{color:#51617a;margin:0 0 24px}\n  .auth .fld{margin-bottom:18px}\n  .auth .fld .top{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px}\n  .auth label{font-weight:600;font-size:14px}\n  .auth input{width:100%;height:46px;padding:0 13px;border:1px solid #8492a8;border-radius:4px;background:#fff}\n  .auth input:focus{outline:3px solid #bcd3f5;border-color:#0b4ea2}\n  .auth .tip,.auth .note{font-size:13px;color:#51617a;margin:6px 0 0} .auth .note{margin-top:18px}\n  .auth .go,.auth .alt{width:100%;height:46px;border:0;border-radius:4px;background:#0b4ea2;color:#fff;font-weight:600;cursor:pointer}\n  .auth .go:disabled{opacity:.6} .auth .alt{background:#fff;color:#0b4ea2;border:1px solid #0b4ea2;margin-top:10px}\n  .auth .link{border:0;background:none;padding:0;color:#0b4ea2;font-size:14px;text-decoration:underline;cursor:pointer}\n  .auth button:focus-visible{outline:3px solid #7fa9e6;outline-offset:2px}\n  .auth .foot{margin-top:24px;padding-top:20px;border-top:1px solid #d6dde7;font-size:14px}\n  .auth .err{min-height:0;margin:0 0 12px;font-size:14px} .auth .err:empty{display:none}\n  .auth ul{list-style:none;margin:0 0 24px;padding:0;border:1px solid #d6dde7;border-radius:4px;background:#fff}\n  .auth li{padding:12px 14px} .auth li+li{border-top:1px solid #d6dde7}\n  @media(max-width:760px){.auth{grid-template-columns:1fr;grid-template-rows:auto 1fr}.auth .side{padding:18px 20px}.auth .big,.auth .side p,.auth .side small{display:none}.auth .main{align-items:flex-start;padding:32px 20px}}\n  /* people */\n  .panel{background:var(--panel);border:1px solid var(--line);border-radius:var(--radius);padding:18px 20px;margin-bottom:16px;max-width:760px}\n  .panel h2{font-size:16px;margin:0 0 4px} .panel p{margin:0 0 12px;color:var(--muted)}\n  .person{display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid var(--line);flex-wrap:wrap} .person .g{flex:1;min-width:200px;overflow-wrap:anywhere}\n  .addp{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap} .addp input,.addp select{padding:8px 11px;border:1px solid var(--line);border-radius:8px;background:#fff} .addp input{flex:1;min-width:220px}\n  /* list */\n  .toolbar{display:flex;gap:10px;align-items:center;margin-bottom:14px}\n  .toolbar input{flex:1;max-width:360px;padding:8px 11px;border:1px solid var(--line);border-radius:8px;background:var(--panel)}\n  table.list{width:100%;border-collapse:collapse;background:var(--panel);border:1px solid var(--line);border-radius:var(--radius);overflow:hidden}\n  table.list th,table.list td{text-align:left;padding:10px 14px;border-bottom:1px solid var(--line)}\n  table.list th{font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted);background:#fafbfc}\n  table.list tr.row{cursor:pointer}\n  table.list tr.row:hover td{background:var(--brand-soft)}\n  .empty{padding:40px;text-align:center;color:var(--muted);background:var(--panel);border:1px dashed var(--line);border-radius:var(--radius)}\n  .pill{display:inline-block;padding:2px 8px;border-radius:99px;font-size:12px;background:#eef1f5;color:var(--muted)}\n  .pill.submitted,.pill.in_review{background:var(--warn-soft);color:var(--warn)}\n  .pill.approved{background:var(--ok-soft);color:var(--ok)}\n  /* editor */\n  .editor{display:grid;grid-template-columns:200px minmax(0,1fr) 300px;gap:20px;align-items:start}\n  nav.secnav{position:sticky;top:70px;display:flex;flex-direction:column;gap:2px}\n  nav.secnav a{padding:6px 10px;border-radius:7px;color:var(--muted);text-decoration:none;font-size:13px;display:flex;justify-content:space-between;gap:6px}\n  nav.secnav a:hover{background:var(--panel);color:var(--ink)}\n  nav.secnav a .n{font-size:11px;color:#9aa6b4}\n  section.card{background:var(--panel);border:1px solid var(--line);border-radius:var(--radius);padding:18px 20px;margin-bottom:16px;scroll-margin-top:70px}\n  section.card h2{font-size:15px;margin:0 0 2px;display:flex;align-items:center;gap:8px}\n  section.card .desc{color:var(--muted);margin:0 0 14px;font-size:13px}\n  .phase{font-size:11px;font-weight:600;padding:2px 7px;border-radius:99px;background:var(--warn-soft);color:var(--warn)}\n  .grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 18px}\n  .f{display:flex;flex-direction:column;gap:5px;min-width:0}\n  .f.wide{grid-column:1/-1}\n  .f.sub{border-left:3px solid var(--brand-soft);padding-left:12px}\n  .f label.lbl{font-weight:560;font-size:13px}\n  .f .hint{color:var(--muted);font-size:12px}\n  .f input[type=text],.f input[type=number],.f input[type=date],.f select,.f textarea{width:100%;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:#fff}\n  .f textarea{min-height:68px;resize:vertical}\n  .f input:focus,.f select:focus,.f textarea:focus{outline:2px solid var(--brand-soft);border-color:var(--brand)}\n  .chips{display:flex;flex-wrap:wrap;gap:6px}\n  .chips label{display:flex;align-items:center;gap:6px;border:1px solid var(--line);border-radius:99px;padding:5px 11px;cursor:pointer;user-select:none;font-size:13px;background:#fff}\n  .chips input{margin:0;accent-color:var(--brand)}\n  .chips label.on{background:var(--brand-soft);border-color:var(--brand);color:var(--brand)}\n  .seg{display:inline-flex;border:1px solid var(--line);border-radius:8px;overflow:hidden;width:max-content}\n  .seg button{border:0;background:#fff;padding:6px 14px;cursor:pointer;border-right:1px solid var(--line)}\n  .seg button:last-child{border-right:0}\n  .seg button.on{background:var(--brand);color:#fff}\n  .pf{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 14px;align-items:center;padding:8px 0;border-top:1px solid var(--line)}\n  .pf .lbl{font-weight:560}\n  .pf details{grid-column:1/-1;font-size:12.5px;color:var(--muted)}\n  .pf details summary{cursor:pointer;width:max-content}\n  .pf details ul{margin:6px 0 4px;padding-left:18px}\n  .pf table{border-collapse:collapse;margin:4px 0 6px;font-size:12px}\n  .pf td{border:1px solid var(--line);padding:2px 8px}\n  .pf .confirm{color:var(--warn)}\n  .seg button.dflt{background:var(--brand-soft);color:var(--brand)}\n  .grp{grid-column:1/-1;font-size:12px;font-weight:650;text-transform:uppercase;letter-spacing:.05em;color:var(--brand);margin-top:12px}\n  .feat{display:grid;grid-template-columns:minmax(0,1.3fr) 150px minmax(0,1.5fr) 32px;gap:8px;margin-bottom:8px}\n  .feat input,.feat select{padding:7px 9px;border:1px solid var(--line);border-radius:8px;background:#fff;width:100%}\n  /* summary */\n  aside.summary{position:sticky;top:70px;background:var(--panel);border:1px solid var(--line);border-radius:var(--radius);padding:16px;max-height:calc(100vh - 90px);overflow:auto}\n  aside.summary h3{margin:0 0 10px;font-size:13px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted)}\n  .kv{display:grid;grid-template-columns:auto 1fr;gap:4px 10px;font-size:13px;margin-bottom:14px}\n  .kv dt{color:var(--muted)} .kv dd{margin:0;font-weight:520;word-break:break-word}\n  .device{display:flex;justify-content:center;margin:6px 0 14px}\n  .topbar{display:flex;gap:10px;align-items:center;margin-bottom:16px;flex-wrap:wrap}\n  .topbar .title{font-size:18px;font-weight:650;flex:1;min-width:200px}\n  .topbar select{padding:7px 10px;border:1px solid var(--line);border-radius:8px;background:#fff}\n  .saved{color:var(--muted);font-size:12px}\n  .toast{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:#18212f;color:#fff;padding:9px 16px;border-radius:8px;font-size:13px;opacity:0;transition:opacity .2s;pointer-events:none}\n  .toast.show{opacity:1}\n  @media (max-width:1100px){.editor{grid-template-columns:minmax(0,1fr)} nav.secnav,aside.summary{position:static;max-height:none} nav.secnav{flex-direction:row;flex-wrap:wrap}}\n  @media (max-width:640px){.grid{grid-template-columns:1fr} .feat{grid-template-columns:1fr}}\n  .xf{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.6fr) 170px 32px;gap:8px;margin-top:8px}\n  .xf input,.xf select{padding:7px 9px;border:1px solid var(--line);border-radius:8px;background:#fff;width:100%}\n  .extras{margin-top:12px} .extras .btn{margin-top:8px;font-size:13px}\n  section.card h2 .sp{flex:1} section.card h2 .btn{font-size:12px;font-weight:400;padding:3px 8px}\n  .addsec{border:1px dashed #b9c3cf;border-radius:var(--radius);padding:16px 20px;margin-bottom:16px}\n  .addsec h2{font-size:14px;margin:0 0 10px} .addsec .row{display:flex;flex-wrap:wrap;gap:8px} .addsec .row+.row{margin-top:12px}\n  .addsec input{padding:7px 10px;border:1px solid var(--line);border-radius:8px;min-width:220px;background:#fff}\n  @media (max-width:640px){.xf{grid-template-columns:1fr}}\n</style>\n</head>\n<body>\n<header>\n  <h1>Product Spec Configurator</h1>\n  <span class=\"pill\">Phase 1 · POC</span>\n  <span class=\"sp\"></span>\n  <span class=\"saved\" id=\"whoami\"></span>\n  <button class=\"btn ghost hidden\" id=\"btnTeam\">Team</button>\n  <button class=\"btn ghost hidden\" id=\"btnLogout\">Sign out</button>\n</header>\n\n<main>\n  <!-- Sign in -->\n  <div class=\"auth hidden\" id=\"viewLogin\">\n    <div class=\"side\"><div class=\"brand\"><svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 512 512\"><rect width=\"512\" height=\"512\" rx=\"96\" fill=\"#0B4EA2\"/>\n<rect x=\"104\" y=\"92\" width=\"256\" height=\"328\" rx=\"30\" fill=\"#fff\"/>\n<rect x=\"176\" y=\"66\" width=\"112\" height=\"54\" rx=\"20\" fill=\"#FFB52E\"/>\n<g fill=\"none\" stroke=\"#0B4EA2\" stroke-width=\"20\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M142 188l16 16 28-32M142 268l16 16 28-32\"/><path d=\"M222 190h92M222 270h54M146 350h84\"/></g>\n<circle cx=\"350\" cy=\"350\" r=\"104\" fill=\"#0B4EA2\"/><circle cx=\"350\" cy=\"350\" r=\"86\" fill=\"#FFB52E\"/>\n<g stroke=\"#0B4EA2\" stroke-width=\"18\" stroke-linecap=\"round\"><path d=\"M302 334v32M326 312v76M350 324v52M374 304v92M398 334v32\"/></g></svg><span>Product Spec Configurator</span></div>\n      <div class=\"big\">Product specs, captured in conversation</div>\n      <p>Answer the interview in Claude or ChatGPT, then review the finished spec here.</p>\n      <small>Internal tool for the 75F product team · Created by Vinay Ramakrishnan</small></div>\n    <div class=\"main\"><form id=\"authForm\" novalidate></form></div>\n  </div>\n\n  <!-- Team -->\n  <div class=\"hidden\" id=\"viewTeam\"><button class=\"btn\" id=\"btnTeamBack\" style=\"margin-bottom:14px\">← All requirements</button><div class=\"panel\" id=\"teamPanel\"></div></div>\n\n  <!-- List -->\n  <div class=\"hidden\" id=\"viewList\">\n    <div class=\"toolbar\">\n      <input id=\"search\" placeholder=\"Search requirements…\">\n      <span class=\"sp\" style=\"flex:1\"></span>\n      <button class=\"btn primary\" id=\"btnNew\">+ New requirement</button>\n    </div>\n    <div id=\"listWrap\"></div>\n  </div>\n\n  <!-- Editor -->\n  <div class=\"hidden\" id=\"viewEdit\">\n    <div class=\"topbar\">\n      <button class=\"btn\" id=\"btnBack\">← All requirements</button>\n      <div class=\"title\" id=\"edTitle\">New requirement</div>\n      <span class=\"saved\" id=\"savedAt\"></span>\n      <select id=\"status\" title=\"Status\">\n        <option value=\"draft\">Draft</option>\n        <option value=\"submitted\">Submitted</option>\n        <option value=\"in_review\">In review</option>\n        <option value=\"approved\">Approved</option>\n        <option value=\"archived\">Archived</option>\n      </select>\n      <button class=\"btn hidden\" id=\"btnShare\">Share</button>\n      <button class=\"btn\" id=\"btnCopyOneNote\" title=\"Copies the full document with formatting; paste into a OneNote page\">Copy for OneNote</button>\n      <button class=\"btn ghost\" id=\"btnExportMd\" title=\"Markdown file: for AI chats or email\">.md</button>\n      <button class=\"btn ghost\" id=\"btnExportJson\">JSON</button>\n      <button class=\"btn primary\" id=\"btnSave\">Save</button>\n    </div>\n    <div class=\"panel hidden\" id=\"sharePanel\"></div>\n    <div class=\"editor\">\n      <nav class=\"secnav\" id=\"secnav\"></nav>\n      <div id=\"form\"></div>\n      <aside class=\"summary\" id=\"summary\"></aside>\n    </div>\n  </div>\n</main>\n<div class=\"toast\" id=\"toast\"></div>\n\n<script>\n/* =====================================================================\n   FORM DEFINITION\n   Every question lives here. To add a question, add a field object;\n   no database change is needed (answers are stored as JSON and\n   flattened automatically for matching).\n\n   field: { key, label, type, options, hint, wide, showIf, unit }\n   types: text | textarea | number | date | select | multi | yesno | ynt | features\n   showIf: { k:'other.key', eq:'x' } | { k, in:[..] } | { k, has:'x' } | { k, gt:0 }\n           or an array of those (all must hold)\n   options:'@families' pulls the product-family list from the database.\n   ===================================================================== */\n/* Profile library: reusable control features shared by profiles, and the\n   profiles that use them. Inlined into the page and the Worker by build.mjs.\n\n   FEATURES[id] = { name, group, behaviour: [lines], tuners: [[name, default]], confirm: [lines] }\n     - behaviour: the standard behaviour, written so other profiles/products can reuse it\n     - confirm:   items copied as written from the source that still need a decision\n   PROFILES[id] = { name, summary, typicalIO, portSets: [{device, ports, options}], features: [id | {id, behaviour?, tuners?, confirm?}] }\n     - a feature entry can add profile-specific lines / tuner defaults (merged over the shared feature)\n   The profile id must match an option value of fw.profiles in form.js. */\n\nconst FEATURE_GROUPS = ['Control & setpoints', 'Modes', 'Staged & modulating conditioning', 'Water side', 'Supply air control', 'Fan', 'Electric heat', 'Ventilation', 'Outside air & economizer', 'Inputs & protection', 'Configuration'];\n\nconst FEATURES = {\n  /* ---- Control & setpoints ---- */\n  zone_load_pi: { name: 'Zone load and PI loops', group: 'Control & setpoints',\n    behaviour: [\n      'Deadbands are used only by the scheduler to set the cooling and heating desired temperatures; zone load calculations do not use them.',\n      'Cooling load = current temp − cooling desired temp when current > cooling desired, otherwise 0.',\n      'Heating load = heating desired temp − current temp when current < heating desired, otherwise 0.',\n      'Cooling loop output = PI(current temp, cooling desired temp) when current > cooling desired, otherwise 0 (0–100%).',\n      'Heating loop output = PI(current temp, heating desired temp) when current < heating desired, otherwise 0 (0–100%).',\n      'Loop outputs are mapped to the configured staged digital outputs or modulating analog signals.'],\n    tuners: [['coolingDeadband', '2 °F'], ['heatingDeadband', '2 °F'], ['temperatureProportionalRange', '2 °F'], ['temperatureIntegralTime', '30 min'], ['proportionalKFactor', '0.5'], ['integralKFactor', '0.5']] },\n\n  pi_hold: { name: 'Keep PI loops when outputs are forced off', group: 'Control & setpoints',\n    behaviour: ['When outputs must be switched off (condensate, door/window, etc.) only the ports are switched off; PI loops are never reset, so control resumes from the previous loop value once the condition clears.'] },\n\n  user_intent: { name: 'User intent and setpoint limits', group: 'Control & setpoints',\n    behaviour: [\n      'User intent: current temperature, zone cooling and heating target temperatures (affected by the schedule), schedule and vacation as in other zones.'] },\n\n  occupancy: { name: 'Auto-away and auto forced-occupied', group: 'Control & setpoints',\n    behaviour: [\n      'Auto-away and auto forced-occupied can each be disabled in configuration; all algorithm operations follow the setting.',\n      'Forced occupied lasts forcedOccupiedTime; auto-away applies the setback after autoAwayTime.'],\n    tuners: [['forcedOccupiedTime', '120 min'], ['autoAwayTime', '30 min'], ['autoAwayZoneSetbackTemp', '2 °F']] },\n\n  zone_switchover: { name: 'Auto changeover with built-in hysteresis', group: 'Control & setpoints',\n    behaviour: [\n      'In Auto, once in heating the unit stays in heating operation mode as temperature rises through the deadband, and only switches to cooling when the current temperature exceeds the cooling desired temperature (and vice versa).',\n      'No changeover happens inside the deadband, which prevents relay chattering.'] },\n\n  /* ---- Modes ---- */\n  cond_modes: { name: 'Conditioning modes', group: 'Modes',\n    behaviour: [\n      'User can choose Off / Auto / Heat only / Cool only, limited to what the configuration supports.',\n      'Off: normal operation stops; all digital outputs and thermal valves (heating, cooling, fan) are off and analog outputs go to their minimum.',\n      'Heat only: stays in heating operation; no conditioning whenever the current temperature is above the heating desired temperature. Cool only: stays in cooling; no conditioning whenever the current temperature is below the cooling desired temperature.',\n      'RE 2020 modes: Comfort (user-defined temperature from zone or device), Economy (setback temperatures), Freeze protection (emergency conditioning), Off.'] },\n\n  fan_off: { name: 'Fan mode Off', group: 'Modes',\n    behaviour: [\n      'Fan Off from the CCU or portals/apps stops normal operation: no conditioning; digital outputs and thermal valves off, analog outputs at minimum.'] },\n\n  /* ---- Staged & modulating conditioning ---- */\n  staged_conditioning: { name: 'Staged cooling and heating (relays)', group: 'Staged & modulating conditioning',\n    behaviour: [\n      'The cooling loop output drives the cooling stage relays and the heating loop output drives the heating stage relays.',\n      '2 stages: stage 1 on when loop > relayActivationHysteresis, off at loop = 0; stage 2 on above 50% + H/2, off at ≤ 50% − H/2.',\n      'Flexible stages: the highest stage mapped sets the number of stages (e.g. only Cooling stage 2 mapped → it turns on above 50% + H).'],\n    tuners: [['relayActivationHysteresis', '10%']] },\n\n  analog_conditioning: { name: 'Modulating cooling and heating signals (analog)', group: 'Staged & modulating conditioning',\n    behaviour: [\n      'Cooling signal modulates between analogOutXAtMinCooling and …Max as the cooling loop goes 0–100%; heating signal likewise with the heating loop.',\n      'Reverse acting is allowed (max may be lower than min).',\n      'Any analog output can be mapped to cooling, heating or fan; parameter names follow the output number.'],\n    tuners: [['analogOutXAtMinCooling', '2 V'], ['analogOutXAtMaxCooling', '10 V'], ['analogOutXAtMinHeating', '2 V'], ['analogOutXAtMaxHeating', '10 V']] },\n\n  compressor_staged: { name: 'Compressor stages (relays)', group: 'Staged & modulating conditioning',\n    behaviour: [\n      'Compressor stages serve both cooling and heating; they follow the cooling loop or the heating loop, whichever is active.',\n      'Stage 1 on when the loop > relayActivationHysteresis, off at loop = 0. Stage 2 on above 50% + H/2.'],\n    tuners: [['relayActivationHysteresis', '10%']],\n    confirm: ['Stage 2 turn-off is written as \"≤ 50% + H/2\" (other profiles use 50% − H/2).', 'Compressor stage 3 is offered but its thresholds are not described.'] },\n\n  compressor_modulating: { name: 'Modulating compressor speed (analog)', group: 'Staged & modulating conditioning',\n    behaviour: [\n      'Compressor signal modulates between analogOutXAtMinCompressor and …Max as the compressor loop goes 0–100%; compressor loop = cooling loop (or heating loop, whichever is active).'],\n    tuners: [['analogOutXAtMinCompressor', '2 V'], ['analogOutXAtMaxCompressor', '10 V']] },\n\n  hp_changeover: { name: 'Heat pump changeover relay (O/B)', group: 'Staged & modulating conditioning',\n    behaviour: [\n      'Type O energizes in cooling (relay on when cooling loop > 0, off in heating); Type B energizes in heating (on when heating loop > 0, off in cooling). Conditioning mode Off → off.',\n      'Any relay can be mapped as changeover; default type is O.',\n      'The only relay mapped as changeover cannot be disabled from the CCU or portals. If it is mapped to more than one relay (e.g. to work around a damaged relay), any of them can be disabled but not all.'] },\n\n  /* ---- Water side ---- */\n  water_mode_detect: { name: 'Heating/cooling detection from supply water', group: 'Water side',\n    behaviour: [\n      'Supply water temperature above the Fancoil Heating Threshold → heating operation; below the Fancoil Cooling Threshold → cooling operation.',\n      'Alternatively a changeover sensor (N/O or N/C) decides the operation. If both are mapped the changeover sensor has priority and the user is told so in a pop-up; a second changeover sensor cannot be mapped.'],\n    tuners: [['Fancoil Heating Threshold', '85 °F'], ['Fancoil Cooling Threshold', '65 °F']],\n    confirm: ['Supply water temperature is listed as \"mandatorily enabled\", while the changeover sensor is described as an alternative.'] },\n\n  valve_onoff: { name: 'Water valve on/off (relay)', group: 'Water side',\n    behaviour: [\n      'With the fan not off: the valve relay turns on when the loop output > relayActivationHysteresis and off when the loop output = 0.',\n      'With the fan off: the valve relay is deactivated.'] },\n\n  valve_modulating: { name: 'Modulating water valve (analog)', group: 'Water side',\n    behaviour: [\n      'The valve signal modulates between analogOutXAtMin… and analogOutXAtMax… as the loop output goes 0–100%.',\n      'Reverse acting is allowed: max may be lower than min (e.g. 10 V = closed, 2 V = fully open).',\n      'Min and max are configurable 0–10 V in 1 V steps.'] },\n\n  thermal_valve_pwm: { name: 'Thermal valve PWM', group: 'Water side',\n    behaviour: [\n      'Thermal actuators use PWM only (no plain on/off).',\n      'thermalValveOpeningTime (time to open 0→100%) is applied at the start of a load request.',\n      'With a 20 s time base: 100% load → valve on every cycle; 50% load → 10 s on, 10 s off.',\n      'During water sampling the valve opens for the opening time and is then held open for the sampling on-time; if zone load appears during sampling, it switches to PWM starting with the on-time.'],\n    tuners: [['thermalValvePWMtimeBase', '20 s'], ['thermalValveOpeningTime', '3 min']],\n    confirm: ['A second section names the tuners thermalValveOnTime and thermalValveWaitTime instead.'] },\n\n  water_sampling: { name: 'Water sampling', group: 'Water side',\n    behaviour: [\n      'Mode known (water above heating threshold or below cooling threshold) and loop > 0: if the valve has not been on for waterValveSamplingWaitTime, open it for waterValveSamplingOnTime so the reading is not of stagnant water.',\n      'Mode not known (water between the thresholds): if the valve has not been on for waterValveSamplingDuringLoopDeadbandWaitTime, open it for waterValveSamplingDuringLoopDeadbandOnTime so enough water flows to decide the mode.',\n      'No sampling while the zone is in deadband (loop = 0); the valve is off.',\n      'Either water sampling or a changeover sensor determines the operation.'],\n    tuners: [['waterValveSamplingWaitTime', '58 min'], ['waterValveSamplingOnTime', '2 min'], ['waterValveSamplingDuringLoopDeadbandWaitTime', '5 min'], ['waterValveSamplingDuringLoopDeadbandOnTime', '2 min']],\n    confirm: ['Condition written as \"loop output > 0 and loop is less than relayActivationHysteresis\" in one place and \"within relayActivationHysteresis\" in another.',\n      'Sync notes say this is not testable and was not included in the firmware; suggestion was to set error to 5 and verify.'] },\n\n  air_sampling: { name: 'Air sampling (return air sensor)', group: 'Water side',\n    behaviour: [\n      'Available only when a return air temperature sensor is mapped; enabled by a toggle (in firmware, always done when on).',\n      'When the supply water is between the heating and cooling thresholds (deadband) and the fan has not run for AirSamplingWaitTime, run it for AirSamplingOnTime: lowest mapped relay speed, or Analog at Recirc for an analog fan. With fan Auto, the lowest speed is used.',\n      'When mapped, the return air sensor replaces the current temperature sensor for zone load and is shown on the device screen.'],\n    tuners: [['AirSamplingWaitTime', '30 min'], ['AirSamplingOnTime', '1 min']] },\n\n  /* ---- Supply air control ---- */\n  sat_control: { name: 'Supply air temperature control: face & bypass or modulating valve', group: 'Supply air control',\n    behaviour: [\n      'Two capacity-control sequences (ASHRAE 2020 Handbook): (1) face & bypass damper (modulating or relay) with an end-of-cycle 2-position valve or free-flow coil; (2) fully modulating water valve (or 2-position valve), no face & bypass damper.',\n      'Fan in either sequence: 1–3 staged speeds, modulating or EC fan.',\n      'Choosing face & bypass removes the modulating valves from the analog output options; choosing modulating valve removes the face & bypass damper (with an alert if already mapped). Relays are not restricted.',\n      'Default: fully modulating valve.'] },\n\n  fb_damper: { name: 'Face & bypass damper', group: 'Supply air control',\n    behaviour: [\n      'Analog: modulates between analogOutXAtMinFaceBypassDamper and …Max with the loop output (reverse acting allowed); fully bypassed until the loop reaches the economizer share, then moves towards face as the cooling loop goes from that point to 100% while the 2-position valve opens.',\n      'Relay: on when the cooling or heating loop > F&BdamperRelayActivationHysteresis, off when the loop drops to 0.',\n      'When the mode/water does not allow conditioning, the damper goes to full bypass.'],\n    tuners: [['analogOutXAtMinFaceBypassDamper', '2 V'], ['analogOutXAtMaxFaceBypassDamper', '10 V'], ['F&BdamperRelayActivationHysteresis', '10% (0–100%)']],\n    confirm: ['Text says \"water valve signal will modulate between …FaceBypassDamper min/max as the cooling loop changes from 30% to 100%\".'] },\n\n  sa_tempering: { name: 'Supply air tempering', group: 'Supply air control',\n    behaviour: [\n      'Keeps a minimum supply air temperature when cold outside air (e.g. for minimum ventilation) pulls the supply air below the SA tempering setpoint while the heating loop is 0.',\n      'Active only when enabled, a supply air sensor is mapped, CO₂ < threshold and the DCV loop is 0. SA tempering loop = PI(supply air temp, setpoint); 0 when supply air > setpoint.',\n      'While active, the face & bypass damper (relay via its hysteresis, or analog min–max) follows the tempering loop; MAT safety still applies.',\n      'Enabling requires a heating valve (relay or analog), fan low-ventilation or analog fan, a supply air sensor and an OA or DCV damper.'],\n    tuners: [['Supply Air Tempering Setpoint', '70 °F']],\n    confirm: ['The setpoint is described as introduced \"for 4P Unit Ventilator\".'] },\n\n  /* ---- Fan ---- */\n  fan_staging: { name: 'Staged fan (relays)', group: 'Fan',\n    behaviour: [\n      'Stages: low-ventilation, low, medium, high; only one fan digital output is on at a time.',\n      'Fan loop output = cooling (or heating) loop output × analogFanSpeedMultiplier, capped at 100%.',\n      '3 stages: Low on when fan loop > relayActivationHysteresis, off at 0; Medium on above 33% + H/2, off at ≤ 33% − H/2; High on above 66% + H/2, off at ≤ 66% − H/2.',\n      'Flexible stages: the highest stage mapped sets the number of stages (e.g. only High mapped → it turns on above 66% + H).',\n      'Low-ventilation: on when fan loop = 0 during the occupied schedule and when fan loop > 0 when unoccupied; with Medium/High mapped it runs up to 33% + H/2.',\n      'Stage transitions depend on the active stage, not on the loop direction: step up above threshold + H/2, step down below threshold − H/2, otherwise hold (e.g. 3 stages, 20% H: Medium→High above 76, High→Medium below 56, Low→Medium above 43, Medium→Low below 23). Applies to all devices; existing stage up/down timers stay on top.'],\n    tuners: [['relayActivationHysteresis', '10%'], ['analogFanSpeedMultiplier', '1']],\n    confirm: ['Low stage turn-on is written as \"> relayActivationHysteresis\", while the electric-heat examples and the \"same behaviour at loop start\" requirement use H/2.'] },\n\n  fan_analog: { name: 'Analog fan speed (EC fan)', group: 'Fan',\n    behaviour: [\n      'Fan signal modulates between analogOutXAtMinFan and analogOutXAtMaxFan as the fan loop goes 0–100%.',\n      'For manual Low/Medium/High selections the output is set to a % of (max − min): analogOutXAtFanLow / Medium / High.',\n      'With the fan on an analog output, all fan mode options are offered.'] },\n\n  fan_modes: { name: 'Fan modes (user intent)', group: 'Fan',\n    behaviour: [\n      'Auto: fan runs whenever heating or cooling occurs, following the fan stages / fan loop.',\n      'For each mapped speed (Low, Medium, High): Current occupied period (on until the end of the current occupied time, then back to Auto), Occupied period (on during scheduled occupied time every day, back to Auto at the end), All times (always on).',\n      'Options offered depend on the speeds mapped; a higher speed can be mapped without lower ones. Analog fan uses analogOutXAtFanLow/Medium/High for the fixed speeds.',\n      'A fan mode other than Auto/Off takes precedence over the PI loop and over aux-heat fan control.'] },\n\n  fan_staged_analog: { name: 'Staged fan speed (analog)', group: 'Fan',\n    behaviour: [\n      'An analog output mapped to \"staged fan\" sends a user-set voltage for each cooling or heating stage that is on, instead of following the fan loop (e.g. to drive a VFD in step with the stages).',\n      'One voltage per configured stage: FanOutAtCoolStage1…n and FanOutAtHeatStage1…n.',\n      'With Fan enable mapped and staged fan configured, the fan runs whenever the fan loop > 0% (not only above relayActivationHysteresis).'],\n    tuners: [['FanOutAtCoolStage1', '7 V'], ['FanOutAtCoolStage2', '10 V'], ['FanOutAtCoolStage3', '10 V'], ['FanOutAtHeatStage1', '7 V'], ['FanOutAtHeatStage2', '10 V'], ['FanOutAtHeatStage3', '10 V']] },\n\n  fan_application: { name: 'Residential vs commercial fan operation', group: 'Fan',\n    behaviour: [\n      'Residential/hotel (no Fan enable relay mapped): fan Auto runs only while a heating or cooling stage runs; Low/High run all the time.',\n      'Commercial (Fan enable mapped): stage-1 fan runs whenever the zone is occupied, or on a call for heating/cooling when unoccupied; the user can force stage-1 fan on all the time.',\n      'Fan Off: no conditioning.'] },\n\n  fan_enable: { name: 'Fan enable and occupied enable outputs', group: 'Fan',\n    behaviour: [\n      'Fan enable: output on whenever the zone is occupied, and also when conditioning during the unoccupied schedule.',\n      'Occupied enable: output on during the occupied schedule only, not when conditioning while unoccupied.'] },\n\n  min_fan_runtime: { name: 'Minimum fan run time after conditioning', group: 'Fan',\n    behaviour: [\n      'When conditioning turns off (water valve, electric heat or heating/cooling stages), in occupied or on the transition to unoccupied, the fan keeps running for minFanRuntimePostConditioning so the coil heat is dissipated: relay fan at the last speed; analog fan at Analog at Recirc.',\n      'Also applies when the user turns the electric heater off.'],\n    tuners: [['minFanRuntimePostConditioning', '5 min']] },\n\n  analog_recirc: { name: 'Analog at Recirc', group: 'Fan',\n    behaviour: [\n      'When the cooling and heating loops are zero and the fan is on an analog output, the fan runs at Analog at Recirc (sent to the device in volts).',\n      'Moving from recirculation to load, the PI-driven signal starts from Analog at Min (e.g. 4 V in deadband, then scales up from 2 V).'],\n    tuners: [['Analog at Recirc', '4 V']] },\n\n  /* ---- Electric heat ---- */\n  aux_heat: { name: 'Electric heat as auxiliary heat', group: 'Electric heat',\n    behaviour: [\n      'Used when hot water is available.',\n      'On when current temp < heating desired temp − auxHeatingActivate.',\n      'Electric heat never runs without the fan.'],\n    tuners: [['auxHeatingActivate', '3 °F (absolute; same number for °F and °C)']],\n    confirm: ['Off point written two ways: OFF = CT > (HDT − auxHeatingActivate − 1) gives 66 °F at 70 °F setpoint, but the worked example and the later formula (HDT − (auxHeatingActivate − 1)) give 68 °F.'] },\n\n  eh_pwm: { name: 'Electric heat PWM (primary heat)', group: 'Electric heat',\n    behaviour: [\n      'Used as the primary heat source when hot water is not available (supply water in deadband or cooling).',\n      'Relay cycles on a 2 min time base (AuxHeatingCycleTime) in proportion to the heating loop, starting at loop = H/2 (e.g. 25% → 30 s on / 90 s off; 39% → 46.8 s; 72% → 86.4 s; 100% → continuously on).',\n      'Fan Auto: highest mapped fan speed runs with the heater.',\n      'Fixed fan speeds set the duty cycle: Low = AuxHeatingDutyCycleLow, Medium = …Medium, High = …High of the cycle time.'],\n    tuners: [['AuxHeatingCycleTime', '2 min'], ['AuxHeatingDutyCycleLow', '25%'], ['AuxHeatingDutyCycleMedium', '50%'], ['AuxHeatingDutyCycleHigh', '100%']] },\n\n  aux_heat_2stage: { name: 'Two-stage aux heat with fan staging', group: 'Electric heat',\n    behaviour: [\n      'Aux stage 1 on when current temp < heating desired temp − auxHeating1Activate; aux stage 2 on when current temp < heating desired temp − auxHeating2Activate. Each turns off 1 °F closer to the setpoint than its turn-on point (e.g. 3 °F on → 2 °F off).',\n      'Fan Auto: aux stage 1 runs Fan medium (and lower fan relays); aux stage 2 runs Fan high (and lower relays). The analog fan gets the equivalent medium/high value.',\n      'If Medium is not mapped: stage 1 uses the lowest mapped speed; with Low and High mapped, Low runs on stage 1 and High (+ Low) on stage 2. With only one fan relay, both stages use it.',\n      'Once an aux stage is on, the aux logic drives the fan (relay or analog) instead of the PI loop. Fixed fan modes still take precedence.'],\n    tuners: [['auxHeating1Activate', '3 °F'], ['auxHeating2Activate', '4 °F']] },\n\n  /* ---- Ventilation ---- */\n  fa_damper: { name: 'Fresh-air damper (relay)', group: 'Ventilation',\n    behaviour: [\n      'Sets the minimum outside-air damper position. When zone CO₂ > CO₂ threshold and the zone is occupied or forced occupied: FAD loop = (zone CO₂ − threshold) / damper opening rate.',\n      'FAD loop = 0 when CO₂ < threshold, unoccupied or pre-conditioning. The relay turns on when the FAD loop > relayActivationHysteresis.'] },\n\n  dcv_damper: { name: 'DCV modulating damper (analog)', group: 'Ventilation',\n    behaviour: [\n      'Signal modulates between analogOutXAtMinDCVDamper and …Max as zone CO₂ rises above the threshold: DCV loop = (zone CO₂ − threshold) / damper opening rate; 0 when below threshold, unoccupied or pre-conditioning.',\n      'Display labels: CO₂ target → \"Alert Ovr\", CO₂ damper opening rate → \"Damp Full opn\", CO₂ threshold → \"Damp Start opn\".'] },\n\n  dcv_relay: { name: 'DCV damper relay', group: 'Ventilation',\n    behaviour: [\n      'A relay mapped to DCV damper turns on when the DCV loop > CO2damperRelayActivationHysteresis and off when the DCV loop falls to 0%.',\n      'The DCV damper relay state is shown in the conditioning status and zone status messages.'],\n    tuners: [['CO2damperRelayActivationHysteresis', '10% (range 0–100%)']] },\n\n  humidity: { name: 'Humidifier / dehumidifier outputs', group: 'Ventilation',\n    behaviour: [\n      'Humidifier: on when zone humidity drops below targetMinInsideHumidity; off once it rises humidityHysteresis above it.',\n      'Dehumidifier: on when zone humidity rises above targetMaxInsideHumidity; off once it drops humidityHysteresis below it.',\n      'When mapped, the target humidity user intent appears on the CCU zone screen and in the facility apps (dehumidifier target not in the occupant app).'],\n    tuners: [['humidityHysteresis', '5%'], ['targetMinInsideHumidity', 'same as system / 25%'], ['targetMaxInsideHumidity', 'same as system / 45%']],\n    confirm: ['Second description in the CPU profile reverses the on/off conditions (\"on if humidity crosses over the threshold, off 5% below\" for the humidifier, and the opposite for the dehumidifier).'] },\n\n  /* ---- Outside air & economizer ---- */\n  economizer: { name: 'Economizer (dry bulb and enthalpy)', group: 'Outside air & economizer',\n    behaviour: [\n      'Free cooling with outside air; works only in cooling, regardless of occupancy. The outside-air damper is the first stage of cooling capacity.',\n      'Economizing loop = cooling loop × 100 / standaloneEconomizingToMainCoolingLoopMap; it maxes out at that share of the cooling loop, after which mechanical cooling (2-position valve + face & bypass, or modulating valve) follows the cooling loop from the share to 100%.',\n      'Dry bulb: below economizingDryBulbThreshold outside temperature, economize regardless of enthalpy.',\n      'Enthalpy: economizing available when outside enthalpy + duct compensation offset < inside enthalpy (enthalpy from temperature and humidity: A·RH + B, A = 0.007468·T² − 0.4344·T + 11.1769, B = 0.2372·T + 0.1230).',\n      'No economizing outside the min/max outside temperature and humidity limits.',\n      'Return air damper = 100% − outside air damper.'],\n    tuners: [['standaloneEconomizingToMainCoolingLoopMap', '30%'], ['economizingDryBulbThreshold', '55 °F'], ['Outside air min / max temp', '0 / 70 °F'], ['Outside air min / max humidity', '0 / 100%'],\n      ['Duct temperature offset', '0 °F'], ['Enthalpy duct compensation offset', '0 BTU/lb']],\n    confirm: ['Text also says only dry bulb is currently considered because humidity readings are not accurate enough for enthalpy.'] },\n\n  oa_min_position: { name: 'Outside-air damper minimum positions (Title 24 120.1(c)(3))', group: 'Outside air & economizer',\n    behaviour: [\n      'Configurable minimum OA damper opening (0–100%) for occupied periods: during conditioning, during recirculation (deadband), and per relay fan speed (Low, Medium, High — shown only for mapped speeds). Unoccupied: damper at analog minimum.',\n      'Economizer or DCV can open the damper further; it never goes below the applicable minimum. With both relay and analog fans, the largest applicable minimum is used.',\n      'Damper signal modulates between analogOutXAtMinOAODamper and …Max with the final outside-air loop (reverse acting allowed).'],\n    tuners: [['Min open during conditioning', '10%'], ['Min open during recirculation', '20%'], ['Min open during Fan Low', '20%'], ['Min open during Fan Medium', '15%'], ['Min open during Fan High', '10%'], ['analogOutXAtMinOAODamper', '2 V'], ['analogOutXAtMaxOAODamper', '10 V']],\n    confirm: ['Fan Medium and Fan High minimums are written as appearing \"with Fan low being mapped\".'] },\n\n  dcv_oa: { name: 'DCV on the outside-air damper', group: 'Outside air & economizer',\n    behaviour: [\n      'Occupied or forced occupied with zone CO₂ > threshold: DCV loop = (CO₂ − threshold) / opening rate; otherwise 0. DCV works only when occupied (any conditioning mode) and not during preconditioning; it also runs in the deadband.',\n      'DCV minimum = applicable OA minimum position + DCV loop. Outside-air loop = the higher of the economizing loop and the DCV minimum.'],\n    tuners: [['zoneCO2Threshold', 'same as system / 800 ppm'], ['zoneCO2Target', 'same as system / 1000 ppm'], ['zoneCO2DamperOpeningRate', 'same as system / 10 %/100 ppm']] },\n\n  mat_safety: { name: 'Mixed-air temperature (MAT) safety', group: 'Outside air & economizer',\n    behaviour: [\n      'When mixed-air temperature drops below the MAT target, the outside-air damper closes progressively, fully closed at the MAT minimum: final OA = OA loop − OA loop × (target − MAT) / (target − minimum). E.g. target 50, minimum 44, MAT 45, OA loop 50% → 8.33%.',\n      'Runs in all modes, including the deadband and while economizing.'],\n    tuners: [['standaloneOutsideDamperMixedAirTarget', '50 °F'], ['standaloneOutsideDamperMixedAirMinimum', '44 °F']] },\n\n  prepurge: { name: 'Smart pre-purge', group: 'Outside air & economizer',\n    behaviour: [\n      'Optional, needs outside-air optimization. During unoccupied, PrePurgeOccupiedTimeOffset before the next occupied period, the OA damper goes to PrePurgeOutsideDamperMinOpen for prePurgeRuntime, flushing the building with outside air.',\n      'Fan runs at PrePurgeFanSpeed (analog fan) or the matching number of fan stages.',\n      'If economizing asks for more OA than the pre-purge position, economizing wins. During preconditioning, the preconditioning setpoints drive the valves.'],\n    tuners: [['PrePurgeOccupiedTimeOffset', '180 min'], ['PrePurgeOutsideDamperMinOpen', '100%'], ['PrePurgeFanSpeed', '50%'], ['prePurgeRuntime', '—']],\n    confirm: ['Acceptance criteria give the pre-purge open position default as 50%.', 'Fan during preconditioning: text says the higher of pre-purge and fan loop; acceptance criteria say the fan follows preconditioning.'] },\n\n  /* ---- Inputs & protection ---- */\n  filter_status: { name: 'Filter status', group: 'Inputs & protection',\n    behaviour: ['Filter switch (N/O or N/C) or sensor-bus filter monitor reports OK / Replace; shown as a status message and usable for alerts.'] },\n\n  emergency_shutoff: { name: 'Emergency shutoff input', group: 'Inputs & protection',\n    behaviour: ['Emergency shutoff (N/O or N/C) detected → all relays off and all fan, conditioning and outside-air damper analog outputs at minimum, immediately (stage-down timers are not respected).'] },\n\n  ui_types: { name: 'Universal input types', group: 'Inputs & protection',\n    behaviour: [\n      'Current TX 0–10 / 0–20 / 0–50 A (0–10 V) — monitoring.',\n      'Supply air, return air, supply water temperature — thermistor, −58 to 302 °F (NTC type 2). Return air is used for air sampling.',\n      'CO₂ — 0–2000 ppm on 0–10 V — DCV.',\n      'Fresh-air damper feedback — 0–100% on 0–10 V — monitoring.',\n      'Dry contacts (N/O and N/C, threshold 10 kΩ): condensate overflow, door/window (Title 24 and normal), key card, generic alarm (monitoring), changeover.'] },\n\n  condensate: { name: 'Condensate overflow protection', group: 'Inputs & protection',\n    behaviour: ['When condensate overflow is detected, cooling, heating and fan outputs on relays/thermal valves are off and analog outputs are at minimum.'] },\n\n  door_window: { name: 'Door/window sensor', group: 'Inputs & protection',\n    behaviour: [\n      'Title 24 type: lowest mapped fan speed keeps running (analog fan at Analog at Recirc).',\n      'Normal type: all relays off, analog outputs at minimum.',\n      'A Title 24 and a normal door/window sensor of the same contact type cannot both be mapped.'] },\n\n  key_card: { name: 'Key card sensor', group: 'Inputs & protection',\n    behaviour: [\n      'Card in slot (occupant present): if unoccupied, the zone goes to forced occupied and the desired temperature changes.',\n      'Card out of slot: if occupied, the zone goes to key-card auto-away using the auto-away setback.',\n      'Key card has priority over the occupancy sensor.'] },\n\n  priority: { name: 'Safety and input priority', group: 'Inputs & protection',\n    behaviour: [\n      'Overall priority: Emergency shutoff > Freezestat > Door/window (Title 24) > Door/window > Condensate overflow > User intents.',\n      'Universal-input functions: Conditioning mode Off > Condensate overflow > Door/window (Title 24) > Door/window > Key card.'] },\n\n  building_limits: { name: 'Sensor validity against building limits', group: 'Inputs & protection',\n    behaviour: ['Building limits decide whether temperatures reported by the sensors are valid.'],\n    confirm: ['Source text (16 Oct addition) is incomplete.'] },\n\n  /* ---- Configuration ---- */\n  multi_module: { name: 'Multiple units in one zone', group: 'Configuration',\n    behaviour: ['Up to 4 units can be paired in one zone; the zone can also combine them with other terminal profiles (VAV, SSE, HyperStat/SmartStat) as multi-module.'],\n    confirm: ['Text says both \"up to three/four\".'] },\n\n  failsafe_settings: { name: 'Fail-safe (standalone) settings', group: 'Configuration',\n    behaviour: [\n      'All algorithms run in standalone mode with default tuners if the CCU is lost.',\n      'Sent to the device: OA damper minimum positions, DCV CO₂ target and threshold, MAT mapping and tuners, condensate override mapping, economizer (dry bulb/enthalpy) tuners, SAT control mode. Pre-purge is not sent.'] },\n\n  sensor_bus: { name: 'Sensor bus (one-wire) sensors', group: 'Configuration',\n    behaviour: [\n      'Duct temperature/humidity sensors on the connect module sensor bus: mixed air, optional supply air and optional outside air (temp, humidity and pressure logical addresses per sensor), plus a filter monitor (DPS).',\n      'Only one sensor of each kind (supply air, mixed air, outside air, current TX, filter, condensate, generic alarm) can be mapped across the sensor bus and universal inputs.'],\n    confirm: ['Physical addresses differ between sections (address 0 = mixed air vs address 0 = supply air + filter monitor).'] },\n\n  display_settings: { name: 'Device display settings', group: 'Configuration',\n    behaviour: ['Show humidity, CO₂ and PM2.5 on the device home screen (yes/no each); disable touch; brightness control.'],\n    tuners: [['PM2.5 target', '15 µg/m³']] },\n\n  temp_offset: { name: 'Temperature offset', group: 'Configuration',\n    behaviour: ['Configurable temperature offset for the onboard sensor, −10 °F to +10 °F.'] },\n\n  output_test: { name: 'Output test from configuration', group: 'Configuration',\n    behaviour: ['Each enabled relay can be forced on, and each analog output set to a test value (0.0–10.0 V), from the configuration screen to check wiring.'] },\n\n  default_config: { name: 'Default configuration on pairing', group: 'Configuration',\n    behaviour: [\n      'On first pairing the CCU loads the default configuration from the .ini file and shows it on the configuration page.',\n      'Changes made on the CCU are saved and sent to the device.'] },\n};\n\nconst PROFILES = {\n  '2pipe': {\n    name: '2-pipe FCU',\n    summary: 'One coil supplied with either chilled or hot water by the central plant. The controller decides heating or cooling operation from the supply water temperature (or a changeover sensor) and controls the fan speed and the water valve.',\n    typicalIO: 'Relays 3 + 1 (electric heat), thermal valves 2, analog outputs 4, universal inputs 6, sensor option PoR',\n    portSets: [{ device: 'TFCU', ports: [['Electric heat', 'Aux heating'], ['Digital out 1', 'Fan low speed'], ['Digital out 2', 'Fan medium speed'], ['Digital out 3', 'Fan high speed'],\n      ['Thermal valve 1', 'Water valve'], ['Thermal valve 2', 'Water valve'], ['Analog out 1', 'Fan speed'], ['Analog out 2', 'Water modulating valve'],\n      ['Analog out 3', 'Externally mapped – not used'], ['Analog out 4', 'FA modulating damper'], ['Thermistor input 1', 'Return air temperature (mandatory)'],\n      ['Universal input 2', 'Supply air temperature'], ['Universal input 3', 'Supply water temperature (mandatory)'], ['Universal input 4', 'CO₂ sensor / door-window sensor'],\n      ['Universal input 5', 'Fresh-air damper feedback / CO₂ sensor'], ['Universal input 6', 'Condensate overflow N/C']],\n    options: [\n      ['Digital outputs', 'Fan low speed – ventilation, Fan low, Fan medium, Fan high, Water valve, Fan enable, Occupied enable, FA damper, Humidifier, Dehumidifier, Externally mapped'],\n      ['Analog outputs', 'Water modulating valve, Fan speed, FA / DCV modulating damper, Externally mapped'],\n      ['Universal inputs', 'Current TX (0–10, 0–20, 0–50 A), Supply water temp, Supply air temp, Return air temp, CO₂, Condensate overflow N/O & N/C, Fresh-air damper feedback, Door/window Title 24 N/O & N/C, Door/window N/O & N/C, Key card N/O & N/C, Generic alarm N/O & N/C, Changeover N/O & N/C']] },\n      { device: 'MyStat', ports: [['Relay 1', 'Water valve'], ['Relay 2', 'Fan low speed'], ['Relay 3', 'Aux heating'], ['Relay 4', 'Fan high speed'], ['Analog out', 'Modulating water valve'], ['Universal input', 'Supply water temperature (always enabled)']],\n        options: [['Relays', 'Fan low speed, Fan high speed, Water valve, Aux heating, Fan enable, Occupied enable, Humidifier, Dehumidifier, Externally mapped, DCV damper'],\n          ['Analog out', 'Modulating water valve, Fan speed, Externally mapped, DCV damper'], ['Universal input', 'Supply water temperature (always enabled)']] }],\n    features: [\n      'zone_load_pi', 'pi_hold', { id: 'user_intent', tuners: [['maxHeatingUserTemp', '72 °F'], ['minHeatingUserTemp', '67 °F'], ['maxCoolingUserTemp', '77 °F'], ['minCoolingUserTemp', '72 °F']] }, 'occupancy', 'zone_switchover',\n      'cond_modes', { id: 'fan_off', behaviour: ['Water sampling continues while the fan is off; air sampling is not done.', 'Conditioning / fan mode vs sampling: Off/Off → no water or air sampling; Off/On → air sampling only; On/Off → water sampling only.'] },\n      'water_mode_detect', 'valve_onoff', { id: 'valve_modulating', tuners: [['analogOutXAtMinWaterValve', '0 V'], ['analogOutXAtMaxWaterValve', '10 V']] },\n      'thermal_valve_pwm', 'water_sampling', 'air_sampling',\n      'fan_staging', { id: 'fan_analog', tuners: [['analogOutXAtMinFan', '0 V'], ['analogOutXAtMaxFan', '10 V'], ['analogOutXAtFanLow', '70%'], ['analogOutXAtFanMedium', '80%'], ['analogOutXAtFanHigh', '100%']] },\n      'fan_modes', 'fan_enable', { id: 'min_fan_runtime', confirm: ['Text also says 2 minutes in places.'] },\n      { id: 'analog_recirc', confirm: ['Default written as \"4V 2V\".'] },\n      { id: 'aux_heat', behaviour: ['In heating or cooling operation with Auto fan, the highest mapped fan speed runs while the electric heat is on (High, else Medium, else Low).', 'Electric heat and the water valve relay are off when the fan is off.'] },\n      'eh_pwm',\n      'fa_damper', { id: 'dcv_damper', tuners: [['analogOutXAtMinDCVDamper', '0 V'], ['analogOutXAtMaxDCVDamper', '10 V']] }, { id: 'humidity', confirm: ['Humidity behaviour is taken from the CPU profile; the FCU documents only list the outputs.'] },\n      'ui_types', 'condensate', 'door_window', 'key_card', 'priority', 'building_limits',\n      'default_config'],\n  },\n\n  '4pipe': {\n    name: '4-pipe FCU',\n    summary: 'Separate heating and cooling coils, each with its own supply. The controller controls the fan speed and which coil valve opens.',\n    typicalIO: 'Relays 3 + 1 (electric heat), thermal valves 2, analog outputs 4, universal inputs 6, sensor option PoR',\n    portSets: [{ device: 'TFCU', ports: [['Electric heat', 'Aux heating'], ['Digital out 1', 'Fan low speed'], ['Digital out 2', 'Fan medium speed'], ['Digital out 3', 'Fan high speed'],\n      ['Thermal valve 1', 'Cooling water valve'], ['Thermal valve 2', 'Heating water valve'], ['Analog out 1', 'Fan speed'], ['Analog out 2', 'Cooling modulating valve'],\n      ['Analog out 3', 'Heating modulating valve'], ['Analog out 4', 'FA modulating damper'], ['Thermistor input 1', 'Return air temperature (mandatory)'],\n      ['Universal input 2', 'Supply air temperature'], ['Universal input 3', 'Supply water temperature'], ['Universal input 4', 'CO₂ sensor / door-window sensor'],\n      ['Universal input 5', 'Fresh-air damper feedback / CO₂ sensor'], ['Universal input 6', 'Condensate overflow']],\n    options: [\n      ['Digital outputs', 'Fan low speed – ventilation, Fan low, Fan medium, Fan high, Water valve, Fan enable, Occupied enable, DCV damper, Externally mapped'],\n      ['Analog outputs', 'Water modulating valve, Fan speed, DCV modulating damper, Externally mapped'],\n      ['Universal inputs', 'Current TX (0–10, 0–20, 0–50 A), Supply water temp, Supply air temp, Return air temp, CO₂, Condensate, Fresh-air damper feedback, Door/window Title 24 N/O & N/C, Door/window N/O & N/C, Key card N/O & N/C, Generic alarm N/O & N/C']] },\n      { device: 'MyStat', ports: [['Relay 1', 'Fan low speed'], ['Relay 2', 'Fan high speed'], ['Relay 3', 'Water valve'], ['Relay 4', 'Aux heating'], ['Analog out', 'Modulating water valve'], ['Universal input', 'Supply water temperature']],\n        options: [['Relays', 'Fan low speed, Fan high speed, Water valve, Aux heating, Fan enable, Occupied enable, Humidifier, Dehumidifier, Externally mapped, DCV damper'],\n          ['Analog out', 'Modulating water valve, Fan speed, Externally mapped, DCV damper'], ['Universal input', 'Supply water temperature, Airflow temperature, Generic alarm N/O, Generic alarm N/C, Key card sensor, Door/window sensor']] }],\n    features: [\n      'zone_load_pi', 'pi_hold', { id: 'user_intent', tuners: [['maxHeatingUserTemp', '72 °F'], ['minHeatingUserTemp', '67 °F'], ['maxCoolingUserTemp', '77 °F'], ['minCoolingUserTemp', '72 °F']] }, 'occupancy',\n      { id: 'cond_modes', behaviour: ['Modes offered follow the configuration: heating and cooling mapped → Off/Auto/Heat only/Cool only; heating only → Off/Heat only; cooling only → Off/Cool only; cooling + electric heat → all four.'] },\n      { id: 'fan_off', behaviour: ['Water sampling continues while the fan is off; air sampling is not done.', 'Conditioning / fan mode vs sampling: Off/Off → no water or air sampling; Off/On → air sampling only; On/Off → water sampling only.'] },\n      { id: 'valve_onoff', name: 'Cooling and heating valves on/off (relay)', behaviour: ['Cooling valve follows the cooling loop output; heating valve follows the heating loop output.', 'Both valves off (analog valves at minimum) when the fan is off.'] },\n      { id: 'valve_modulating', name: 'Modulating cooling and heating valves (analog)', behaviour: ['Cooling valve signal follows the cooling loop; heating valve signal follows the heating loop.'],\n        tuners: [['analogOutXAtMinCoolingValve', '2 V'], ['analogOutXAtMaxCoolingValve', '10 V'], ['analogOutXAtMinHeatingValve', '2 V'], ['analogOutXAtMaxHeatingValve', '10 V']] },\n      'thermal_valve_pwm', 'air_sampling',\n      'fan_staging', { id: 'fan_analog', tuners: [['analogOutXAtMinFan', '2 V'], ['analogOutXAtMaxFan', '10 V'], ['analogOutXAtFanLow', '30%'], ['analogOutXAtFanMedium', '60%'], ['analogOutXAtFanHigh', '100%']] },\n      'fan_modes', 'fan_enable', 'min_fan_runtime',\n      { id: 'analog_recirc', confirm: ['A \"Recirculation\" note says analogOutXAtMin (fan) and Analog at Recirc are both fixed at 2 V, while other sections give 4 V as the default.'] },\n      { id: 'aux_heat', behaviour: [\n          'Both coils configured → electric heat is aux reheat. Heating-only → electric heat is secondary (aux) heat, as on the 2-pipe heating side. Cooling-only → electric heat is the primary heat source (see Electric heat PWM).',\n          'Auto fan: Fan medium runs whenever the electric heat is on; if medium is not mapped, the lowest mapped speed or Fan enable. Fixed fan speed: relays follow the user speed and the heat follows its own activation rule.',\n          'Electric heat and valves are off when the fan is off.'],\n        confirm: ['Worked example says it deactivates \"2 °F less than heating desired temp\" with the same numbers as 2-pipe.'] },\n      { id: 'eh_pwm', behaviour: ['Applies when the 4-pipe unit is configured with the cooling coil only.'] },\n      'fa_damper', { id: 'dcv_damper', tuners: [['analogOutXAtMinDCVDamper', '2 V'], ['analogOutXAtMaxDCVDamper', '10 V']] }, { id: 'humidity', confirm: ['Humidity behaviour is taken from the CPU profile; the FCU documents only list the outputs.'] },\n      { id: 'ui_types', confirm: ['Changeover sensor N/O is mapped 0 = Heating, 1 = Cooling here (opposite of 2-pipe), and changeover is missing from the universal-input option list.'] },\n      'condensate', 'door_window', 'key_card', 'priority',\n      'default_config'],\n  },\n\n  cpu: {\n    name: 'CPU (conventional package unit)',\n    summary: 'Packaged unit with simple independent cooling and heating stages: up to 2 cooling + 2 heating stages with a single-stage fan, or 1 stage with a 2-speed fan; one analog output for a VFD, valve or modulating cooling/heating. Works as a residential/hotel unit or, with Fan enable mapped, as a commercial unit. Target applications: single-zone staged CAV RTU, single-zone modulating VAV RTU, split units; replacement for 4-wire thermostats (self-powered from the switched load).',\n    typicalIO: '4 relays, 1 analog output, 1 universal input; onboard temperature, humidity and occupancy sensing',\n    portSets: [{ device: 'MyStat', ports: [['Relay 1 (Y1)', 'Cooling stage 1'], ['Relay 2 (Y2)', 'Fan low speed'], ['Relay 3 (G)', 'Heating stage 1'], ['Relay 4 (W1)', 'Fan high speed'], ['Analog out', 'Cooling'], ['Universal input', 'Key card sensor']],\n      options: [['Relays', 'Cooling stage 1, Cooling stage 2, Heating stage 1, Heating stage 2, Fan low speed, Fan high speed, Fan enable, Occupied enable, Humidifier, Dehumidifier, Externally mapped, DCV damper'],\n        ['Analog out', 'Cooling, Heating, Linear fan speed, Staged fan, Externally mapped, DCV damper'],\n        ['Universal input', 'Airflow temperature, Generic alarm N/O, Generic alarm N/C, Key card sensor, Door/window sensor, 75F wireless door sensor']] }],\n    features: [\n      'zone_load_pi', 'pi_hold', { id: 'user_intent', behaviour: ['Target min/max inside humidity appear only when a humidifier or dehumidifier is mapped.'] }, 'occupancy',\n      { id: 'zone_switchover', behaviour: ['Switch from heating to cooling happens where the cooling loop output becomes > 0 as the temperature keeps rising (and vice versa); until then the previous operation mode is held.'] },\n      'cond_modes', 'fan_off',\n      'staged_conditioning', 'analog_conditioning',\n      { id: 'fan_staging', behaviour: ['HPU/CPU: lower fan relays stay on together with higher ones (stated in the HPU profile).', 'MyStat CPU has 2 fan speeds (low, high): Low on when fan loop > relayActivationHysteresis, off at 0; High on above 50% + H/2, off at ≤ 50% − H/2.'],\n        confirm: ['Example text refers to \"3 stages\" and \"Fan stage 3 … 66%\" although only low/high are offered.'] },\n      { id: 'fan_analog', tuners: [['analogOutXAtMinFan', '2 V'], ['analogOutXAtMaxFan', '10 V'], ['analogOutXAtFanLow', '30%'], ['analogOutXAtFanMedium', '60%'], ['analogOutXAtFanHigh', '100%']] },\n      'fan_staged_analog', 'fan_modes', 'fan_application', 'fan_enable',\n      { id: 'min_fan_runtime', behaviour: ['Staged fan config: runs at the stage-1 fan speed; linear (analog) fan: last known value in occupied mode; relay fan: last known speed.'] },\n      { id: 'analog_recirc', behaviour: ['Staged fan config: Analog at Recirc sets the fan speed when the loops are zero / zone in deadband, so the zone still gets recirculation.'] },\n      { id: 'humidity' },\n      'ui_types',\n      { id: 'door_window', behaviour: ['Title 24: mechanical cooling is shut off and the minimum fan speed runs — analog fan at Analog at Min, staged fan at Analog at Recirc, relay fan at the lowest mapped speed.', 'Up to 2 door/window sensors per unit (including the 75F wireless door sensor); only one key card sensor.'],\n        confirm: ['FCU profiles run the analog fan at Analog at Recirc for Title 24; CPU says Analog at Min.'] },\n      'key_card',\n      { id: 'default_config', confirm: ['Onboard sensing is listed as temperature/humidity/occupancy, while another section mentions onboard CO₂ for DCV.', 'Relay terminal labels differ between tables (G/W1 shown as Fan enable/Heating stage 1 in one, Heating stage 1/Fan high in the default list).'] }],\n  },\n\n  hpu: {\n    name: 'HPU (heat pump unit)',\n    summary: 'A compressor provides both cooling and heating; a reversing valve (changeover relay O/B) decides which. An auxiliary heat source such as an electric element is added for when compressor heating is not enough.',\n    typicalIO: 'HyperStat: 6 relays, 3 analog outputs, 2 thermistor inputs, 2 analog inputs; onboard temperature, humidity, CO₂, occupancy, sound and light. MyStat: 4 relays, 1 analog output, 1 universal input',\n    portSets: [\n      { device: 'HyperStat', ports: [['Relay 1 (Y1)', 'Compressor stage 1'], ['Relay 2 (Y2)', 'Compressor stage 2'], ['Relay 3 (G)', 'Fan low speed'], ['Relay 4 (W1)', 'Aux heating stage 1'], ['Relay 5 (W2)', 'Fan medium speed'], ['Relay 6 (O/B)', 'Changeover, type O (energize in cooling)'],\n          ['Analog out 1', 'Compressor speed'], ['Analog out 2', 'Fan speed'], ['Analog out 3', 'DCV damper'], ['Thermistor 1', 'Airflow temperature'], ['Thermistor 2', 'Door/window sensor 1'], ['Analog in 1', 'Key card sensor'], ['Analog in 2', 'Current TX (0–20 A)']],\n        options: [['Relays', 'Compressor stage 1, 2, 3, Aux heating stage 1, 2, Fan low, Fan medium, Fan high, Fan enable, Occupied enable, Humidifier, Dehumidifier, Changeover (type O or B), DCV damper'],\n          ['Analog outputs', 'Compressor speed, Fan speed, DCV damper'], ['Thermistor 2', 'Door/window sensor 1, External 10K room temperature sensor'],\n          ['Analog inputs', 'Current TX (0–10, 0–20, 0–50 A), Key card sensor, Door/window sensor'], ['Other', 'Occupancy sensing enable']] },\n      { device: 'MyStat', ports: [['Relay 1', 'Compressor stage 1'], ['Relay 2', 'Aux heating stage'], ['Relay 3', 'Fan low speed'], ['Relay 4', 'O – energize in cooling'], ['Analog out', 'Compressor speed'], ['Universal input', 'Key card sensor']],\n        options: [['Relays', 'Compressor stage 1, Compressor stage 2, Aux heating stage, O – energize in cooling, B – energize in heating, Fan low speed, Fan high speed, Fan enable, Occupied enable, Humidifier, Dehumidifier, Externally mapped, DCV damper'],\n          ['Analog out', 'Compressor speed, Fan speed, Externally mapped, DCV damper'], ['Universal input', 'Airflow temperature, Generic alarm N/O, Generic alarm N/C, Key card sensor, Door/window sensor']] }],\n    features: [\n      'zone_load_pi', 'pi_hold', { id: 'user_intent', behaviour: ['Target min/max inside humidity appear only when a humidifier or dehumidifier is mapped.'] }, 'occupancy', 'zone_switchover',\n      { id: 'cond_modes', behaviour: ['Change request: with conditioning Off and fan Auto, fan stages still run from the cooling loop (fan loop); a Fan enable relay stays on when occupied and turns on when unoccupied whenever fan loop > 0.'],\n        confirm: ['This change request conflicts with \"Off: all outputs off\".'] },\n      'fan_off',\n      'compressor_staged', 'compressor_modulating', 'hp_changeover',\n      { id: 'fan_staging', behaviour: ['HPU/CPU: lower fan relays stay on together with higher ones (at 100% loop Low, Medium and High are all on), unlike the FCU profiles where only the highest qualifying stage is on.'] },\n      { id: 'fan_analog', tuners: [['analogOutXAtMinFan', '2 V'], ['analogOutXAtMaxFan', '10 V'], ['analogOutXAtFanLow', '70%'], ['analogOutXAtFanMedium', '80%'], ['analogOutXAtFanHigh', '100%']],\n        confirm: ['Acceptance criteria give 30% / 60% / 100% as the defaults.'] },\n      { id: 'fan_modes', behaviour: ['Fixed Medium or High modes also switch on the lower mapped fan relays.'] }, 'fan_enable',\n      'aux_heat_2stage',\n      { id: 'dcv_damper', tuners: [['analogOutXAtMinDCVDamperPos', '2 V'], ['analogOutXAtMaxDCVDamperPos', '10 V'], ['CO₂ damper opening rate', '10% (0–200%)'], ['CO₂ threshold', '800 ppm (0–2000)'], ['CO₂ target', '1000 ppm (0–2000)']] },\n      'dcv_relay', 'humidity',\n      { id: 'ui_types', behaviour: ['Thermistor 2 can be a door/window sensor or an external 10K room temperature sensor.', 'Up to 2 door/window sensors per unit, numbered by input; only one key card sensor.'] },\n      'door_window', 'key_card',\n      'temp_offset', 'output_test',\n      { id: 'default_config', confirm: ['Acceptance criteria list different relay defaults (Cooling stage 1/2, Heating stage 1, Fan high on relay 5) and an \"Aux heating\" analog output option (2–10 V) that is not in the main option list.'] }],\n  },\n\n  uv2: {\n    name: 'Unit ventilator, 2-pipe with economizer',\n    summary: 'Classroom-style unit ventilator (schools, nursing homes, healthcare) bringing conditioned outdoor air into the space: heating, ventilation, mechanical cooling and economizer cooling from one unit. Retrofit on HyperStat Split + connect module replacing 2-wire unit controllers. Typical UVs have an outdoor-air damper, 1–3 fan stages and a modulating water valve; supply air temperature is controlled by face & bypass damper or by a modulating valve. Outside-air optimization (economizer, DCV, MAT safety, pre-purge) can be switched off to run as a plain 2-pipe unit. Markets: US & Canada.',\n    typicalIO: 'HyperStat Split + connect module: 8 relays, 4 analog outputs, 8 universal inputs, sensor bus (3 addresses); onboard temperature, humidity, CO₂, PM2.5',\n    portSets: [{ device: 'HyperStat Split', ports: [['Sensor bus address 0', 'Supply air temperature & humidity, filter monitor'], ['Sensor bus address 1', 'Mixed air temperature & humidity'], ['Sensor bus address 2', 'Outside air temperature & humidity'],\n        ['Relay 1', 'Fan medium speed'], ['Relay 2', 'Fan high speed'], ['Relay 3', 'Fan low speed – ventilation'], ['Relay 4', 'Aux heating stage 1'], ['Relay 5', 'Aux heating stage 2'], ['Relay 6', 'Water valve'], ['Relay 7', 'Occupied enable'], ['Relay 8', 'Fan enable'],\n        ['Analog out 1', 'Fan speed'], ['Analog out 2', 'Face & bypass damper'], ['Analog out 3', 'Outside air optimization damper'], ['Analog out 4', 'DCV modulating damper'],\n        ['Universal input 1', 'Supply water temperature (mandatory)'], ['Universal input 2', 'Supply air temperature'], ['Universal input 3', 'Mixed air temperature'], ['Universal input 4', 'Outside air temperature'],\n        ['Universal input 5', 'Current TX (0–50 A)'], ['Universal input 6', 'Condensate overflow N/C'], ['Universal input 7', 'Filter clogged N/O'], ['Universal input 8', 'Generic alarm N/O']],\n      options: [['Relays', 'Fan low speed – ventilation, Fan low, Fan medium, Fan high, Aux heating stage 1, Aux heating stage 2, Water valve, Fan enable, Occupied enable, F&B damper, DCV damper, Humidifier, Dehumidifier, Externally mapped'],\n        ['Analog outputs', 'Water modulating valve, Fan speed, Face & bypass damper, OA optimization damper, DCV damper, Externally mapped'],\n        ['Universal inputs', 'Supply air, supply water, mixed air, outside air temperature; CO₂; filter status N/O & N/C; condensate overflow N/O & N/C; door/window Title 24 N/O & N/C; door/window N/O & N/C; key card N/O & N/C; generic alarm N/O & N/C; voltage input; thermistor input; generic 1–100 kΩ; current TX 0–10/20/30/50/60/100/120/150/200 A; emergency shutoff N/O & N/C; fan run status N/O & N/C; outside air damper feedback; fire alarm status N/O & N/C']] }],\n    features: [\n      'zone_load_pi', 'pi_hold', { id: 'user_intent', behaviour: ['Target min/max inside humidity appear only when a humidifier or dehumidifier is mapped.'] }, 'occupancy',\n      { id: 'zone_switchover', behaviour: ['Switch happens where the opposite loop output becomes > 0; until then the previous operation mode is held.'] },\n      { id: 'cond_modes', behaviour: [\n          'Water valve / face position only when the supply water matches the demand (chilled water + cooling demand, hot water + heating demand); otherwise the valve is closed/at minimum, the face & bypass damper fully bypassed and the fan off or at minimum (low-ventilation at low).',\n          'Heat only with chilled water: heating comes from aux heat; cool only: aux heat never runs.',\n          'Economizer runs only with cooling demand in Auto or Cool only; DCV, MAT safety and condensate override always run.',\n          'Condensate overflow or conditioning Off: all relays off, all analog outputs off/minimum.'] },\n      { id: 'fan_off', behaviour: ['Fan Off: water valve and fan relays off, analog outputs at minimum.'] },\n      'sat_control', 'fb_damper', 'sa_tempering',\n      { id: 'water_mode_detect', behaviour: ['Without a hard-wired or communicated supply water temperature, the unit runs heating only and assumes hot water; no sampling.'], tuners: [] },\n      { id: 'valve_onoff', behaviour: ['Uses standaloneRelayActivationHysteresis.'] },\n      { id: 'valve_modulating', tuners: [['analogOutXAtMinWaterValve', '2 V'], ['analogOutXAtMaxWaterValve', '10 V']] },\n      { id: 'water_sampling', confirm: [] },\n      { id: 'fan_staging', behaviour: ['Only one fan relay is on at a time. Fan low and Fan low-ventilation cannot both be mapped.'] },\n      { id: 'fan_analog', tuners: [['analogOutXAtMinFan', '2 V'], ['analogOutXAtMaxFan', '10 V'], ['analogOutXAtFanLow', '30%'], ['analogOutXAtFanMedium', '60%'], ['analogOutXAtFanHigh', '100%']] },\n      'fan_modes', 'fan_enable',\n      { id: 'aux_heat_2stage', confirm: ['UV text says reheat is used only in cooling mode, while heat-only with chilled water uses aux heat for heating.', 'Fan behaviour while aux heat runs is not described for the UV.'] },\n      'economizer', 'oa_min_position', 'dcv_oa', 'mat_safety', 'prepurge',\n      { id: 'dcv_damper', tuners: [['analogOutXAtMinDCVDamper', '2 V'], ['analogOutXAtMaxDCVDamper', '10 V']] },\n      { id: 'humidity', behaviour: ['Humidification is locked out when the fan is off or duct humidity exceeds the high limit.'] },\n      { id: 'ui_types', behaviour: ['Adds voltage input (0–10 V), thermistor input (ohms), generic 1–100 kΩ, current TX up to 200 A, emergency shutoff, fan run status, fire alarm status, outside-air damper feedback, filter status and condensate pump failure — boolean inputs show OK/Replace, OK/Drain or Normal/Fault.'],\n        confirm: ['Universal input 8 (generic alarm) is described with the filter text.'] },\n      { id: 'condensate', behaviour: ['Unit ventilator: overflow puts the whole unit into conditioning Off (all relays off, analogs at minimum), updates the status and raises an alert to all peripherals.'] },\n      'filter_status', 'emergency_shutoff',\n      { id: 'door_window', behaviour: ['Title 24 type keeps mechanical ventilation and runs the fan per Title 24; the non-Title 24 type resets all loops (fan, heating, cooling). Each shows as its own schedule state.'],\n        confirm: ['Resetting loops conflicts with \"Keep PI loops when outputs are forced off\".'] },\n      'key_card', 'multi_module', 'failsafe_settings', 'sensor_bus', 'display_settings',\n      { id: 'default_config', behaviour: ['Outside-air optimization is on by default; turning it off hides economizer, DCV-on-OA, pre-purge and the OA damper output option. Enabling it requires mixed air and outside air sensors and an OA damper.'] }],\n  },\n\n  uv4: {\n    name: 'Unit ventilator, 4-pipe with economizer',\n    summary: 'Unit ventilator with separate heating and cooling coils (hot and chilled water), retrofitted on HyperStat Split + connect module. Supply air temperature via face & bypass damper with 2-position heating and cooling valves, or via modulating (or 2-position) heating and cooling valves. Outside-air optimization adds economizer, DCV, MAT safety and pre-purge. Markets: US & Canada.',\n    typicalIO: 'HyperStat Split + connect module: 8 relays, 4 analog outputs, 8 universal inputs, sensor bus (addresses 0–2; CO₂ on address 3 not yet available)',\n    portSets: [{ device: 'HyperStat Split', ports: [['Sensor bus address 0', 'Supply air temperature & humidity, filter monitor'], ['Sensor bus address 1', 'Mixed air temperature & humidity'], ['Sensor bus address 2', 'Outside air temperature & humidity'], ['Sensor bus address 3', 'CO₂ (not available in 4P UV yet)'],\n        ['Relay 1', 'Fan medium speed'], ['Relay 2', 'Fan high speed'], ['Relay 3', 'Fan low speed – ventilation'], ['Relay 4', 'Heating water valve'], ['Relay 5', 'Aux heating stage 1'], ['Relay 6', 'Cooling water valve'], ['Relay 7', 'Occupied enable'], ['Relay 8', 'Fan enable'],\n        ['Analog out 1', 'Fan speed'], ['Analog out 2', 'Face & bypass damper'], ['Analog out 3', 'Outside air optimization damper'], ['Analog out 4', 'DCV modulating damper'],\n        ['Universal input 1', 'Supply water temperature'], ['Universal input 2', 'Supply air temperature'], ['Universal input 3', 'Mixed air temperature'], ['Universal input 4', 'Outside air temperature'],\n        ['Universal input 5', 'Current TX (0–50 A)'], ['Universal input 6', 'Condensate overflow N/C'], ['Universal input 7', 'Filter clogged N/O'], ['Universal input 8', 'Generic alarm N/O']],\n      options: [['Relays', 'Fan low speed – ventilation, Fan low, Fan medium, Fan high, Aux heating stage 1, Aux heating stage 2, Cooling water valve, Heating water valve, Fan enable, Occupied enable, F&B damper, DCV damper, Humidifier, Dehumidifier, Externally mapped'],\n        ['Analog outputs', 'Cooling modulating valve, Heating modulating valve, Face & bypass damper, Fan speed, OA optimization damper, DCV damper, Externally mapped'],\n        ['Universal inputs', 'Supply air, chilled water supply, hot water supply, mixed air, outside air temperature; CO₂; filter status N/O & N/C; condensate overflow N/O & N/C; door/window Title 24 N/O & N/C; door/window N/O & N/C; key card N/O & N/C; generic alarm N/O & N/C; voltage input; thermistor input; generic 1–100 kΩ; current TX 0–10/20/30/50/60/100/120/150/200 A; emergency shutoff N/O & N/C; fan run status N/O & N/C; outside air damper feedback; fire alarm status N/O & N/C']] }],\n    features: [\n      'zone_load_pi', 'pi_hold', { id: 'user_intent', behaviour: ['Target min/max inside humidity appear only when a humidifier or dehumidifier is mapped.'] }, 'occupancy',\n      { id: 'zone_switchover', behaviour: ['Switch happens where the opposite loop output becomes > 0; until then the previous operation mode is held.'] },\n      { id: 'cond_modes', behaviour: [\n          'Modes offered follow the mapping: heating + cooling valves (with or without aux) → Auto/Heat/Cool/Off; cooling valve + aux → Auto/Heat/Cool/Off; heating valve only or aux only → Heat/Off; cooling valve only → Cool/Off; nothing → Off.',\n          'Valve opens only when the demand matches the available water (chilled water + cooling, hot water + heating); otherwise valves closed/at minimum, face & bypass fully bypassed, fan off or at minimum (low-ventilation at low).',\n          'Heat only with only chilled water: heating from aux heat. Cool only: aux heat never runs; with heating load and the heating valve open, only the heating valve switches off and F&B/fan go off or to minimum.',\n          'Economizer only with cooling demand in Auto or Cool only; DCV, MAT safety and condensate override always run.'],\n        confirm: ['Cool-only case (b) still refers to \"Th2 is less than 65F\" from the 2-pipe text.'] },\n      { id: 'fan_off', behaviour: ['Fan Off: water valve and fan relays off, analog outputs at minimum.'] },\n      'sat_control', 'fb_damper',\n      { id: 'sa_tempering', behaviour: [\n          'Heating valve follows the SA tempering loop: relay on when the loop > relayActivationHysteresis; analog between analogOutXAtMinHeatingWaterValve and …Max.',\n          'Zone load wins: with cooling load, neither valve is driven by tempering; with heating load, zone heating takes priority. Not active in Cool only.',\n          'Analog fan runs at Analog at Recirc while tempering; after conditioning the F&B damper holds its position for minFanRuntimePostConditioning.'],\n        confirm: ['4P UV says tempering works when CO₂ is above the threshold and DCV is active; 2P UV says CO₂ below threshold and DCV loop 0.'] },\n      { id: 'valve_onoff', name: 'Cooling and heating valves on/off (relay)', behaviour: ['Cooling valve follows the cooling loop, heating valve the heating loop; uses standaloneRelayActivationHysteresis.'] },\n      { id: 'valve_modulating', name: 'Modulating cooling and heating valves (analog)', behaviour: ['Cooling valve signal follows the cooling loop; heating valve signal follows the heating loop.'],\n        tuners: [['analogOutXAtMinCoolingValve', '2 V'], ['analogOutXAtMaxCoolingValve', '10 V'], ['analogOutXAtMinHeatingValve', '2 V'], ['analogOutXAtMaxHeatingValve', '10 V']] },\n      { id: 'fan_staging', behaviour: ['Only one fan relay is energized at a time. Fan low and Fan low-ventilation cannot both be mapped.'] },\n      { id: 'fan_analog', tuners: [['analogOutXAtMinFan', '2 V'], ['analogOutXAtMaxFan', '10 V'], ['analogOutXAtFanLow', '30%'], ['analogOutXAtFanMedium', '60%'], ['analogOutXAtFanHigh', '100%']] },\n      { id: 'fan_modes', behaviour: ['Unoccupied: fan relays operate as in Auto.'] }, 'fan_enable',\n      { id: 'min_fan_runtime', behaviour: ['Applies when conditioning drops to 0, on the occupied → unoccupied transition or from load to deadband within occupied. The stage-down timer starts only after the minimum fan run time.'] },\n      { id: 'aux_heat_2stage', behaviour: ['UV: only one fan relay is energized — aux stage 1 runs Fan medium (or Low if Medium not mapped), stage 2 runs Fan high.'],\n        confirm: ['Text says reheat is used only in cooling mode, while heat-only with chilled water uses aux heat for heating.'] },\n      'economizer',\n      { id: 'oa_min_position', behaviour: ['Staged fan with economizer active: the stage-1 analog value is used for fan control.'] },\n      'dcv_oa',\n      { id: 'mat_safety', behaviour: ['Applies only to the OA modulating damper (analog) and OA damper (relay).'] },\n      'prepurge',\n      { id: 'dcv_damper', tuners: [['analogOutXAtMinDCVDamper', '2 V'], ['analogOutXAtMaxDCVDamper', '10 V']] },\n      'humidity',\n      { id: 'ui_types', behaviour: [\n          'Adds chilled water and hot water supply temperatures, voltage input, thermistor input, generic 1–100 kΩ, current TX up to 200 A, emergency shutoff, fan run status, fire alarm status, outside-air damper feedback, filter status and condensate overflow.',\n          'HyperStat Split input map (CCU → firmware type) also lists building and duct static pressure (0–1/2/10 in.WC), discharge air temperature, discharge/exhaust fan run, trip and auto/manual status, and high/low differential pressure switches; current TX 0–30/60/100/120/150/200 A and pressure sensors are sent to firmware as generic voltage, status contacts as generic resistance.'],\n        confirm: ['Firmware types for fire alarm N/C, door/window N/O (both types), key card N/O & N/C and supply water temperature are \"to be filled in\".', 'Universal input 8 (generic alarm) is described with the filter text.'] },\n      { id: 'condensate', behaviour: ['4P UV: overflow switches all relays off and keeps analog outputs at minimum; status updated.'] },\n      'filter_status', 'emergency_shutoff',\n      { id: 'door_window', behaviour: ['Title 24 type keeps mechanical ventilation; the non-Title 24 type resets all loops.'], confirm: ['Resetting loops conflicts with \"Keep PI loops when outputs are forced off\".'] },\n      'key_card', 'multi_module',\n      { id: 'failsafe_settings', confirm: ['4P UV marks most of the settings list with \"?\" (OA minimum positions, DCV, economizer); MAT, condensate override and SAT control mode \"should be there\"; pre-purge optional.'] },\n      { id: 'sensor_bus', behaviour: ['Address 3 (CO₂) is not used in 4P UV; to be added later for all Split profiles.'] },\n      { id: 'display_settings', behaviour: ['Also VOC on the home screen. 4P UV deviations: no space/desired temperature display and no PIN lock (default disabled) — planned for 2P UV.'] },\n      { id: 'default_config', behaviour: ['Outside-air optimization enabling requires mixed air and outside air sensors and an OA damper; F&B vs modulating-valve choice restricts analog options only.'],\n        confirm: ['Relay 7 default is Occupied enable here; the 2-pipe UV document listed Aux heating stage 2 for the 4P UV relay 7.'] }],\n  },\n};\n\n/* Resolve a profile's feature entry: shared feature + profile-specific additions. */\nfunction profileFeature(entry) {\n  const e = typeof entry === 'string' ? { id: entry } : entry;\n  const base = FEATURES[e.id];\n  return {\n    id: e.id, name: e.name || base.name, group: base.group,\n    behaviour: [...(base.behaviour || []), ...(e.behaviour || [])],\n    tuners: e.tuners ? [...(base.tuners || []), ...e.tuners] : (base.tuners || []),\n    confirm: [...(base.confirm || []), ...(e.confirm || [])],\n  };\n}\n\n/* All features of a profile, resolved and ordered by FEATURE_GROUPS (stable within a group). */\nfunction profileFeatures(pid) {\n  return PROFILES[pid].features.map(profileFeature)\n    .map((f, i) => ({ f, i })).sort((a, b) => FEATURE_GROUPS.indexOf(a.f.group) - FEATURE_GROUPS.indexOf(b.f.group) || a.i - b.i).map(x => x.f);\n}\n\n/* Shared form definition: inlined into both the page and the Worker by build.mjs.\n   Edit questions here only. */\nconst O = (...pairs) => pairs.map(p => Array.isArray(p) ? {v:p[0], l:p[1]} : {v:p, l:p});\n\nconst SECTIONS = [\n  { id:'overview', core:true, title:'Overview', desc:'What is being asked for, and why.', fields:[\n    { key:'overview.title', label:'Requirement / product name', type:'text', wide:true, hint:'Working name is fine.' },\n    { key:'overview.requested_by', label:'Requested by', type:'text' },\n    { key:'overview.date_needed', label:'Needed by', type:'text', hint:'Date or quarter, e.g. 2027-Q3.' },\n    { key:'overview.product_type', label:'Product type', type:'select', options:O(['thermostat','Thermostat'],['sensor','Sensor'],['controller','Controller'],['io_module','I/O expansion module'],['gateway','Gateway'],['tablet','Tablet / touch panel'],['other','Other']) },\n    { key:'overview.product_type_other', label:'Describe product type', type:'text', showIf:{k:'overview.product_type', eq:'other'} },\n    { key:'overview.users', label:'Primary users', type:'text', hint:'e.g. installers, facility managers' },\n    { key:'overview.kind', label:'Type of request', type:'select', options:O(['new','New product'],['variant','Variant of an existing product'],['firmware_only','New firmware / profile on existing hardware'],['tbd','Not sure yet']) },\n    { key:'overview.base_family', label:'Existing product it builds on', type:'select', options:'@families', showIf:{k:'overview.kind', in:['variant','firmware_only']} },\n    { key:'overview.regions', label:'Target regions', type:'multi', wide:true, options:O(['na','North America'],['eu','Europe'],['uk','UK'],['in','India'],['mea','Middle East & Africa'],['apac','Asia Pacific'],['latam','Latin America']) },\n    { key:'overview.volume', label:'Expected annual volume', type:'number', unit:'units' },\n  ]},\n\n  { id:'why', core:true, title:'Why', prose:true, desc:'The reason for this product.', fields:[\n    { key:'why.text', label:'Why', type:'textarea', wide:true, rows:7,\n      hint:'Customer problem and who has it; what exists today and why it does not fit (cost, power, wiring, features); target markets and applications; business opportunity.' },\n  ]},\n\n  { id:'what', core:true, title:'What', prose:true, desc:'What the product will do.', fields:[\n    { key:'what.text', label:'What', type:'textarea', wide:true, rows:7,\n      hint:'What the product is and controls; key capabilities and I/O in a sentence or two; supported equipment / configurations; typical applications.' },\n  ]},\n\n  { id:'io', when:'the product itself switches or measures field wiring (relays, analog, universal or digital points)', title:'Hardware I/O', desc:'Field wiring points per device. Zeros are left out of the document.', fields:[\n    { key:'io.relays', label:'Relay outputs', type:'number', unit:'qty' },\n    { key:'io.relay_rating', label:'Relay rating', type:'text', hint:'e.g. 2 A @ 24 VAC', showIf:{k:'io.relays', gt:0} },\n    { key:'io.analog_outputs', label:'Analog outputs', type:'number', unit:'qty' },\n    { key:'io.ao_types', label:'Analog output signal types', type:'multi', options:O(['0-10v','0–10 V'],['2-10v','2–10 V'],['4-20ma','4–20 mA'],['pwm','PWM']), showIf:{k:'io.analog_outputs', gt:0} },\n    { key:'io.analog_inputs', label:'Analog inputs', type:'number', unit:'qty' },\n    { key:'io.ai_types', label:'Analog input signal types', type:'multi', options:O(['0-10v','0–10 V'],['4-20ma','4–20 mA'],['thermistor','Thermistor'],['rtd','RTD']), showIf:{k:'io.analog_inputs', gt:0} },\n    { key:'io.universal_inputs', label:'Universal inputs', type:'number', unit:'qty' },\n    { key:'io.ui_types', label:'Universal input combinations supported', type:'multi', options:O(['thermistor_10k','10K thermistor'],['0-10v','0–10 V'],['4-20ma','4–20 mA'],['dry_contact','Dry contact'],['pulse','Pulse / counter'],['resistance','Resistance']), showIf:{k:'io.universal_inputs', gt:0} },\n    { key:'io.digital_inputs', label:'Digital / binary inputs', type:'number', unit:'qty' },\n    { key:'io.other', label:'Other I/O or notes', type:'textarea', wide:true },\n  ]},\n\n  { id:'sensing', when:'the product has built-in sensors or must support remote ones', title:'On-board sensing', desc:'Sensors built into the device.', fields:[\n    { key:'sensing.onboard', label:'On-board sensors', type:'multi', wide:true, options:O(['temp','Temperature'],['humidity','Humidity'],['co2','CO₂'],['voc','VOC'],['pm','PM2.5'],['pir','PIR / occupancy'],['light','Ambient light'],['sound','Sound'],['pressure','Pressure']) },\n    { key:'sensing.external', label:'External / remote sensors to support', type:'textarea', wide:true },\n  ]},\n\n  { id:'comms', when:'the product has any wired or wireless interface', title:'Connectivity', desc:'Pick interfaces first; protocol questions open under each one.', fields:[\n    { key:'comms.interfaces', label:'Communication interfaces', type:'multi', wide:true, options:O(['rs485','RS-485'],['ethernet','Ethernet'],['rf','RF'],['ble','Bluetooth LE'],['nfc','NFC'],['wifi','Wi-Fi'],['usb','USB'],['other','Other']) },\n\n    { key:'comms.rs485.ports', label:'RS-485 · number of ports', type:'number', sub:true, showIf:{k:'comms.interfaces', has:'rs485'} },\n    { key:'comms.rs485.protocols', label:'RS-485 · protocols', type:'multi', sub:true, options:O(['modbus_rtu','Modbus RTU'],['bacnet_mstp','BACnet MS/TP'],['other','Other']), showIf:{k:'comms.interfaces', has:'rs485'} },\n    { key:'comms.rs485.modbus_role', label:'Modbus RTU · role', type:'select', sub:true, options:O(['client','Client (master)'],['server','Server (slave)'],['both','Both']), showIf:[{k:'comms.interfaces', has:'rs485'},{k:'comms.rs485.protocols', has:'modbus_rtu'}] },\n    { key:'comms.rs485.other', label:'RS-485 · other protocol', type:'text', sub:true, showIf:[{k:'comms.interfaces', has:'rs485'},{k:'comms.rs485.protocols', has:'other'}] },\n\n    { key:'comms.ethernet.protocols', label:'Ethernet · protocols', type:'multi', sub:true, options:O(['modbus_tcp','Modbus TCP/IP'],['bacnet_ip','BACnet/IP'],['bacnet_sc','BACnet/SC (secure)'],['other','Other']), showIf:{k:'comms.interfaces', has:'ethernet'} },\n    { key:'comms.ethernet.ports', label:'Ethernet · number of ports', type:'number', sub:true, showIf:{k:'comms.interfaces', has:'ethernet'} },\n    { key:'comms.ethernet.other', label:'Ethernet · other protocol', type:'text', sub:true, showIf:[{k:'comms.interfaces', has:'ethernet'},{k:'comms.ethernet.protocols', has:'other'}] },\n\n    { key:'comms.rf.links', label:'RF · connects to', type:'multi', sub:true, options:O(['ccu','CCU'],['peer','Other field devices'],['sensors','Wireless sensors'],['tbd','TBD']), showIf:{k:'comms.interfaces', has:'rf'} },\n    { key:'comms.rf.notes', label:'RF · band / stack notes', type:'text', sub:true, showIf:{k:'comms.interfaces', has:'rf'} },\n\n    { key:'comms.ble.uses', label:'BLE · used for', type:'multi', sub:true, options:O(['commissioning','Commissioning / setup app'],['config','Configuration'],['ota','Firmware update (OTA)'],['sensor','Sensor link'],['external','Interface to external systems']), showIf:{k:'comms.interfaces', has:'ble'} },\n    { key:'comms.ble.encryption', label:'BLE · encrypted link to the outside world?', type:'ynt', sub:true, showIf:{k:'comms.interfaces', has:'ble'} },\n    { key:'comms.ble.version', label:'BLE · minimum version', type:'text', sub:true, hint:'e.g. 5.0 or later', showIf:{k:'comms.interfaces', has:'ble'} },\n\n    { key:'comms.nfc.uses', label:'NFC · used for', type:'multi', sub:true, options:O(['commissioning','Commissioning / setup'],['config','Configuration'],['identify','Tap to identify']), showIf:{k:'comms.interfaces', has:'nfc'} },\n\n    { key:'comms.wifi.protocols', label:'Wi-Fi · protocols', type:'multi', sub:true, options:O(['modbus_tcp','Modbus TCP/IP'],['bacnet_ip','BACnet/IP'],['bacnet_sc','BACnet/SC (secure)'],['mqtt','MQTT'],['other','Other']), showIf:{k:'comms.interfaces', has:'wifi'} },\n    { key:'comms.wifi.version', label:'Wi-Fi · minimum standard', type:'text', sub:true, hint:'e.g. Wi-Fi 5 or later', showIf:{k:'comms.interfaces', has:'wifi'} },\n\n    { key:'comms.usb.uses', label:'USB · used for', type:'multi', sub:true, options:O(['service','Service / debug'],['ota','Firmware update'],['power','Power'],['peripherals','Peripherals / accessories']), showIf:{k:'comms.interfaces', has:'usb'} },\n    { key:'comms.usb.ports', label:'USB · number of ports', type:'number', sub:true, showIf:{k:'comms.interfaces', has:'usb'} },\n    { key:'comms.other', label:'Other interface', type:'text', sub:true, showIf:{k:'comms.interfaces', has:'other'} },\n    { key:'comms.external', label:'Interfaces provided by another board or dock', type:'text', wide:true, hint:'Pick only interfaces on this product above. Name here any that a separate board or dock provides.' },\n  ]},\n\n  { id:'compute', when:'processor, performance, memory or storage targets matter', title:'Compute & memory', desc:'', fields:[\n    { key:'plat.performance', label:'Performance target', type:'text', hint:'e.g. on par with an existing product' },\n    { key:'plat.ram', label:'Minimum RAM', type:'number', unit:'GB' },\n    { key:'plat.storage', label:'Minimum storage', type:'number', unit:'GB' },\n  ]},\n\n  { id:'platform', when:'the operating system, its version or third-party apps matter', title:'Software platform', desc:'', fields:[\n    { key:'plat.os', label:'Operating system', type:'select', options:O(['firmware','Embedded firmware'],['android','Android'],['linux','Linux'],['other','Other'],['tbd','TBD']) },\n    { key:'plat.os_version', label:'OS version and updates', type:'text', hint:'e.g. Android 12 or later, upgradeable', showIf:{k:'plat.os', in:['android','linux','other','tbd']} },\n    { key:'plat.sdk', label:'Third-party apps / SDK support?', type:'ynt', showIf:{k:'plat.os', in:['android','linux','other','tbd']} },\n    { key:'plat.sdk_notes', label:'What should the SDK allow?', type:'textarea', wide:true, showIf:[{k:'plat.os', in:['android','linux','other','tbd']},{k:'plat.sdk', eq:'yes'}] },\n  ]},\n\n  { id:'display', when:'someone sees, touches, hears or operates the product: screen, LEDs, buttons, touch, camera, speaker', title:'User interface', desc:'How people use the device.', fields:[\n    { group:'Display', key:'ui.display', label:'Display type', type:'select', options:O(['none','None'],['led','LED indicators only'],['segment','Segment LCD'],['tft','TFT LCD'],['oled','OLED'],['epaper','E-paper'],['tbd','TBD']) },\n    { group:'Display', key:'ui.size', label:'Preferred display size', type:'number', unit:'inches', showIf:{k:'ui.display', in:['segment','tft','oled','epaper']} },\n    { group:'Display', key:'ui.orientation', label:'Orientation', type:'select', options:O(['portrait','Portrait'],['landscape','Landscape'],['square','Square / round'],['tbd','TBD']), showIf:{k:'ui.display', in:['segment','tft','oled','epaper']} },\n    { group:'Display', key:'ui.resolution', label:'Display resolution', type:'text', hint:'e.g. 800p, 1280 × 800', showIf:{k:'ui.display', in:['tft','oled']} },\n    { group:'Display', key:'ui.notes', label:'Screen / UX notes', type:'textarea', wide:true, hint:'Key screens, branding, languages, units.' },\n    { group:'Touch & controls', key:'ui.input', label:'User input', type:'multi', options:O(['touchscreen','Touchscreen'],['cap_buttons','Capacitive buttons'],['buttons','Physical buttons'],['knob','Rotary knob'],['none','None']) },\n    { group:'Touch & controls', key:'ui.touch', label:'Touch', type:'text', hint:'e.g. capacitive, multi-touch, usable with gloves', showIf:{k:'ui.input', has:'touchscreen'} },\n    { group:'Camera & audio', key:'ui.camera', label:'Camera', type:'text', hint:'Minimum needed, or \"none\"' },\n    { group:'Camera & audio', key:'ui.audio', label:'Speaker / microphone', type:'text', hint:'e.g. stereo speaker, no microphone' },\n  ]},\n\n  { id:'power', when:'there is hardware: line voltage, 24 V, 12 V, PoE, USB, battery or any other source', title:'Power', desc:'Every way the product is powered. Battery questions open when Battery is picked.', fields:[\n    { key:'io.power', label:'Power source', type:'multi', wide:true, options:O(['24vac','24 VAC'],['24vdc','24 VDC'],['12vdc','12 VDC'],['line','Line voltage'],['poe','PoE'],['usb','USB / USB-C'],['battery','Battery'],['other','Other']) },\n    { key:'io.power_other', label:'Describe the power source', type:'text', showIf:{k:'io.power', has:'other'} },\n    { key:'io.power_details', label:'Power requirements', type:'text', wide:true, hint:'Voltage range, consumption limit, backup behaviour' },\n    { key:'plat.battery_capacity', label:'Minimum battery capacity', type:'number', unit:'mAh', showIf:{k:'io.power', has:'battery'} },\n    { key:'plat.battery_runtime', label:'Battery runtime target', type:'number', unit:'hours', showIf:{k:'io.power', has:'battery'} },\n  ]},\n\n  { id:'environment', when:'temperature, humidity or ingress protection limits apply', title:'Environment', desc:'', fields:[\n    { key:'plat.temp_operating', label:'Operating temperature', type:'text', hint:'e.g. 0 to 60 °C' },\n    { key:'plat.temp_storage', label:'Storage temperature', type:'text', hint:'e.g. -20 to 70 °C' },\n    { key:'plat.humidity', label:'Humidity', type:'text', hint:'e.g. up to 95% RH, non-condensing' },\n    { key:'mech.ip', label:'Ingress protection', type:'text', hint:'e.g. IP20, IP54' },\n  ]},\n\n  { id:'mech', when:'there is hardware with an enclosure, plastics, mounting or size to define', title:'Form factor & mechanical', desc:'Reuse existing plastics where possible.', fields:[\n    { key:'mech.reuse', label:'Reuse an existing product family\\'s plastics?', type:'ynt' },\n    { key:'mech.family', label:'Product family to reuse', type:'select', options:'@families', showIf:{k:'mech.reuse', eq:'yes'} },\n    { key:'mech.enclosure', label:'Describe enclosure requirements', type:'textarea', wide:true, hint:'Size, shape, look — anything known so far.', showIf:{k:'mech.reuse', in:['no','tbd']} },\n    { key:'mech.mounting', label:'Mounting', type:'multi', wide:true, options:O(['wall_box','Wall (back box)'],['wall_surface','Wall (surface)'],['din','DIN rail'],['duct','Duct'],['ceiling','Ceiling'],['panel','Panel / enclosure'],['other','Other']) },\n    { key:'mech.mounting_other', label:'Describe the mounting', type:'text', wide:true, hint:'e.g. on the wall, using an existing dock', showIf:{k:'mech.mounting', has:'other'} },\n    { key:'mech.dimensions', label:'Max dimensions', type:'text', hint:'W × H × D mm' },\n    { key:'mech.cad', label:'Mechanical / CAD file link', type:'text', wide:true, hint:'Link to the mechanical model, used later for the visual mock-up.' },\n  ]},\n\n  { id:'cert', when:'approvals or compliance are known or need assessing', title:'Certification & compliance', desc:'', fields:[\n    { key:'cert.list', label:'Certifications required', type:'multi', wide:true, options:O(['ul','UL'],['fcc','FCC'],['ic','ISED (Canada)'],['ce','CE'],['red','EU RED'],['ukca','UKCA'],['btl','BTL (BACnet)'],['rohs','RoHS'],['reach','REACH'],['bis','BIS (India)'],['tbd','TBD']) },\n    { key:'cert.assess', label:'To be assessed (not confirmed yet)', type:'text', wide:true, hint:'Certifications that engineering or compliance still has to confirm.' },\n    { key:'cert.other', label:'Other certifications / standards', type:'text', wide:true },\n  ]},\n\n  { id:'firmware', when:'the product runs HVAC control profiles or has operating modes to define', title:'Operation & control profiles', desc:'Hardware and firmware are captured together in this one sheet.', fields:[\n    { key:'fw.operation', label:'Operating mode', type:'multi', wide:true, options:O(['standalone','Standalone application'],['ccu','Connected to CCU'],['failsafe','Failsafe-only standalone (when CCU is lost)'],['bms','Integrated with BMS']) },\n    { key:'fw.profiles', label:'Profiles to support', type:'multi', wide:true, options:O(['2pipe','2-pipe FCU'],['4pipe','4-pipe FCU'],['cpu','Conventional package unit'],['hpu','Heat pump unit'],['uv2','Unit ventilator 2-pipe (economizer)'],['uv4','Unit ventilator 4-pipe (economizer)'],['vav','VAV'],['monitor','Monitoring only'],['other','Other'],['none','Not applicable']) },\n    { key:'fw.profiles_other', label:'Other profiles', type:'text', wide:true, showIf:{k:'fw.profiles', has:'other'} },\n    { key:'fw.profile_std', label:'Standard profiles, or exceptions needed?', type:'select', options:O(['standard','Standard as-is'],['exceptions','Exceptions needed'],['tbd','TBD']), showIf:{k:'fw.profiles', lacks:'none'} },\n    { key:'fw.profile_exceptions', label:'Describe the exceptions', type:'textarea', wide:true, showIf:[{k:'fw.profiles', lacks:'none'},{k:'fw.profile_std', eq:'exceptions'}] },\n  ]},\n\n  { id:'features', when:'product capabilities such as scheduling or low-code matter', title:'Features', desc:'Yes/no for each capability. Add more rows below as features are agreed.', fields:[\n    { key:'feat.scheduling', label:'Scheduling', type:'multi', wide:true, options:O(['none','Not needed'],['standalone','Standalone (on device)'],['ccu','Via CCU'],['bacnet','Via BACnet']) },\n    { key:'feat.lowcode', label:'Low-code (Site Sequencer) support', type:'ynt' },\n    { key:'feat.lowcode_notes', label:'Low-code notes', type:'text', showIf:{k:'feat.lowcode', eq:'yes'} },\n    { key:'feat.custom', label:'Additional features', type:'features', wide:true, hint:'Name each capability and whether it is required.' },\n  ]},\n\n  { id:'updates', when:'software or firmware in the field needs updating, or there are security requirements', title:'Software updates & security', desc:'', fields:[\n    { key:'feat.ota', label:'Firmware update (OTA)', type:'multi', wide:true, options:O(['none','Not needed'],['rf','Via RF'],['ble','Via Bluetooth'],['ip','Via Ethernet / IP'],['usb','Via USB / local']) },\n    { key:'upd.rollout', label:'Rollout and recovery', type:'text', wide:true, hint:'e.g. staged rollout, roll back if an update fails' },\n    { key:'upd.support', label:'Update support period', type:'text', hint:'e.g. 5 years of security updates' },\n    { key:'upd.security', label:'Security requirements', type:'textarea', wide:true, hint:'e.g. signed updates, secure boot, encrypted storage' },\n  ]},\n\n  { id:'variants', when:'there are optional versions, docks or add-ons', title:'Variants & accessories', desc:'', fields:[\n    { key:'var.options', label:'Variants', type:'textarea', wide:true, hint:'Optional versions, one per line, e.g. with cellular' },\n    { key:'var.accessories', label:'Accessories', type:'textarea', wide:true, hint:'Docks, mounts and add-ons, one per line' },\n  ]},\n\n  { id:'cost', when:'cost targets are known', title:'Cost', desc:'', fields:[\n    { key:'overview.target_cost', label:'Target BOM cost', type:'number', unit:'USD' },\n    { key:'overview.landed_cost', label:'Target landed cost', type:'number', unit:'USD' },\n  ]},\n\n  { id:'mockup', when:'the user wants a visual mock-up', title:'Visual mock-up', phase:'Preview later phase', desc:'Captured now; a rendered virtual product from this spec plus the mechanical file comes in a later phase.', fields:[\n    { key:'mock.wanted', label:'Generate a visual mock-up from this spec?', type:'ynt' },\n    { key:'mock.refs', label:'Reference images / links', type:'textarea', wide:true },\n  ]},\n\n  { id:'boq', when:'the user wants a cost estimate from the BOQ', title:'BOQ & cost estimate', phase:'Costing later phase', desc:'Once the BOQ list is loaded, the tool will estimate cost and list the parts each requirement pulls in.', fields:[\n    { key:'boq.wanted', label:'Estimate cost from the BOQ?', type:'ynt' },\n    { key:'boq.detail', label:'Level of detail', type:'select', options:O(['summary','Summary (approx. cost + key parts)'],['detailed','Detailed breakdown']), showIf:{k:'boq.wanted', eq:'yes'} },\n    { key:'boq.notes', label:'Costing notes', type:'textarea', wide:true, hint:'Known parts, preferred suppliers, cost constraints.' },\n  ]},\n\n  { id:'mapping', when:'existing products were compared or considered', title:'Existing product match', phase:'Matching phase 2', desc:'Phase 2 will compare this spec with existing products and say whether one already fits (with extra profile engineering) or a new product is needed.', fields:[\n    { key:'map.similar', label:'Products you think are close', type:'multi', wide:true, options:'@families' },\n    { key:'map.notes', label:'Why existing products don\\'t fit', type:'textarea', wide:true },\n  ]},\n\n  { id:'notes', when:'there is background that fits no section', title:'Notes', desc:'', fields:[\n    { key:'notes.open', label:'Open questions (old field, left out of the document)', type:'textarea', wide:true, legacy:true },\n    { key:'notes.proposed', label:'Proposed design and estimates (old field, left out of the document)', type:'textarea', wide:true, legacy:true },\n    { key:'extra.fields', label:'Added fields', type:'extras', hidden:true },\n    { key:'form.sections', label:'Section layout', type:'layout', hidden:true },\n    { key:'notes.other', label:'Other notes', type:'textarea', wide:true },\n  ]},\n];\n\n/* ---- Profile sections: one per profile in PROFILES (profiles.js), shown when that profile is selected ---- */\nconst FEATURE_CHOICES = [{v:'std', l:'Standard'}, {v:'chg', l:'Changed'}, {v:'no', l:'Not needed'}];\n(function addProfileSections(){\n  const at = SECTIONS.findIndex(s => s.id === 'firmware') + 1;\n  const extra = Object.entries(PROFILES).map(([pid, p]) => {\n    const when = {k:'fw.profiles', has:pid};\n    const fields = [];\n    for (const f of profileFeatures(pid)){\n      fields.push({ key:`prof.${pid}.${f.id}`, label:f.name, type:'feature', options:FEATURE_CHOICES, wide:true,\n        group:f.group, profile:pid, feature:f.id, showIf:when });\n      fields.push({ key:`prof.${pid}.${f.id}.notes`, label:`${f.name}: what changes?`, type:'textarea', wide:true, sub:true,\n        showIf:[when, {k:`prof.${pid}.${f.id}`, eq:'chg'}] });\n    }\n    fields.push({ key:`prof.${pid}.other`, label:`Other ${p.name} changes or additions`, type:'textarea', wide:true, showIf:when });\n    return { id:`profile_${pid}`, title:`Profile: ${p.name}`, profile:pid,\n      desc:`Shown because ${p.name} is selected. Each feature defaults to Standard; mark only what changes or isn't needed.`, fields };\n  });\n  SECTIONS.splice(at, 0, ...extra);\n})();\n\n/* ---- Adaptive sections -------------------------------------------------------\n   Overview, Why and What are always there. Every other section above is a library\n   section: it appears only once it holds an answer. Anything the library doesn't\n   cover is stored in two generic answers, so no code change is needed:\n     extra.fields  : [{ section, label, value, need }]  section = library id, or the title of a new section\n                     need = required | preferred | engineering | proposed | estimate\n     form.sections : [{ section, title?, hidden? }]     order, renames and hiding, all optional */\nconst EXTRA_NEEDS = { required:'Required', preferred:'Nice to have', proposed:'Proposed (not a requirement)', estimate:'Estimate', engineering:'Ask engineering' };\nconst NO_EXTRAS = ['why', 'what', 'notes'];\n/* \"Other\" answers and the field that describes them: exported as one value */\nconst OTHER_DETAIL = { 'overview.product_type':'overview.product_type_other', 'mech.mounting':'mech.mounting_other', 'comms.interfaces':'comms.other',\n  'io.power':'io.power_other', 'comms.rs485.protocols':'comms.rs485.other', 'comms.ethernet.protocols':'comms.ethernet.other', 'fw.profiles':'fw.profiles_other' };\n\nfunction resolveSection(name){\n  const n = String(name || '').trim(), l = n.toLowerCase();\n  return SECTIONS.find(s => !s.profile && (s.id === l || s.title.toLowerCase() === l))?.id || n;\n}\n/* Sections in use, in display order: [{ key, title, def|null, hidden }] */\nfunction specSections(d){\n  const extras = d['extra.fields'] || [], layout = d['form.sections'] || [];\n  const list = SECTIONS.filter(s => s.core || (s.profile ? (d['fw.profiles'] || []).includes(s.profile)\n    : s.fields.some(f => !f.hidden && f.key in d) || extras.some(x => x.section === s.id))).map(s => ({ key:s.id, title:s.title, def:s }));\n  const known = new Set(SECTIONS.map(s => s.id)), custom = [];\n  for (const x of extras) if (!known.has(x.section) && !custom.some(c => c.key.toLowerCase() === x.section.toLowerCase())) custom.push({ key:x.section, title:x.section, def:null });\n  const late = ['mockup', 'boq', 'mapping', 'notes'];\n  const at = list.findIndex(s => late.includes(s.key));\n  list.splice(at < 0 ? list.length : at, 0, ...custom);\n  const pos = k => layout.findIndex(e => e.section.toLowerCase() === k.toLowerCase());\n  for (const s of list){ const e = layout[pos(s.key)]; if (e){ if (e.title) s.title = e.title; s.hidden = !!e.hidden && !s.def?.core; } }\n  const rank = s => s.def?.core ? 0 : pos(s.key) >= 0 ? 1 : s.key === 'notes' ? 3 : 2;\n  return list.map((s, i) => [s, i]).sort(([a, i], [b, j]) => rank(a) - rank(b) || (rank(a) === 1 ? pos(a.key) - pos(b.key) : i - j)).map(([s]) => s);\n}\n\n\n/* ===================================================================== */\nconst $ = s => document.querySelector(s);\nconst esc = s => String(s ?? '').replace(/[&<>\"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',\"'\":'&#39;'}[c]));\nconst BOOT = {\"signIn\":false}; // filled in by the Worker\nlet ME = null;\nlet FAMILIES = [];\nlet state = { id:null, data:{}, status:'draft', dirty:false, specs:[], open:new Set() };\n\nfunction toast(msg){ const t=$('#toast'); t.textContent=msg; t.classList.add('show'); clearTimeout(t._h); t._h=setTimeout(()=>t.classList.remove('show'),Math.max(2200, msg.length*55)); }\n\nasync function api(path, opts={}){\n  const r = await fetch(path, { ...opts, headers:{'content-type':'application/json', ...(opts.headers||{})}, credentials:'same-origin' });\n  if (r.status === 401 && !['/api/login'].includes(path)){ startAuth(BOOT.signIn ? 'signin' : 'old'); throw new Error('unauthorized'); }\n  const body = r.headers.get('content-type')?.includes('json') ? await r.json() : await r.text();\n  if (!r.ok) throw new Error(body?.error || r.statusText);\n  return body;\n}\n\nfunction show(view){\n  for (const v of ['Login','List','Edit','Team']) $('#view'+v).classList.toggle('hidden', v.toLowerCase()!==view);\n  $('#btnLogout').classList.toggle('hidden', view==='login');\n  $('#btnTeam').classList.toggle('hidden', !ME?.admin);\n  $('#whoami').textContent = ME ? ME.name : '';\n  $('#btnShare').classList.toggle('hidden', !ME || !state.id);\n  if (view!=='edit') $('#sharePanel').classList.add('hidden');\n}\n\n/* ---------- options & visibility ---------- */\nfunction optionsFor(f){\n  if (f.options === '@families') return [...FAMILIES.map(x=>({v:x.id,l:x.name})), {v:'tbd',l:'TBD'}];\n  return f.options || [];\n}\nfunction cond(c, d){\n  const v = d[c.k];\n  if ('eq' in c) return v === c.eq;\n  if ('in' in c) return c.in.includes(v);\n  if ('has' in c) return Array.isArray(v) && v.includes(c.has);\n  if ('lacks' in c) return !(Array.isArray(v) && v.includes(c.lacks));\n  if ('gt' in c) return Number(v) > c.gt;\n  return true;\n}\nfunction visible(f, d){ if (f.hidden) return false; if (f.legacy) return d[f.key] !== undefined; if (!f.showIf) return true; return [].concat(f.showIf).every(c => cond(c, d)); }\n\n/* ---------- render form ---------- */\nfunction renderForm(){\n  const d = state.data;\n  const secs = specSections(d).filter(s => !s.def?.profile);\n  const last = secs.at(-1)?.key === 'notes' ? secs.pop() : null;\n  for (const s of SECTIONS) if (!s.profile && state.open.has(s.id) && ![...secs, last].some(x => x?.key === s.id)) secs.push({ key:s.id, title:s.title, def:s });\n  // profile sections are always rendered; they show themselves when the profile is selected\n  const fw = secs.findIndex(s => s.key === 'firmware');\n  secs.splice(fw < 0 ? secs.length : fw + 1, 0, ...SECTIONS.filter(s => s.profile).map(s => ({ key:s.id, title:s.title, def:s })));\n  if (last) secs.push(last);\n  const dom = s => s.def ? s.def.id : 'x-' + s.key.replace(/\\W+/g, '_');\n  $('#secnav').innerHTML = secs.map(s => `<a href=\"#sec-${dom(s)}\">${esc(s.title)}<span class=\"n\" data-count=\"${dom(s)}\"></span></a>`).join('');\n  const unused = SECTIONS.filter(s => !s.core && !s.profile && !secs.some(x => x.key === s.id));\n  $('#form').innerHTML = secs.map(s => `\n    <section class=\"card\" id=\"sec-${dom(s)}\">\n      <h2>${esc(s.title)} ${s.def?.phase?`<span class=\"phase\">${esc(s.def.phase)}</span>`:''}${s.hidden?'<span class=\"phase\">Left out of the document</span>':''}<span class=\"sp\"></span>${s.def?.core||s.def?.profile?'':`<button type=\"button\" class=\"btn ghost\" data-delsec=\"${esc(s.key)}\">Remove</button>`}</h2>\n      ${s.def?.desc?`<p class=\"desc\">${esc(s.def.desc)}</p>`:'<div style=\"height:10px\"></div>'}\n      ${s.def?`<div class=\"grid\">${sectionFieldsHTML(s.def, d)}</div>`:''}\n      ${s.def?.profile||NO_EXTRAS.includes(s.key)?'':extrasHTML(s.key, d)}\n    </section>`).join('') + `\n    <div class=\"addsec\"><h2>Add a section</h2>\n      ${unused.length?`<div class=\"row\">${unused.map(s=>`<button type=\"button\" class=\"btn\" data-addsec=\"${s.id}\" title=\"Use when ${esc(s.when)}\">+ ${esc(s.title)}</button>`).join('')}</div>`:''}\n      <div class=\"row\"><input id=\"newSec\" maxlength=\"60\" placeholder=\"Name of a new section\" aria-label=\"Name of a new section\"><button type=\"button\" class=\"btn\" data-newsec=\"1\">Create section</button></div>\n    </div>`;\n  bindForm();\n  refreshVisibility();\n  renderSummary();\n}\n\nfunction extrasHTML(key, d){\n  const rows = (d['extra.fields']||[]).map((x,i)=>[x,i]).filter(([x])=>x.section.toLowerCase()===key.toLowerCase());\n  return `<div class=\"extras\">${rows.map(([x,i])=>`<div class=\"xf\">\n    <input data-xi=\"${i}\" data-xk=\"label\" placeholder=\"Field name\" aria-label=\"Field name\" value=\"${esc(x.label)}\">\n    <input data-xi=\"${i}\" data-xk=\"value\" placeholder=\"Value\" aria-label=\"Value\" value=\"${esc(x.value)}\">\n    <select data-xi=\"${i}\" data-xk=\"need\" aria-label=\"Kind\">${Object.entries(EXTRA_NEEDS).map(([v,l])=>`<option value=\"${v}\"${x.need===v?' selected':''}>${l}</option>`).join('')}</select>\n    <button type=\"button\" class=\"btn ghost\" data-xdel=\"${i}\" title=\"Remove field\">✕</button></div>`).join('')}\n    <button type=\"button\" class=\"btn ghost\" data-xadd=\"${esc(key)}\">+ Add field</button></div>`;\n}\nfunction touch(){ state.dirty = true; $('#savedAt').textContent = 'Unsaved changes'; }\nfunction sectionClick(b){\n  const x = (state.data['extra.fields']||[]).slice(), ds = b.dataset;\n  if (ds.xadd !== undefined){\n    x.push({ section:ds.xadd, label:'', value:'', need:'required' }); state.data['extra.fields'] = x; touch(); renderForm();\n    document.querySelector(`[data-xi=\"${x.length-1}\"]`)?.focus();\n  } else if (ds.xdel !== undefined){\n    const sec = x[ds.xdel].section; x.splice(Number(ds.xdel),1); if (SECTIONS.some(s=>s.id===sec)) state.open.add(sec);\n    setVal('extra.fields', x); renderForm();\n  } else if (ds.addsec){\n    state.open.add(ds.addsec); renderForm(); document.getElementById('sec-'+ds.addsec)?.scrollIntoView();\n  } else if (ds.newsec){\n    const name = $('#newSec').value.trim(); if (!name) return $('#newSec').focus();\n    const key = resolveSection(name);\n    if (SECTIONS.some(s=>s.id===key)) state.open.add(key);\n    else { x.push({ section:key, label:'', value:'', need:'required' }); state.data['extra.fields'] = x; touch(); }\n    renderForm(); $('#sec-'+(SECTIONS.some(s=>s.id===key)?key:'x-'+key.replace(/\\W+/g,'_')))?.scrollIntoView();\n  } else if (ds.delsec !== undefined){\n    const key = ds.delsec, def = SECTIONS.find(s=>s.id===key), left = x.filter(e=>e.section.toLowerCase()!==key.toLowerCase());\n    const n = (x.length-left.length) + (def ? def.fields.filter(f=>!f.hidden && f.key in state.data).length : 0);\n    if (n && !window.confirm(`Remove this section and its ${n} answer${n===1?'':'s'}?`)) return;\n    if (def) for (const f of def.fields) if (!f.hidden) delete state.data[f.key];\n    state.open.delete(key); if (n) setVal('extra.fields', left); renderForm();\n  } else return false;\n  return true;\n}\nfunction sectionFieldsHTML(s, d){\n  let html = '', grp = null;\n  for (const f of s.fields){\n    if (f.group && f.group !== grp){ grp = f.group; html += `<div class=\"grp\" data-grp=\"${esc(s.id)}\">${esc(grp)}</div>`; }\n    html += fieldHTML(f, d);\n  }\n  return html;\n}\nfunction featureDetail(f){\n  const pf = profileFeatures(f.profile).find(x => x.id === f.feature);\n  return `<details><summary>Standard behaviour</summary><ul>${pf.behaviour.map(b=>`<li>${esc(b)}</li>`).join('')}</ul>\n    ${pf.tuners.length?`<table>${pf.tuners.map(([n,v])=>`<tr><td>${esc(n)}</td><td>${esc(v)}</td></tr>`).join('')}</table>`:''}\n    ${pf.confirm.length?`<div class=\"confirm\"><b>To confirm:</b><ul>${pf.confirm.map(c=>`<li>${esc(c)}</li>`).join('')}</ul></div>`:''}</details>`;\n}\nfunction fieldHTML(f, d){\n  if (f.hidden) return '';\n  if (f.type === 'feature'){\n    const v = d[f.key];\n    return `<div class=\"f wide pf\" data-field=\"${f.key}\"><span class=\"lbl\">${esc(f.label)}</span>\n      <div class=\"seg\" data-seg=\"${f.key}\">${f.options.map(o=>`<button type=\"button\" data-v=\"${o.v}\" class=\"${v===o.v?'on':(!v&&o.v==='std'?'dflt':'')}\">${o.l}</button>`).join('')}</div>\n      ${featureDetail(f)}</div>`;\n  }\n  const v = d[f.key];\n  const id = 'f_' + f.key.replace(/\\W/g,'_');\n  const cls = `f${f.wide?' wide':''}${f.sub?' sub':''}`;\n  const unit = f.unit ? ` <span class=\"hint\">(${esc(f.unit)})</span>` : '';\n  const hint = f.hint ? `<span class=\"hint\">${esc(f.hint)}</span>` : '';\n  let input = '';\n  switch (f.type){\n    case 'text': input = `<input type=\"text\" id=\"${id}\" data-k=\"${f.key}\" value=\"${esc(v)}\">`; break;\n    case 'date': input = `<input type=\"date\" id=\"${id}\" data-k=\"${f.key}\" value=\"${esc(v)}\">`; break;\n    case 'number': input = `<input type=\"number\" min=\"0\" step=\"any\" id=\"${id}\" data-k=\"${f.key}\" value=\"${v ?? ''}\">`; break;\n    case 'textarea': input = `<textarea id=\"${id}\" data-k=\"${f.key}\"${f.rows?` rows=\"${f.rows}\" style=\"min-height:${f.rows*22}px\"`:''}>${esc(v)}</textarea>`; break;\n    case 'select': input = `<select id=\"${id}\" data-k=\"${f.key}\"><option value=\"\">—</option>${optionsFor(f).map(o=>`<option value=\"${esc(o.v)}\"${v===o.v?' selected':''}>${esc(o.l)}</option>`).join('')}</select>`; break;\n    case 'multi': {\n      const arr = Array.isArray(v) ? v : [];\n      input = `<div class=\"chips\" data-multi=\"${f.key}\">${optionsFor(f).map(o=>`<label class=\"${arr.includes(o.v)?'on':''}\"><input type=\"checkbox\" value=\"${esc(o.v)}\"${arr.includes(o.v)?' checked':''}>${esc(o.l)}</label>`).join('')}</div>`;\n      break;\n    }\n    case 'yesno': case 'ynt': {\n      const opts = f.type==='ynt' ? [['yes','Yes'],['no','No'],['tbd','TBD']] : [['yes','Yes'],['no','No']];\n      input = `<div class=\"seg\" data-seg=\"${f.key}\">${opts.map(([ov,ol])=>`<button type=\"button\" data-v=\"${ov}\" class=\"${v===ov?'on':''}\">${ol}</button>`).join('')}</div>`;\n      break;\n    }\n    case 'features': input = `<div data-features=\"${f.key}\"></div><button type=\"button\" class=\"btn\" data-addfeat=\"${f.key}\" style=\"width:max-content\">+ Add feature</button>`; break;\n  }\n  return `<div class=\"${cls}\" data-field=\"${f.key}\"><label class=\"lbl\" for=\"${id}\">${esc(f.label)}${unit}</label>${input}${hint}</div>`;\n}\n\nfunction setVal(k, v){\n  if (v === '' || v === null || v === undefined || (Array.isArray(v) && !v.length)) delete state.data[k];\n  else state.data[k] = v;\n  state.dirty = true; $('#savedAt').textContent = 'Unsaved changes';\n  refreshVisibility(); renderSummary();\n}\n\nfunction bindForm(){\n  const form = $('#form');\n  form.oninput = e => {\n    const el = e.target;\n    if (el.dataset.xi !== undefined){\n      const x = state.data['extra.fields'].slice(); x[el.dataset.xi] = { ...x[el.dataset.xi], [el.dataset.xk]:el.value }; setVal('extra.fields', x);\n    } else if (el.dataset.k){\n      const f = FIELD[el.dataset.k];\n      setVal(el.dataset.k, f.type==='number' ? (el.value===''?'':Number(el.value)) : el.value);\n    } else if (el.closest('[data-multi]') && el.type==='checkbox'){\n      const box = el.closest('[data-multi]');\n      el.parentElement.classList.toggle('on', el.checked);\n      setVal(box.dataset.multi, [...box.querySelectorAll('input:checked')].map(i=>i.value));\n    } else if (el.closest('[data-features]')){\n      readFeatures(el.closest('[data-features]').dataset.features);\n    }\n  };\n  form.onchange = form.oninput;\n  form.onclick = e => {\n    const b = e.target.closest('button'); if (!b) return;\n    if (['xadd','xdel','addsec','newsec','delsec'].some(k => k in b.dataset)){ sectionClick(b); return; }\n    const seg = b.closest('[data-seg]');\n    if (seg){\n      const k = seg.dataset.seg, nv = state.data[k]===b.dataset.v ? '' : b.dataset.v;\n      seg.querySelectorAll('button').forEach(x=>{ x.classList.toggle('on', x.dataset.v===nv); x.classList.toggle('dflt', !nv && x.dataset.v==='std' && FIELD[k]?.type==='feature'); });\n      setVal(k, nv);\n    } else if (b.dataset.addfeat){\n      const k = b.dataset.addfeat; const list = (state.data[k]||[]).slice(); list.push({name:'',need:'required',notes:''});\n      state.data[k]=list; drawFeatures(k); state.dirty=true;\n      const rows = document.querySelectorAll(`[data-features=\"${k}\"] .feat`); rows[rows.length-1]?.querySelector('input')?.focus();\n    } else if (b.dataset.delfeat !== undefined){\n      const box = b.closest('[data-features]'); const k = box.dataset.features;\n      const list = (state.data[k]||[]).slice(); list.splice(Number(b.dataset.delfeat),1); setVal(k, list); drawFeatures(k);\n    }\n  };\n  for (const s of SECTIONS) for (const f of s.fields) if (f.type==='features') drawFeatures(f.key);\n}\n\nfunction drawFeatures(k){\n  const box = document.querySelector(`[data-features=\"${k}\"]`); if (!box) return;\n  const list = state.data[k] || [];\n  box.innerHTML = list.map((r,i)=>`<div class=\"feat\">\n    <input placeholder=\"Feature (e.g. Fan modes from BACnet)\" data-fi=\"name\" value=\"${esc(r.name)}\">\n    <select data-fi=\"need\">${[['required','Required'],['nice','Nice to have'],['no','Not needed'],['tbd','TBD']].map(([v,l])=>`<option value=\"${v}\"${r.need===v?' selected':''}>${l}</option>`).join('')}</select>\n    <input placeholder=\"Notes\" data-fi=\"notes\" value=\"${esc(r.notes)}\">\n    <button type=\"button\" class=\"btn ghost\" data-delfeat=\"${i}\" title=\"Remove\">✕</button></div>`).join('');\n}\nfunction readFeatures(k){\n  const rows = [...document.querySelectorAll(`[data-features=\"${k}\"] .feat`)].map(r=>({\n    name:r.querySelector('[data-fi=name]').value, need:r.querySelector('[data-fi=need]').value, notes:r.querySelector('[data-fi=notes]').value }));\n  setVal(k, rows);\n}\n\nfunction refreshVisibility(){\n  for (const s of SECTIONS){\n    let filled = 0, total = 0;\n    for (const f of s.fields){\n      const vis = visible(f, state.data);\n      document.querySelector(`[data-field=\"${f.key}\"]`)?.classList.toggle('hidden', !vis);\n      if (vis){ total++; if (state.data[f.key] !== undefined) filled++; }\n    }\n    const n = document.querySelector(`[data-count=\"${s.id}\"]`); if (n) n.textContent = `${filled}/${total}`;\n    document.getElementById('sec-'+s.id)?.classList.toggle('hidden', total === 0);\n    document.querySelector(`#secnav a[href=\"#sec-${s.id}\"]`)?.classList.toggle('hidden', total === 0);\n    document.querySelectorAll(`[data-grp=\"${s.id}\"]`).forEach(g => g.classList.toggle('hidden', total === 0));\n  }\n  $('#edTitle').textContent = state.data['overview.title'] || 'New requirement';\n}\n\n/* only keep answers for questions that are currently visible */\nfunction prunedData(){\n  const out = {};\n  for (const s of SECTIONS) for (const f of s.fields){\n    if (!f.hidden && !visible(f, state.data)) continue;\n    let v = state.data[f.key];\n    if (f.type==='extras' && Array.isArray(v)) v = v.filter(x => x.label.trim() && x.value.trim());\n    if (f.type==='features' && Array.isArray(v)) v = v.filter(r => r.name && r.name.trim());\n    if (v === undefined || v === '' || (Array.isArray(v) && !v.length)) continue;\n    out[f.key] = v;\n  }\n  return out;\n}\n\n/* ---------- summary + device sketch ---------- */\nfunction label(k, v){\n  const f = FIELD[k]; if (!f) return v;\n  const opts = optionsFor(f);\n  const one = x => opts.find(o=>o.v===x)?.l ?? (x==='yes'?'Yes':x==='no'?'No':x==='tbd'?'TBD':x);\n  if (f.type==='feature') return one(v);\n  return Array.isArray(v) ? v.map(one).join(', ') : one(v);\n}\nfunction deviceSVG(d){\n  const disp = d['ui.display'], size = Number(d['ui.size'])||0, orient = d['ui.orientation'];\n  let w = 120, h = 120;\n  if (orient==='portrait'){ w=96; h=140; } else if (orient==='landscape'){ w=150; h=100; }\n  const hasScreen = ['segment','tft','oled','epaper'].includes(disp);\n  const sw = w*0.72, sh = hasScreen ? Math.min(h*0.55, sw*(orient==='portrait'?1.3:orient==='landscape'?0.6:0.8)) : 0;\n  const leds = disp==='led';\n  const screenFill = disp==='tft'?'#1d3557':disp==='oled'?'#0b0b0b':disp==='epaper'?'#e9e7df':'#c9d6c3';\n  const pir = (d['sensing.onboard']||[]).includes('pir');\n  return `<svg width=\"${w+20}\" height=\"${h+20}\" viewBox=\"-10 -10 ${w+20} ${h+20}\" aria-label=\"Rough device sketch\">\n    <rect x=\"0\" y=\"0\" width=\"${w}\" height=\"${h}\" rx=\"14\" fill=\"#fbfcfd\" stroke=\"#c4ccd6\" stroke-width=\"2\"/>\n    ${hasScreen?`<rect x=\"${(w-sw)/2}\" y=\"${h*0.14}\" width=\"${sw}\" height=\"${sh}\" rx=\"5\" fill=\"${screenFill}\"/>\n      <text x=\"${w/2}\" y=\"${h*0.14+sh/2+5}\" text-anchor=\"middle\" font-size=\"13\" fill=\"${disp==='epaper'||disp==='segment'?'#33402f':'#e8f0fb'}\" font-family=\"system-ui\">${disp==='segment'?'72°':'72°F'}</text>`:''}\n    ${leds?`<circle cx=\"${w/2-12}\" cy=\"${h*0.3}\" r=\"4\" fill=\"#2bb673\"/><circle cx=\"${w/2}\" cy=\"${h*0.3}\" r=\"4\" fill=\"#f5a524\"/><circle cx=\"${w/2+12}\" cy=\"${h*0.3}\" r=\"4\" fill=\"#c4ccd6\"/>`:''}\n    ${pir?`<circle cx=\"${w/2}\" cy=\"${h-18}\" r=\"7\" fill=\"#eef1f5\" stroke=\"#c4ccd6\"/>`:''}\n    ${size?`<text x=\"${w/2}\" y=\"${h+8}\" text-anchor=\"middle\" font-size=\"10\" fill=\"#5d6b7e\" font-family=\"system-ui\">${size}\" ${esc(orient||'')}</text>`:''}\n  </svg>`;\n}\nfunction renderSummary(){\n  const d = prunedData();\n  const n = k => Number(d[k])||0;\n  const io = [['Relays','io.relays'],['AO','io.analog_outputs'],['AI','io.analog_inputs'],['UI','io.universal_inputs'],['DI','io.digital_inputs']]\n    .filter(([,k])=>n(k)).map(([l,k])=>`${n(k)} ${l}`).join(' · ') || '—';\n  const protos = ['comms.rs485.protocols','comms.ethernet.protocols','comms.wifi.protocols'].flatMap(k => (d[k]||[]).map(v => label(k,[v]))).filter(x=>x!=='Other');\n  const rows = [\n    ['Type', d['overview.product_type'] ? label('overview.product_type', d['overview.product_type']) : '—'],\n    ['I/O', io],\n    ['Interfaces', d['comms.interfaces'] ? label('comms.interfaces', d['comms.interfaces']) : '—'],\n    ['Protocols', [...new Set(protos)].join(', ') || '—'],\n    ['Display', d['ui.display'] ? label('ui.display', d['ui.display']) + (d['ui.size']?`, ${d['ui.size']}\"`:'') : '—'],\n    ['Plastics', d['mech.reuse']==='yes' ? (d['mech.family']?label('mech.family',d['mech.family']):'Reuse (family?)') : d['mech.reuse'] ? label('mech.reuse', d['mech.reuse']) : '—'],\n    ['Profiles', d['fw.profiles'] ? label('fw.profiles', d['fw.profiles']) : '—'],\n    ...Object.entries(PROFILES).filter(([pid]) => (d['fw.profiles']||[]).includes(pid)).map(([pid,p]) => {\n      const vals = Object.entries(d).filter(([k]) => k.startsWith(`prof.${pid}.`) && !k.endsWith('.notes') && k !== `prof.${pid}.other`).map(([,v])=>v);\n      const c = vals.filter(v=>v==='chg').length, no = vals.filter(v=>v==='no').length;\n      return [p.name, c||no ? `${c} changed, ${no} not needed` : 'Standard'];\n    }),\n    ['Low-code', d['feat.lowcode'] ? label('feat.lowcode', d['feat.lowcode']) : '—'],\n    ['Certs', d['cert.list'] ? label('cert.list', d['cert.list']) : '—'],\n  ];\n  $('#summary').innerHTML = `<h3>Spec at a glance</h3>\n    <div class=\"device\">${deviceSVG(d)}</div>\n    <dl class=\"kv\">${rows.filter(([,v])=>v!=='—').map(([k,v])=>`<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>\n    <h3>Later phases</h3>\n    <div class=\"hint\" style=\"color:var(--muted);font-size:12px\">Product match, BOQ cost and full visual mock-up will appear here.</div>`;\n}\n\n/* ---------- export ---------- */\n/* Export document model -> Markdown and HTML (HTML pastes into OneNote with formatting). */\nconst TBD_RE = /^\\s*(tbd|to be (decided|determined|confirmed))\\b[\\s:.,;–—-]*/i;\nconst splitLines = t => String(t).split(/\\n|\\s+•\\s+/).map(x => x.replace(/^\\s*[•*-]\\s+/, '').trim()).filter(Boolean);\nfunction answerText(f, d){\n  const v = d[f.key], other = OTHER_DETAIL[f.key] && d[OTHER_DETAIL[f.key]];\n  if (f.type==='number') return f.unit==='USD' ? `USD ${Number(v).toLocaleString('en-US')}` : `${Number(v).toLocaleString('en-US')}${f.unit && f.unit!=='qty' ? ' '+f.unit : ''}`;\n  if (['text','textarea','date'].includes(f.type)) return splitLines(v).join('\\n');\n  return (Array.isArray(v) ? v : [v]).map(x => x==='other' && other ? other : label(f.key, x)).join(', ');\n}\n/* One section -> table rows. Items that need engineering, proposals and estimates are collected for the end of the document,\n   each with the section it belongs to; once answered, the same row moves into that section. */\nfunction sectionRows(s, d, bag){\n  const ask = (topic, text) => bag.engineering.push([s.title, topic, text || 'Please recommend a value or option.']);\n  const rows = [], groups = {}, subs = new Map(), notNeeded = [], details = Object.values(OTHER_DETAIL);\n  for (const f of s.def?.fields || []){\n    if (f.hidden || !(f.key in d) || f.key==='overview.title') continue;\n    const v = d[f.key], name = f.label.replace(/\\?$/, '');\n    if (f.unit==='qty' && v===0) continue;\n    if (details.includes(f.key)) continue;\n    if (f.type==='features'){ v.forEach(r => r.need==='tbd' ? ask(r.name, r.notes)\n      : r.need==='no' ? notNeeded.push(r.name) : rows.push([r.name, [r.notes, r.need==='nice'?'(nice to have)':''].filter(Boolean).join(' ') || 'Required'])); continue; }\n    if (v==='tbd' || (Array.isArray(v) && v.length===1 && v[0]==='tbd')){ ask(name); continue; }\n    if (typeof v==='string' && TBD_RE.test(v)){ ask(name, v.replace(TBD_RE,'').trim().replace(/^./, c => c.toUpperCase())); continue; }\n    if (f.key==='fw.profiles' && v.includes('none')) continue;\n    if (['mock.wanted','boq.wanted'].includes(f.key) && v==='no') continue;\n    if ((f.type==='ynt' && v==='no' && /^(feat|plat)\\./.test(f.key)) || (/^feat\\./.test(f.key) && Array.isArray(v) && v.every(x=>x==='none'))){ notNeeded.push(name); continue; }\n    const [head, sub] = f.label.split(' · ');\n    if (sub){ // \"USB · number of ports\" and friends become one row per interface\n      if (!groups[head]) rows.push(groups[head] = [head, '']);\n      groups[head][1] += `${groups[head][1]?'\\n':''}${sub[0].toUpperCase()+sub.slice(1).replace(/\\?$/,'')}: ${answerText(f, d)}`;\n    } else { const row = [name, answerText(f, d)]; rows.push(row); if (f.group) subs.set(row, f.group); }\n  }\n  for (const x of (d['extra.fields']||[]).filter(x => x.section.toLowerCase()===s.key.toLowerCase())){\n    const val = splitLines(x.value).join('\\n');\n    if (bag[x.need]) bag[x.need].push([s.title, x.label, val]);\n    else rows.push([x.label, val + (x.need==='preferred' ? ' (nice to have)' : '')]);\n  }\n  if (notNeeded.length) rows.push(['Not needed', notNeeded.join(', ')]);\n  rows.subs = subs;\n  return rows;\n}\nfunction buildDoc(){\n  const d = prunedData(), B = [], bag = { engineering:[], proposed:[], estimate:[] };\n  const h = (level, text) => B.push({h:level, text}), p = text => B.push({p:text}), ul = items => items.length && B.push({ul:items}), table = (head, rows) => rows.length && B.push({table:{head, rows}});\n  h(1, d['overview.title'] || 'Untitled requirement');\n  p(`Status: ${($('#status').value||state.status).replace('_',' ')} · Exported ${new Date().toLocaleDateString(undefined,{dateStyle:'medium'})}`);\n  for (const sec of specSections(d)){\n    if (sec.hidden) continue;\n    const s = sec.def ? { ...sec.def, title:sec.title } : { title:sec.title };\n    if (s.profile){\n      const P = PROFILES[s.profile];\n      h(2, s.title); p(P.summary); p(`Typical I/O: ${P.typicalIO}`);\n      for (const ps of P.portSets){\n        h(3, `Default port mapping — ${ps.device}`); table(['Port','Default function'], ps.ports);\n        h(3, `Configurable options — ${ps.device}`); table(['Port type','Options'], ps.options);\n      }\n      let grp = null; const notNeeded = [];\n      for (const f of profileFeatures(s.profile)){\n        const v = d[`prof.${s.profile}.${f.id}`] || 'std';\n        if (v === 'no'){ notNeeded.push(f.name); continue; }\n        if (f.group !== grp){ grp = f.group; h(3, grp); }\n        h(4, `${f.name} — ${v==='chg'?'CHANGED':'Standard'}`);\n        if (v === 'chg') B.push({change: d[`prof.${s.profile}.${f.id}.notes`] || '(change not described yet)'});\n        ul(f.behaviour);\n        table(['Tuner / parameter','Default'], f.tuners);\n        if (f.confirm.length){ B.push({p:'To confirm:', em:true}); ul(f.confirm); }\n      }\n      if (notNeeded.length){ h(3, 'Not needed'); ul(notNeeded); }\n      if (d[`prof.${s.profile}.other`]){ h(3, 'Other changes or additions'); p(d[`prof.${s.profile}.other`]); }\n      continue;\n    }\n    if (s.prose){\n      const txt = s.fields.map(f => d[f.key]).filter(Boolean);\n      if (txt.length){ h(2, s.title); txt.forEach(t => String(t).split(/\\n\\s*\\n/).forEach(para => p(para.trim()))); }\n      continue;\n    }\n    if (sec.key==='notes') continue;\n    const rows = sectionRows(sec, d, bag);\n    if (!rows.length) continue;\n    h(2, s.title);\n    const byGroup = new Map(); // subsections, e.g. Display / Touch & controls / Camera & audio\n    for (const r of rows){ const g = rows.subs.get(r) || ''; byGroup.set(g, [...(byGroup.get(g) || []), r]); }\n    for (const [g, list] of byGroup){ if (rows.subs.size) h(3, g || 'More details'); B.push({kv:list}); }\n  }\n  if (d['notes.other']){ h(2, 'Notes'); ul(splitLines(d['notes.other'])); }\n  if (bag.engineering.length){ h(2, 'Engineering input requested'); p('Product needs the following from engineering to complete this specification. Each answer will be added to the section shown.'); table(['Section','Topic','What we need'], bag.engineering); }\n  if (bag.proposed.length){ h(2, 'Proposed design (for reference, not requirements)'); table(['Section','Item','Proposal'], bag.proposed); }\n  if (bag.estimate.length){ h(2, 'Estimates (for reference, not requirements)'); table(['Section','Item','Estimate'], bag.estimate); }\n  return B;\n}\nfunction toMarkdown(){\n  return buildDoc().map(b => {\n    if (b.h) return `${'#'.repeat(b.h)} ${b.text}`;\n    if (b.change) return `> **Change:** ${b.change}`;\n    if (b.p) return b.em ? `*${b.p}*` : b.p;\n    if (b.ul) return b.ul.map(x => `- ${x}`).join('\\n');\n    if (b.kv) return b.kv.map(([k,v]) => v.includes('\\n') ? [`- **${k}:**`, ...v.split('\\n').map(i=>`  - ${i}`)].join('\\n') : `- **${k}:** ${v}`).join('\\n');\n    if (b.table) return [`| ${b.table.head.join(' | ')} |`, `|${b.table.head.map(()=>'---').join('|')}|`, ...b.table.rows.map(r => `| ${r.map(c=>String(c).replace(/\\|/g,'\\\\|').replace(/\\n/g,'<br>')).join(' | ')} |`)].join('\\n');\n  }).join('\\n\\n') + '\\n';\n}\nfunction toHTML(){\n  const td = 'border:1px solid #c4ccd6;padding:3px 8px;vertical-align:top;';\n  const body = buildDoc().map(b => {\n    if (b.h) return `<h${b.h}>${esc(b.text)}</h${b.h}>`;\n    if (b.change) return `<p style=\"background:#fff4e0;padding:4px 8px\"><b>Change:</b> ${esc(b.change)}</p>`;\n    if (b.p) return b.em ? `<p><i>${esc(b.p)}</i></p>` : `<p>${esc(b.p).replace(/\\n/g,'<br>')}</p>`;\n    if (b.ul) return `<ul>${b.ul.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`;\n    if (b.kv) return `<table style=\"border-collapse:collapse\">${b.kv.map(([k,v])=>`<tr><td style=\"${td}background:#eef1f5;width:210px\"><b>${esc(k)}</b></td><td style=\"${td}width:560px\">${esc(v).replace(/\\n/g,'<br>')}</td></tr>`).join('')}</table>`;\n    if (b.table) return `<table style=\"border-collapse:collapse\"><tr>${b.table.head.map(c=>`<th style=\"${td}background:#eef1f5;text-align:left\">${esc(c)}</th>`).join('')}</tr>${b.table.rows.map(r=>`<tr>${r.map(c=>`<td style=\"${td}\">${esc(c).replace(/\\n/g,'<br>')}</td>`).join('')}</tr>`).join('')}</table>`;\n  }).join('\\n');\n  return `<div style=\"font-family:Calibri,Segoe UI,sans-serif;font-size:11pt\">${body}</div>`;\n}\nconst copiedMsg = () => 'Copied — paste into a OneNote page' + (['notes.open','notes.proposed'].some(k => state.data[k]) ? '. The old open-question and design notes were left out: sort them into sections.' : '');\nasync function copyForOneNote(){\n  const html = toHTML(), text = toMarkdown();\n  try {\n    await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], {type:'text/html'}), 'text/plain': new Blob([text], {type:'text/plain'}) })]);\n    toast(copiedMsg());\n  } catch {\n    const div = document.createElement('div'); div.innerHTML = html; div.style.position='fixed'; div.style.left='-9999px'; document.body.appendChild(div);\n    const r = document.createRange(); r.selectNodeContents(div); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);\n    const ok = document.execCommand('copy'); sel.removeAllRanges(); div.remove();\n    toast(ok ? copiedMsg() : 'Copy failed — use .md instead');\n  }\n}\nfunction download(name, text, type){\n  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text],{type})); a.download = name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href), 1000);\n}\n\n/* ---------- list ---------- */\nasync function loadList(){\n  show('list');\n  state.specs = (await api('/api/specs')).specs;\n  drawList();\n}\nfunction drawList(){\n  const q = $('#search').value.trim().toLowerCase();\n  const rows = state.specs.filter(s => !q || [s.title,s.requested_by,s.product_type,s.status].join(' ').toLowerCase().includes(q));\n  if (!state.specs.length){ $('#listWrap').innerHTML = `<div class=\"empty\">No requirements yet. Click <b>+ New requirement</b> to capture the first one.</div>`; return; }\n  $('#listWrap').innerHTML = `<table class=\"list\"><thead><tr><th>Name</th><th>Type</th><th>Requested by</th><th>Status</th><th>Updated</th></tr></thead><tbody>\n    ${rows.map(s=>`<tr class=\"row\" data-id=\"${esc(s.id)}\"><td><b>${esc(s.title)}</b></td><td>${esc(label('overview.product_type', s.product_type)||'—')}</td><td>${esc(s.requested_by||'—')}</td><td><span class=\"pill ${esc(s.status)}\">${esc(s.status.replace('_',' '))}</span></td><td>${esc(fmtDate(s.updated_at))}</td></tr>`).join('')}\n  </tbody></table>`;\n}\nfunction fmtDate(s){ if(!s) return ''; const d = new Date(s.replace(' ','T')+'Z'); return isNaN(d)? s : d.toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'}); }\n\n/* ---------- editor ---------- */\nasync function openSpec(id){\n  if (id){\n    const r = await api('/api/specs/'+encodeURIComponent(id));\n    state.open = new Set(); state.id = r.spec.id; state.data = r.spec.data; state.status = r.spec.status;\n    if (state.data['overview.problem'] && !state.data['why.text']){ state.data['why.text'] = state.data['overview.problem']; delete state.data['overview.problem']; }\n    $('#savedAt').textContent = 'Saved ' + fmtDate(r.spec.updated_at);\n  } else {\n    state.open = new Set(); state.id = null; state.data = {}; state.status = 'draft'; $('#savedAt').textContent = '';\n  }\n  state.dirty = false; $('#status').value = state.status;\n  show('edit'); renderForm(); window.scrollTo(0,0);\n  history.replaceState(null,'', id ? '#spec/'+id : '#new');\n}\nasync function save(){\n  const data = prunedData();\n  if (!data['overview.title']){ toast('Give the requirement a name first'); $('#f_overview_title')?.focus(); return; }\n  const body = JSON.stringify({ data, status: $('#status').value });\n  const r = state.id ? await api('/api/specs/'+encodeURIComponent(state.id), {method:'PUT', body}) : await api('/api/specs', {method:'POST', body});\n  state.id = r.spec.id; state.dirty = false; state.status = r.spec.status;\n  $('#savedAt').textContent = 'Saved ' + fmtDate(r.spec.updated_at);\n  history.replaceState(null,'', '#spec/'+state.id);\n  toast('Saved');\n  $('#btnShare').classList.toggle('hidden', !ME);\n}\n\n/* ---------- wiring ---------- */\nconst FIELD = Object.fromEntries(SECTIONS.flatMap(s => s.fields.map(f => [f.key, f])));\n\n/* ---------- sign in ---------- */\nconst auth = { mode:'signin', email:'', reset:false };\nfunction fld(id, label, type, attrs = '', side = '', tip = ''){\n  return `<div class=\"fld\"><div class=\"top\"><label for=\"${id}\">${label}</label>${side}</div><input id=\"${id}\" type=\"${type}\" ${attrs}>${tip?`<p class=\"tip\">${tip}</p>`:''}</div>`;\n}\nconst linkBtn = (to, text) => `<button type=\"button\" class=\"link\" data-to=\"${to}\">${text}</button>`;\nfunction startAuth(mode, msg = ''){\n  auth.mode = mode; show('login');\n  const mail = `value=\"${esc(auth.email)}\" autocomplete=\"username\" inputmode=\"email\" required`, err = `<div class=\"err\" id=\"authErr\" role=\"alert\">${esc(msg)}</div>`;\n  const page = {\n    old: () => `<h2>Sign in</h2><p class=\"lead\">Enter the shared access password.</p>${fld('pw','Password','password','autocomplete=\"current-password\" required')}${err}<button class=\"go\">Sign in</button>`,\n    signin: () => `<h2>Sign in</h2><p class=\"lead\">${BOOT.connect?.app?`Sign in to connect ${esc(BOOT.connect.app)}.`:'Use your work email.'}</p>${fld('em','Work email','email',mail)}${fld('pw','Password','password','autocomplete=\"current-password\" required',linkBtn('forgot','Forgot password?'))}${err}<button class=\"go\">Sign in</button><div class=\"foot\">First time here? ${linkBtn('join','Create an account')}</div>`,\n    join: () => `<h2>Create an account</h2><p class=\"lead\">We’ll email you a 6-digit code to confirm it’s you.</p>${fld('em','Work email','email',mail,'','Your email must be on the approved team list.')}${err}<button class=\"go\">Email me a code</button><div class=\"foot\">Already have an account? ${linkBtn('signin','Sign in')}</div>`,\n    forgot: () => `<h2>Reset your password</h2><p class=\"lead\">We’ll email you a 6-digit code to confirm it’s you.</p>${fld('em','Work email','email',mail)}${err}<button class=\"go\">Email me a code</button><div class=\"foot\">${linkBtn('signin','Back to sign in')}</div>`,\n    code: () => `<h2>Check your email</h2><p class=\"lead\">If ${esc(auth.email)} is on the approved team list, a code is on its way. Check your spam folder too.</p>${fld('code','6-digit code','text','inputmode=\"numeric\" autocomplete=\"one-time-code\" maxlength=\"7\" required',linkBtn('resend','Send a new code'))}${auth.reset?'':fld('nm','Full name','text','autocomplete=\"name\" maxlength=\"80\" required')}${fld('pw',auth.reset?'New password':'Create a password','password','autocomplete=\"new-password\" required','','At least 10 characters')}${err}<button class=\"go\">${auth.reset?'Save password':'Create account'}</button><p class=\"note\">Choose a password just for this tool. Don’t use your Carrier network password.</p><div class=\"foot\">Already set your password? ${linkBtn('signin','Sign in')}</div>`,\n    allow: () => `<h2>Connect ${esc(BOOT.connect.app)}</h2><p class=\"lead\">Signed in as <b>${esc(ME.email)}</b></p><ul>${ME.admin?'<li>Read and edit every spec, because you’re an admin</li>':'<li>Read and edit the specs you own or that are shared with you</li>'}<li>Create specs and save your interview answers</li></ul>${err}<button class=\"go\">Allow</button><button type=\"button\" class=\"alt\" data-to=\"deny\">Cancel</button><div class=\"foot\">Not you? ${linkBtn('switch','Use another account')}</div>`,\n    bad: () => `<h2>Can’t connect</h2><p class=\"lead\">${esc(BOOT.connect.error)}</p>`,\n  }[mode];\n  $('#authForm').innerHTML = page();\n  const first = [...document.querySelectorAll('#authForm input')].find(i => !i.value); first?.focus();\n}\nconst post = (path, body = {}) => api(path, { method:'POST', body: JSON.stringify(body) });\nasync function answerConnect(allow){ location.href = (await post('/api/oauth/approve', { query: location.search.slice(1), allow })).redirect; }\nasync function authStep(){\n  const m = auth.mode, v = id => $('#'+id)?.value ?? '';\n  if (v('em')) auth.email = v('em').trim();\n  if (m==='old'){ await post('/api/login', { password: v('pw') }); return boot(); }\n  if (m==='signin'){ await post('/api/login', { email: auth.email, password: v('pw') }); return boot(); }\n  if (m==='join' || m==='forgot'){ auth.reset = m==='forgot'; await post('/api/code', { email: auth.email }); return startAuth('code'); }\n  if (m==='code'){ await post('/api/verify', { email: auth.email, code: v('code'), name: v('nm'), password: v('pw') }); return boot(); }\n  if (m==='allow') return answerConnect(true);\n}\nasync function guarded(fn){\n  const go = $('#authForm .go'); if (go) go.disabled = true;\n  try { await fn(); } catch(e){ const el = $('#authErr'); if (el && e.message!=='unauthorized') el.textContent = e.message; }\n  finally { if (go) go.disabled = false; }\n}\n$('#authForm').onsubmit = e => { e.preventDefault(); $('#authErr') && ($('#authErr').textContent = ''); guarded(authStep); };\n$('#authForm').onclick = e => {\n  const to = e.target.closest('[data-to]')?.dataset.to; if (!to) return;\n  if ($('#em')) auth.email = $('#em').value.trim();\n  if (to==='deny') return guarded(() => answerConnect(false));\n  if (to==='switch') return guarded(async () => { await post('/api/logout'); ME = null; auth.email = ''; startAuth('signin'); });\n  if (to==='resend') return guarded(async () => { await post('/api/code', { email: auth.email }); $('#authErr').textContent = ''; toast('New code sent'); });\n  startAuth(to);\n};\n\n/* ---------- team and sharing ---------- */\nconst personRow = (label, note, buttons) => `<div class=\"person\"><span class=\"g\">${label}${note?` <span class=\"saved\">${note}</span>`:''}</span>${buttons}</div>`;\nasync function loadTeam(){\n  const { team } = await api('/api/team'); show('team');\n  $('#teamPanel').innerHTML = `<h2>Approved team list</h2><p>Only these people can create an account and sign in. Removing someone signs them out at once.</p>\n    ${team.map(t => personRow(esc(t.name ? `${t.name} (${t.email})` : t.email), [t.role==='admin'?'Admin':'', t.name?'':'No account yet'].filter(Boolean).join(' · '),\n      t.fixed ? '' : `<button class=\"btn\" data-role=\"${t.role==='admin'?'member':'admin'}\" data-mail=\"${esc(t.email)}\">${t.role==='admin'?'Remove admin':'Make admin'}</button><button class=\"btn danger\" data-del=\"1\" data-mail=\"${esc(t.email)}\">Remove</button>`)).join('')}\n    <form class=\"addp\"><input type=\"email\" id=\"teamMail\" placeholder=\"name@carrier.com\" aria-label=\"Work email\" required><button class=\"btn primary\">Add person</button></form><div class=\"err\" id=\"teamErr\" role=\"alert\"></div>`;\n}\nasync function teamChange(body){ try { await post('/api/team', body); await loadTeam(); } catch(e){ $('#teamErr') && ($('#teamErr').textContent = e.message); } }\n$('#teamPanel').onsubmit = e => { e.preventDefault(); teamChange({ email: $('#teamMail').value }); };\n$('#teamPanel').onclick = e => {\n  const b = e.target.closest('[data-mail]'); if (!b) return;\n  if (b.dataset.del){ if (window.confirm(`Remove ${b.dataset.mail}? They’ll be signed out everywhere.`)) teamChange({ email: b.dataset.mail, remove: true }); }\n  else teamChange({ email: b.dataset.mail, role: b.dataset.role });\n};\n$('#btnTeam').onclick = () => { if (state.dirty && !confirmLeave()) return; state.dirty = false; loadTeam().catch(e => toast(e.message)); };\n$('#btnTeamBack').onclick = () => { history.replaceState(null,'','#'); loadList(); };\nasync function drawShare(body){\n  const path = `/api/specs/${encodeURIComponent(state.id)}/people`;\n  const p = body ? await post(path, body) : await api(path), { team } = await api('/api/team');\n  const name = m => { const t = team.find(x => x.email===m); return esc(t?.name ? `${t.name} (${m})` : m); };\n  const free = team.filter(t => t.email!==p.owner && !p.people.includes(t.email));\n  $('#sharePanel').innerHTML = `<h2>Who can open and edit this spec</h2><p>Admins can always open it.</p>\n    ${personRow(p.owner ? name(p.owner) : 'No owner yet', p.owner ? 'Owner' : 'Only admins can see it', '')}\n    ${p.people.map(m => personRow(name(m), '', p.mayShare ? `<button class=\"btn\" data-share=\"owner\" data-mail=\"${esc(m)}\">Make owner</button><button class=\"btn\" data-share=\"remove\" data-mail=\"${esc(m)}\">Remove</button>` : '')).join('')}\n    ${p.mayShare && free.length ? `<form class=\"addp\"><select id=\"shareMail\" aria-label=\"Person\">${free.map(t => `<option value=\"${esc(t.email)}\">${name(t.email)}</option>`).join('')}</select><button class=\"btn primary\">Share</button>${p.owner?'':'<button type=\"button\" class=\"btn\" data-share=\"own\">Make owner</button>'}</form>` : ''}<div class=\"err\" id=\"shareErr\" role=\"alert\"></div>`;\n  $('#sharePanel').classList.remove('hidden');\n}\nconst tryShare = body => drawShare(body).catch(e => { $('#shareErr') ? $('#shareErr').textContent = e.message : toast(e.message); });\n$('#btnShare').onclick = () => $('#sharePanel').classList.contains('hidden') ? tryShare() : $('#sharePanel').classList.add('hidden');\n$('#sharePanel').onsubmit = e => { e.preventDefault(); tryShare({ email: $('#shareMail').value }); };\n$('#sharePanel').onclick = e => {\n  const b = e.target.closest('[data-share]'); if (!b) return;\n  tryShare({ email: b.dataset.mail || $('#shareMail').value, ...(b.dataset.share==='remove' ? { remove:true } : { owner:true }) });\n};\n$('#btnLogout').onclick = async () => { await post('/api/logout').catch(()=>{}); ME = null; state.dirty = false; startAuth(BOOT.signIn ? 'signin' : 'old'); };\n$('#btnNew').onclick = () => openSpec(null);\n$('#btnBack').onclick = () => { if (state.dirty && !confirmLeave()) return; history.replaceState(null,'','#'); loadList(); };\n$('#btnSave').onclick = () => save().catch(e => toast('Save failed: '+e.message));\n$('#status').onchange = () => { state.dirty = true; $('#savedAt').textContent = 'Unsaved changes'; };\n$('#search').oninput = drawList;\n$('#listWrap').onclick = e => { const tr = e.target.closest('tr.row'); if (tr) openSpec(tr.dataset.id); };\nconst fileName = () => (prunedData()['overview.title']||'requirement').replace(/[^\\w-]+/g,'_');\n$('#btnCopyOneNote').onclick = () => copyForOneNote();\n$('#btnExportMd').onclick = () => download(fileName()+'.md', toMarkdown(), 'text/markdown');\n$('#btnExportJson').onclick = () => download(fileName()+'.json', JSON.stringify({status:$('#status').value, data:prunedData()}, null, 2), 'application/json');\nfunction confirmLeave(){ return window.confirm('You have unsaved changes. Leave without saving?'); }\nwindow.addEventListener('beforeunload', e => { if (state.dirty){ e.preventDefault(); e.returnValue=''; } });\ndocument.addEventListener('keydown', e => { if ((e.ctrlKey||e.metaKey) && e.key==='s' && !$('#viewEdit').classList.contains('hidden')){ e.preventDefault(); $('#btnSave').click(); } });\n\nasync function boot(){\n  if (BOOT.connect?.error) return startAuth('bad');\n  try {\n    if (BOOT.signIn){\n      ME = (await api('/api/me')).user;\n      if (!ME) return startAuth('signin');\n      if (BOOT.connect) return startAuth('allow');\n    }\n    FAMILIES = (await api('/api/families')).families;\n    const m = location.hash.match(/^#spec\\/(.+)$/);\n    if (m) try { await openSpec(decodeURIComponent(m[1])); } catch(e){\n      if (e.message==='unauthorized') throw e;\n      history.replaceState(null,'','#'); await loadList(); // signed in, but this spec isn't shared with them (or is gone)\n      toast(e.message==='Not found' ? 'You’re signed in, but you don’t have access to that spec. Ask its owner or an admin to share it with you.' : e.message);\n    }\n    else if (location.hash === '#new') await openSpec(null);\n    else await loadList();\n  } catch(e){ if (e.message!=='unauthorized'){ if (ME) show('list'); toast(e.message); } }\n}\nboot();\n</script>\n</body>\n</html>\n";
const SCHEMA = "-- Product Spec Configurator — D1 schema (Phase 1)\n-- Run once in the Cloudflare dashboard: D1 > product-spec-db > Console, paste and Execute.\n-- Safe to re-run: every statement uses IF NOT EXISTS / INSERT OR IGNORE.\n\n-- One row per requirement sheet. The full answers live in `data` (JSON),\n-- so new questions can be added to the form without a migration.\nCREATE TABLE IF NOT EXISTS specs (\n  id            TEXT PRIMARY KEY,\n  title         TEXT NOT NULL,\n  product_type  TEXT,\n  product_family TEXT,\n  status        TEXT NOT NULL DEFAULT 'draft',   -- draft | submitted | in_review | approved | archived\n  requested_by  TEXT,\n  data          TEXT NOT NULL,                   -- JSON: { fieldKey: value, ... }\n  schema_version INTEGER NOT NULL DEFAULT 1,\n  created_at    TEXT NOT NULL DEFAULT (datetime('now')),\n  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))\n);\nCREATE INDEX IF NOT EXISTS idx_specs_updated ON specs(updated_at DESC);\n\n-- Flattened copy of every answer (one row per field / per selected option).\n-- Rewritten on each save. This is the pipeline for Phase 2 product matching\n-- and BOQ costing: both can query \"which specs/products need X\" with plain SQL.\nCREATE TABLE IF NOT EXISTS spec_values (\n  spec_id   TEXT NOT NULL REFERENCES specs(id) ON DELETE CASCADE,\n  section   TEXT NOT NULL,\n  key       TEXT NOT NULL,        -- e.g. comms.rs485.protocols\n  value     TEXT,                 -- e.g. bacnet_mstp   (multi-selects get one row per option)\n  num_value REAL                  -- numeric answers (I/O counts, sizes) for range comparisons\n);\nCREATE INDEX IF NOT EXISTS idx_spec_values_key ON spec_values(key, value);\nCREATE INDEX IF NOT EXISTS idx_spec_values_spec ON spec_values(spec_id);\n\n-- Edit history: previous version of `data` each time a spec is saved.\nCREATE TABLE IF NOT EXISTS spec_history (\n  spec_id    TEXT NOT NULL,\n  data       TEXT NOT NULL,\n  status     TEXT,\n  saved_at   TEXT NOT NULL DEFAULT (datetime('now'))\n);\nCREATE INDEX IF NOT EXISTS idx_spec_history_spec ON spec_history(spec_id, saved_at DESC);\n\n-- Product families offered in the \"reuse plastics / product family\" dropdown.\n-- PLACEHOLDERS: edit names and details to match the real product line.\nCREATE TABLE IF NOT EXISTS product_families (\n  id          TEXT PRIMARY KEY,\n  name        TEXT NOT NULL,\n  notes       TEXT,\n  sort_order  INTEGER DEFAULT 100,\n  active      INTEGER NOT NULL DEFAULT 1\n);\nINSERT OR IGNORE INTO product_families (id, name, notes, sort_order) VALUES\n  ('omnistat',  'OmniStat',       'Placeholder — confirm enclosure / plastics details', 10),\n  ('mystat',    'MyStat',         'Placeholder', 20),\n  ('verosense', 'VeroSense',      'Placeholder', 30),\n  ('smartnode', 'Smart Node',     'Placeholder', 40),\n  ('ccu',       'CCU',            'Placeholder', 50),\n  ('connect',   'Connect Module', 'Placeholder', 60);\n\n-- ---------- Phase 2: product matching (tables created now, left empty) ----------\nCREATE TABLE IF NOT EXISTS products (\n  id          TEXT PRIMARY KEY,\n  name        TEXT NOT NULL,\n  family_id   TEXT REFERENCES product_families(id),\n  status      TEXT DEFAULT 'active',   -- active | eol | in_development\n  notes       TEXT\n);\n-- Same key/value shape as spec_values, so matching is a join on (key, value).\nCREATE TABLE IF NOT EXISTS product_capabilities (\n  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,\n  key        TEXT NOT NULL,\n  value      TEXT,\n  num_value  REAL\n);\nCREATE INDEX IF NOT EXISTS idx_product_caps_key ON product_capabilities(key, value);\n\n-- ---------- Phase 3: BOQ costing (created now, left empty) ----------\nCREATE TABLE IF NOT EXISTS boq_items (\n  part_no     TEXT PRIMARY KEY,\n  description TEXT NOT NULL,\n  category    TEXT,          -- e.g. relay, mcu, display, radio, plastics\n  unit_cost   REAL,\n  currency    TEXT DEFAULT 'USD',\n  supplier    TEXT,\n  updated_at  TEXT DEFAULT (datetime('now'))\n);\n-- Which BOQ parts a requirement pulls in, e.g. key=comms.interfaces value=rs485 -> transceiver part.\nCREATE TABLE IF NOT EXISTS boq_feature_map (\n  key       TEXT NOT NULL,\n  value     TEXT,\n  part_no   TEXT NOT NULL REFERENCES boq_items(part_no),\n  qty_rule  TEXT DEFAULT '1'   -- '1', or a field key like 'io.relays' meaning \"qty = that count\"\n);\n";
let schemaReady = null; // creates tables on first request (safe to repeat)

// ---- shared form definition (src/form.js, inlined at build) ----
/* Profile library: reusable control features shared by profiles, and the
   profiles that use them. Inlined into the page and the Worker by build.mjs.

   FEATURES[id] = { name, group, behaviour: [lines], tuners: [[name, default]], confirm: [lines] }
     - behaviour: the standard behaviour, written so other profiles/products can reuse it
     - confirm:   items copied as written from the source that still need a decision
   PROFILES[id] = { name, summary, typicalIO, portSets: [{device, ports, options}], features: [id | {id, behaviour?, tuners?, confirm?}] }
     - a feature entry can add profile-specific lines / tuner defaults (merged over the shared feature)
   The profile id must match an option value of fw.profiles in form.js. */

const FEATURE_GROUPS = ['Control & setpoints', 'Modes', 'Staged & modulating conditioning', 'Water side', 'Supply air control', 'Fan', 'Electric heat', 'Ventilation', 'Outside air & economizer', 'Inputs & protection', 'Configuration'];

const FEATURES = {
  /* ---- Control & setpoints ---- */
  zone_load_pi: { name: 'Zone load and PI loops', group: 'Control & setpoints',
    behaviour: [
      'Deadbands are used only by the scheduler to set the cooling and heating desired temperatures; zone load calculations do not use them.',
      'Cooling load = current temp − cooling desired temp when current > cooling desired, otherwise 0.',
      'Heating load = heating desired temp − current temp when current < heating desired, otherwise 0.',
      'Cooling loop output = PI(current temp, cooling desired temp) when current > cooling desired, otherwise 0 (0–100%).',
      'Heating loop output = PI(current temp, heating desired temp) when current < heating desired, otherwise 0 (0–100%).',
      'Loop outputs are mapped to the configured staged digital outputs or modulating analog signals.'],
    tuners: [['coolingDeadband', '2 °F'], ['heatingDeadband', '2 °F'], ['temperatureProportionalRange', '2 °F'], ['temperatureIntegralTime', '30 min'], ['proportionalKFactor', '0.5'], ['integralKFactor', '0.5']] },

  pi_hold: { name: 'Keep PI loops when outputs are forced off', group: 'Control & setpoints',
    behaviour: ['When outputs must be switched off (condensate, door/window, etc.) only the ports are switched off; PI loops are never reset, so control resumes from the previous loop value once the condition clears.'] },

  user_intent: { name: 'User intent and setpoint limits', group: 'Control & setpoints',
    behaviour: [
      'User intent: current temperature, zone cooling and heating target temperatures (affected by the schedule), schedule and vacation as in other zones.'] },

  occupancy: { name: 'Auto-away and auto forced-occupied', group: 'Control & setpoints',
    behaviour: [
      'Auto-away and auto forced-occupied can each be disabled in configuration; all algorithm operations follow the setting.',
      'Forced occupied lasts forcedOccupiedTime; auto-away applies the setback after autoAwayTime.'],
    tuners: [['forcedOccupiedTime', '120 min'], ['autoAwayTime', '30 min'], ['autoAwayZoneSetbackTemp', '2 °F']] },

  zone_switchover: { name: 'Auto changeover with built-in hysteresis', group: 'Control & setpoints',
    behaviour: [
      'In Auto, once in heating the unit stays in heating operation mode as temperature rises through the deadband, and only switches to cooling when the current temperature exceeds the cooling desired temperature (and vice versa).',
      'No changeover happens inside the deadband, which prevents relay chattering.'] },

  /* ---- Modes ---- */
  cond_modes: { name: 'Conditioning modes', group: 'Modes',
    behaviour: [
      'User can choose Off / Auto / Heat only / Cool only, limited to what the configuration supports.',
      'Off: normal operation stops; all digital outputs and thermal valves (heating, cooling, fan) are off and analog outputs go to their minimum.',
      'Heat only: stays in heating operation; no conditioning whenever the current temperature is above the heating desired temperature. Cool only: stays in cooling; no conditioning whenever the current temperature is below the cooling desired temperature.',
      'RE 2020 modes: Comfort (user-defined temperature from zone or device), Economy (setback temperatures), Freeze protection (emergency conditioning), Off.'] },

  fan_off: { name: 'Fan mode Off', group: 'Modes',
    behaviour: [
      'Fan Off from the CCU or portals/apps stops normal operation: no conditioning; digital outputs and thermal valves off, analog outputs at minimum.'] },

  /* ---- Staged & modulating conditioning ---- */
  staged_conditioning: { name: 'Staged cooling and heating (relays)', group: 'Staged & modulating conditioning',
    behaviour: [
      'The cooling loop output drives the cooling stage relays and the heating loop output drives the heating stage relays.',
      '2 stages: stage 1 on when loop > relayActivationHysteresis, off at loop = 0; stage 2 on above 50% + H/2, off at ≤ 50% − H/2.',
      'Flexible stages: the highest stage mapped sets the number of stages (e.g. only Cooling stage 2 mapped → it turns on above 50% + H).'],
    tuners: [['relayActivationHysteresis', '10%']] },

  analog_conditioning: { name: 'Modulating cooling and heating signals (analog)', group: 'Staged & modulating conditioning',
    behaviour: [
      'Cooling signal modulates between analogOutXAtMinCooling and …Max as the cooling loop goes 0–100%; heating signal likewise with the heating loop.',
      'Reverse acting is allowed (max may be lower than min).',
      'Any analog output can be mapped to cooling, heating or fan; parameter names follow the output number.'],
    tuners: [['analogOutXAtMinCooling', '2 V'], ['analogOutXAtMaxCooling', '10 V'], ['analogOutXAtMinHeating', '2 V'], ['analogOutXAtMaxHeating', '10 V']] },

  compressor_staged: { name: 'Compressor stages (relays)', group: 'Staged & modulating conditioning',
    behaviour: [
      'Compressor stages serve both cooling and heating; they follow the cooling loop or the heating loop, whichever is active.',
      'Stage 1 on when the loop > relayActivationHysteresis, off at loop = 0. Stage 2 on above 50% + H/2.'],
    tuners: [['relayActivationHysteresis', '10%']],
    confirm: ['Stage 2 turn-off is written as "≤ 50% + H/2" (other profiles use 50% − H/2).', 'Compressor stage 3 is offered but its thresholds are not described.'] },

  compressor_modulating: { name: 'Modulating compressor speed (analog)', group: 'Staged & modulating conditioning',
    behaviour: [
      'Compressor signal modulates between analogOutXAtMinCompressor and …Max as the compressor loop goes 0–100%; compressor loop = cooling loop (or heating loop, whichever is active).'],
    tuners: [['analogOutXAtMinCompressor', '2 V'], ['analogOutXAtMaxCompressor', '10 V']] },

  hp_changeover: { name: 'Heat pump changeover relay (O/B)', group: 'Staged & modulating conditioning',
    behaviour: [
      'Type O energizes in cooling (relay on when cooling loop > 0, off in heating); Type B energizes in heating (on when heating loop > 0, off in cooling). Conditioning mode Off → off.',
      'Any relay can be mapped as changeover; default type is O.',
      'The only relay mapped as changeover cannot be disabled from the CCU or portals. If it is mapped to more than one relay (e.g. to work around a damaged relay), any of them can be disabled but not all.'] },

  /* ---- Water side ---- */
  water_mode_detect: { name: 'Heating/cooling detection from supply water', group: 'Water side',
    behaviour: [
      'Supply water temperature above the Fancoil Heating Threshold → heating operation; below the Fancoil Cooling Threshold → cooling operation.',
      'Alternatively a changeover sensor (N/O or N/C) decides the operation. If both are mapped the changeover sensor has priority and the user is told so in a pop-up; a second changeover sensor cannot be mapped.'],
    tuners: [['Fancoil Heating Threshold', '85 °F'], ['Fancoil Cooling Threshold', '65 °F']],
    confirm: ['Supply water temperature is listed as "mandatorily enabled", while the changeover sensor is described as an alternative.'] },

  valve_onoff: { name: 'Water valve on/off (relay)', group: 'Water side',
    behaviour: [
      'With the fan not off: the valve relay turns on when the loop output > relayActivationHysteresis and off when the loop output = 0.',
      'With the fan off: the valve relay is deactivated.'] },

  valve_modulating: { name: 'Modulating water valve (analog)', group: 'Water side',
    behaviour: [
      'The valve signal modulates between analogOutXAtMin… and analogOutXAtMax… as the loop output goes 0–100%.',
      'Reverse acting is allowed: max may be lower than min (e.g. 10 V = closed, 2 V = fully open).',
      'Min and max are configurable 0–10 V in 1 V steps.'] },

  thermal_valve_pwm: { name: 'Thermal valve PWM', group: 'Water side',
    behaviour: [
      'Thermal actuators use PWM only (no plain on/off).',
      'thermalValveOpeningTime (time to open 0→100%) is applied at the start of a load request.',
      'With a 20 s time base: 100% load → valve on every cycle; 50% load → 10 s on, 10 s off.',
      'During water sampling the valve opens for the opening time and is then held open for the sampling on-time; if zone load appears during sampling, it switches to PWM starting with the on-time.'],
    tuners: [['thermalValvePWMtimeBase', '20 s'], ['thermalValveOpeningTime', '3 min']],
    confirm: ['A second section names the tuners thermalValveOnTime and thermalValveWaitTime instead.'] },

  water_sampling: { name: 'Water sampling', group: 'Water side',
    behaviour: [
      'Mode known (water above heating threshold or below cooling threshold) and loop > 0: if the valve has not been on for waterValveSamplingWaitTime, open it for waterValveSamplingOnTime so the reading is not of stagnant water.',
      'Mode not known (water between the thresholds): if the valve has not been on for waterValveSamplingDuringLoopDeadbandWaitTime, open it for waterValveSamplingDuringLoopDeadbandOnTime so enough water flows to decide the mode.',
      'No sampling while the zone is in deadband (loop = 0); the valve is off.',
      'Either water sampling or a changeover sensor determines the operation.'],
    tuners: [['waterValveSamplingWaitTime', '58 min'], ['waterValveSamplingOnTime', '2 min'], ['waterValveSamplingDuringLoopDeadbandWaitTime', '5 min'], ['waterValveSamplingDuringLoopDeadbandOnTime', '2 min']],
    confirm: ['Condition written as "loop output > 0 and loop is less than relayActivationHysteresis" in one place and "within relayActivationHysteresis" in another.',
      'Sync notes say this is not testable and was not included in the firmware; suggestion was to set error to 5 and verify.'] },

  air_sampling: { name: 'Air sampling (return air sensor)', group: 'Water side',
    behaviour: [
      'Available only when a return air temperature sensor is mapped; enabled by a toggle (in firmware, always done when on).',
      'When the supply water is between the heating and cooling thresholds (deadband) and the fan has not run for AirSamplingWaitTime, run it for AirSamplingOnTime: lowest mapped relay speed, or Analog at Recirc for an analog fan. With fan Auto, the lowest speed is used.',
      'When mapped, the return air sensor replaces the current temperature sensor for zone load and is shown on the device screen.'],
    tuners: [['AirSamplingWaitTime', '30 min'], ['AirSamplingOnTime', '1 min']] },

  /* ---- Supply air control ---- */
  sat_control: { name: 'Supply air temperature control: face & bypass or modulating valve', group: 'Supply air control',
    behaviour: [
      'Two capacity-control sequences (ASHRAE 2020 Handbook): (1) face & bypass damper (modulating or relay) with an end-of-cycle 2-position valve or free-flow coil; (2) fully modulating water valve (or 2-position valve), no face & bypass damper.',
      'Fan in either sequence: 1–3 staged speeds, modulating or EC fan.',
      'Choosing face & bypass removes the modulating valves from the analog output options; choosing modulating valve removes the face & bypass damper (with an alert if already mapped). Relays are not restricted.',
      'Default: fully modulating valve.'] },

  fb_damper: { name: 'Face & bypass damper', group: 'Supply air control',
    behaviour: [
      'Analog: modulates between analogOutXAtMinFaceBypassDamper and …Max with the loop output (reverse acting allowed); fully bypassed until the loop reaches the economizer share, then moves towards face as the cooling loop goes from that point to 100% while the 2-position valve opens.',
      'Relay: on when the cooling or heating loop > F&BdamperRelayActivationHysteresis, off when the loop drops to 0.',
      'When the mode/water does not allow conditioning, the damper goes to full bypass.'],
    tuners: [['analogOutXAtMinFaceBypassDamper', '2 V'], ['analogOutXAtMaxFaceBypassDamper', '10 V'], ['F&BdamperRelayActivationHysteresis', '10% (0–100%)']],
    confirm: ['Text says "water valve signal will modulate between …FaceBypassDamper min/max as the cooling loop changes from 30% to 100%".'] },

  sa_tempering: { name: 'Supply air tempering', group: 'Supply air control',
    behaviour: [
      'Keeps a minimum supply air temperature when cold outside air (e.g. for minimum ventilation) pulls the supply air below the SA tempering setpoint while the heating loop is 0.',
      'Active only when enabled, a supply air sensor is mapped, CO₂ < threshold and the DCV loop is 0. SA tempering loop = PI(supply air temp, setpoint); 0 when supply air > setpoint.',
      'While active, the face & bypass damper (relay via its hysteresis, or analog min–max) follows the tempering loop; MAT safety still applies.',
      'Enabling requires a heating valve (relay or analog), fan low-ventilation or analog fan, a supply air sensor and an OA or DCV damper.'],
    tuners: [['Supply Air Tempering Setpoint', '70 °F']],
    confirm: ['The setpoint is described as introduced "for 4P Unit Ventilator".'] },

  /* ---- Fan ---- */
  fan_staging: { name: 'Staged fan (relays)', group: 'Fan',
    behaviour: [
      'Stages: low-ventilation, low, medium, high; only one fan digital output is on at a time.',
      'Fan loop output = cooling (or heating) loop output × analogFanSpeedMultiplier, capped at 100%.',
      '3 stages: Low on when fan loop > relayActivationHysteresis, off at 0; Medium on above 33% + H/2, off at ≤ 33% − H/2; High on above 66% + H/2, off at ≤ 66% − H/2.',
      'Flexible stages: the highest stage mapped sets the number of stages (e.g. only High mapped → it turns on above 66% + H).',
      'Low-ventilation: on when fan loop = 0 during the occupied schedule and when fan loop > 0 when unoccupied; with Medium/High mapped it runs up to 33% + H/2.',
      'Stage transitions depend on the active stage, not on the loop direction: step up above threshold + H/2, step down below threshold − H/2, otherwise hold (e.g. 3 stages, 20% H: Medium→High above 76, High→Medium below 56, Low→Medium above 43, Medium→Low below 23). Applies to all devices; existing stage up/down timers stay on top.'],
    tuners: [['relayActivationHysteresis', '10%'], ['analogFanSpeedMultiplier', '1']],
    confirm: ['Low stage turn-on is written as "> relayActivationHysteresis", while the electric-heat examples and the "same behaviour at loop start" requirement use H/2.'] },

  fan_analog: { name: 'Analog fan speed (EC fan)', group: 'Fan',
    behaviour: [
      'Fan signal modulates between analogOutXAtMinFan and analogOutXAtMaxFan as the fan loop goes 0–100%.',
      'For manual Low/Medium/High selections the output is set to a % of (max − min): analogOutXAtFanLow / Medium / High.',
      'With the fan on an analog output, all fan mode options are offered.'] },

  fan_modes: { name: 'Fan modes (user intent)', group: 'Fan',
    behaviour: [
      'Auto: fan runs whenever heating or cooling occurs, following the fan stages / fan loop.',
      'For each mapped speed (Low, Medium, High): Current occupied period (on until the end of the current occupied time, then back to Auto), Occupied period (on during scheduled occupied time every day, back to Auto at the end), All times (always on).',
      'Options offered depend on the speeds mapped; a higher speed can be mapped without lower ones. Analog fan uses analogOutXAtFanLow/Medium/High for the fixed speeds.',
      'A fan mode other than Auto/Off takes precedence over the PI loop and over aux-heat fan control.'] },

  fan_staged_analog: { name: 'Staged fan speed (analog)', group: 'Fan',
    behaviour: [
      'An analog output mapped to "staged fan" sends a user-set voltage for each cooling or heating stage that is on, instead of following the fan loop (e.g. to drive a VFD in step with the stages).',
      'One voltage per configured stage: FanOutAtCoolStage1…n and FanOutAtHeatStage1…n.',
      'With Fan enable mapped and staged fan configured, the fan runs whenever the fan loop > 0% (not only above relayActivationHysteresis).'],
    tuners: [['FanOutAtCoolStage1', '7 V'], ['FanOutAtCoolStage2', '10 V'], ['FanOutAtCoolStage3', '10 V'], ['FanOutAtHeatStage1', '7 V'], ['FanOutAtHeatStage2', '10 V'], ['FanOutAtHeatStage3', '10 V']] },

  fan_application: { name: 'Residential vs commercial fan operation', group: 'Fan',
    behaviour: [
      'Residential/hotel (no Fan enable relay mapped): fan Auto runs only while a heating or cooling stage runs; Low/High run all the time.',
      'Commercial (Fan enable mapped): stage-1 fan runs whenever the zone is occupied, or on a call for heating/cooling when unoccupied; the user can force stage-1 fan on all the time.',
      'Fan Off: no conditioning.'] },

  fan_enable: { name: 'Fan enable and occupied enable outputs', group: 'Fan',
    behaviour: [
      'Fan enable: output on whenever the zone is occupied, and also when conditioning during the unoccupied schedule.',
      'Occupied enable: output on during the occupied schedule only, not when conditioning while unoccupied.'] },

  min_fan_runtime: { name: 'Minimum fan run time after conditioning', group: 'Fan',
    behaviour: [
      'When conditioning turns off (water valve, electric heat or heating/cooling stages), in occupied or on the transition to unoccupied, the fan keeps running for minFanRuntimePostConditioning so the coil heat is dissipated: relay fan at the last speed; analog fan at Analog at Recirc.',
      'Also applies when the user turns the electric heater off.'],
    tuners: [['minFanRuntimePostConditioning', '5 min']] },

  analog_recirc: { name: 'Analog at Recirc', group: 'Fan',
    behaviour: [
      'When the cooling and heating loops are zero and the fan is on an analog output, the fan runs at Analog at Recirc (sent to the device in volts).',
      'Moving from recirculation to load, the PI-driven signal starts from Analog at Min (e.g. 4 V in deadband, then scales up from 2 V).'],
    tuners: [['Analog at Recirc', '4 V']] },

  /* ---- Electric heat ---- */
  aux_heat: { name: 'Electric heat as auxiliary heat', group: 'Electric heat',
    behaviour: [
      'Used when hot water is available.',
      'On when current temp < heating desired temp − auxHeatingActivate.',
      'Electric heat never runs without the fan.'],
    tuners: [['auxHeatingActivate', '3 °F (absolute; same number for °F and °C)']],
    confirm: ['Off point written two ways: OFF = CT > (HDT − auxHeatingActivate − 1) gives 66 °F at 70 °F setpoint, but the worked example and the later formula (HDT − (auxHeatingActivate − 1)) give 68 °F.'] },

  eh_pwm: { name: 'Electric heat PWM (primary heat)', group: 'Electric heat',
    behaviour: [
      'Used as the primary heat source when hot water is not available (supply water in deadband or cooling).',
      'Relay cycles on a 2 min time base (AuxHeatingCycleTime) in proportion to the heating loop, starting at loop = H/2 (e.g. 25% → 30 s on / 90 s off; 39% → 46.8 s; 72% → 86.4 s; 100% → continuously on).',
      'Fan Auto: highest mapped fan speed runs with the heater.',
      'Fixed fan speeds set the duty cycle: Low = AuxHeatingDutyCycleLow, Medium = …Medium, High = …High of the cycle time.'],
    tuners: [['AuxHeatingCycleTime', '2 min'], ['AuxHeatingDutyCycleLow', '25%'], ['AuxHeatingDutyCycleMedium', '50%'], ['AuxHeatingDutyCycleHigh', '100%']] },

  aux_heat_2stage: { name: 'Two-stage aux heat with fan staging', group: 'Electric heat',
    behaviour: [
      'Aux stage 1 on when current temp < heating desired temp − auxHeating1Activate; aux stage 2 on when current temp < heating desired temp − auxHeating2Activate. Each turns off 1 °F closer to the setpoint than its turn-on point (e.g. 3 °F on → 2 °F off).',
      'Fan Auto: aux stage 1 runs Fan medium (and lower fan relays); aux stage 2 runs Fan high (and lower relays). The analog fan gets the equivalent medium/high value.',
      'If Medium is not mapped: stage 1 uses the lowest mapped speed; with Low and High mapped, Low runs on stage 1 and High (+ Low) on stage 2. With only one fan relay, both stages use it.',
      'Once an aux stage is on, the aux logic drives the fan (relay or analog) instead of the PI loop. Fixed fan modes still take precedence.'],
    tuners: [['auxHeating1Activate', '3 °F'], ['auxHeating2Activate', '4 °F']] },

  /* ---- Ventilation ---- */
  fa_damper: { name: 'Fresh-air damper (relay)', group: 'Ventilation',
    behaviour: [
      'Sets the minimum outside-air damper position. When zone CO₂ > CO₂ threshold and the zone is occupied or forced occupied: FAD loop = (zone CO₂ − threshold) / damper opening rate.',
      'FAD loop = 0 when CO₂ < threshold, unoccupied or pre-conditioning. The relay turns on when the FAD loop > relayActivationHysteresis.'] },

  dcv_damper: { name: 'DCV modulating damper (analog)', group: 'Ventilation',
    behaviour: [
      'Signal modulates between analogOutXAtMinDCVDamper and …Max as zone CO₂ rises above the threshold: DCV loop = (zone CO₂ − threshold) / damper opening rate; 0 when below threshold, unoccupied or pre-conditioning.',
      'Display labels: CO₂ target → "Alert Ovr", CO₂ damper opening rate → "Damp Full opn", CO₂ threshold → "Damp Start opn".'] },

  dcv_relay: { name: 'DCV damper relay', group: 'Ventilation',
    behaviour: [
      'A relay mapped to DCV damper turns on when the DCV loop > CO2damperRelayActivationHysteresis and off when the DCV loop falls to 0%.',
      'The DCV damper relay state is shown in the conditioning status and zone status messages.'],
    tuners: [['CO2damperRelayActivationHysteresis', '10% (range 0–100%)']] },

  humidity: { name: 'Humidifier / dehumidifier outputs', group: 'Ventilation',
    behaviour: [
      'Humidifier: on when zone humidity drops below targetMinInsideHumidity; off once it rises humidityHysteresis above it.',
      'Dehumidifier: on when zone humidity rises above targetMaxInsideHumidity; off once it drops humidityHysteresis below it.',
      'When mapped, the target humidity user intent appears on the CCU zone screen and in the facility apps (dehumidifier target not in the occupant app).'],
    tuners: [['humidityHysteresis', '5%'], ['targetMinInsideHumidity', 'same as system / 25%'], ['targetMaxInsideHumidity', 'same as system / 45%']],
    confirm: ['Second description in the CPU profile reverses the on/off conditions ("on if humidity crosses over the threshold, off 5% below" for the humidifier, and the opposite for the dehumidifier).'] },

  /* ---- Outside air & economizer ---- */
  economizer: { name: 'Economizer (dry bulb and enthalpy)', group: 'Outside air & economizer',
    behaviour: [
      'Free cooling with outside air; works only in cooling, regardless of occupancy. The outside-air damper is the first stage of cooling capacity.',
      'Economizing loop = cooling loop × 100 / standaloneEconomizingToMainCoolingLoopMap; it maxes out at that share of the cooling loop, after which mechanical cooling (2-position valve + face & bypass, or modulating valve) follows the cooling loop from the share to 100%.',
      'Dry bulb: below economizingDryBulbThreshold outside temperature, economize regardless of enthalpy.',
      'Enthalpy: economizing available when outside enthalpy + duct compensation offset < inside enthalpy (enthalpy from temperature and humidity: A·RH + B, A = 0.007468·T² − 0.4344·T + 11.1769, B = 0.2372·T + 0.1230).',
      'No economizing outside the min/max outside temperature and humidity limits.',
      'Return air damper = 100% − outside air damper.'],
    tuners: [['standaloneEconomizingToMainCoolingLoopMap', '30%'], ['economizingDryBulbThreshold', '55 °F'], ['Outside air min / max temp', '0 / 70 °F'], ['Outside air min / max humidity', '0 / 100%'],
      ['Duct temperature offset', '0 °F'], ['Enthalpy duct compensation offset', '0 BTU/lb']],
    confirm: ['Text also says only dry bulb is currently considered because humidity readings are not accurate enough for enthalpy.'] },

  oa_min_position: { name: 'Outside-air damper minimum positions (Title 24 120.1(c)(3))', group: 'Outside air & economizer',
    behaviour: [
      'Configurable minimum OA damper opening (0–100%) for occupied periods: during conditioning, during recirculation (deadband), and per relay fan speed (Low, Medium, High — shown only for mapped speeds). Unoccupied: damper at analog minimum.',
      'Economizer or DCV can open the damper further; it never goes below the applicable minimum. With both relay and analog fans, the largest applicable minimum is used.',
      'Damper signal modulates between analogOutXAtMinOAODamper and …Max with the final outside-air loop (reverse acting allowed).'],
    tuners: [['Min open during conditioning', '10%'], ['Min open during recirculation', '20%'], ['Min open during Fan Low', '20%'], ['Min open during Fan Medium', '15%'], ['Min open during Fan High', '10%'], ['analogOutXAtMinOAODamper', '2 V'], ['analogOutXAtMaxOAODamper', '10 V']],
    confirm: ['Fan Medium and Fan High minimums are written as appearing "with Fan low being mapped".'] },

  dcv_oa: { name: 'DCV on the outside-air damper', group: 'Outside air & economizer',
    behaviour: [
      'Occupied or forced occupied with zone CO₂ > threshold: DCV loop = (CO₂ − threshold) / opening rate; otherwise 0. DCV works only when occupied (any conditioning mode) and not during preconditioning; it also runs in the deadband.',
      'DCV minimum = applicable OA minimum position + DCV loop. Outside-air loop = the higher of the economizing loop and the DCV minimum.'],
    tuners: [['zoneCO2Threshold', 'same as system / 800 ppm'], ['zoneCO2Target', 'same as system / 1000 ppm'], ['zoneCO2DamperOpeningRate', 'same as system / 10 %/100 ppm']] },

  mat_safety: { name: 'Mixed-air temperature (MAT) safety', group: 'Outside air & economizer',
    behaviour: [
      'When mixed-air temperature drops below the MAT target, the outside-air damper closes progressively, fully closed at the MAT minimum: final OA = OA loop − OA loop × (target − MAT) / (target − minimum). E.g. target 50, minimum 44, MAT 45, OA loop 50% → 8.33%.',
      'Runs in all modes, including the deadband and while economizing.'],
    tuners: [['standaloneOutsideDamperMixedAirTarget', '50 °F'], ['standaloneOutsideDamperMixedAirMinimum', '44 °F']] },

  prepurge: { name: 'Smart pre-purge', group: 'Outside air & economizer',
    behaviour: [
      'Optional, needs outside-air optimization. During unoccupied, PrePurgeOccupiedTimeOffset before the next occupied period, the OA damper goes to PrePurgeOutsideDamperMinOpen for prePurgeRuntime, flushing the building with outside air.',
      'Fan runs at PrePurgeFanSpeed (analog fan) or the matching number of fan stages.',
      'If economizing asks for more OA than the pre-purge position, economizing wins. During preconditioning, the preconditioning setpoints drive the valves.'],
    tuners: [['PrePurgeOccupiedTimeOffset', '180 min'], ['PrePurgeOutsideDamperMinOpen', '100%'], ['PrePurgeFanSpeed', '50%'], ['prePurgeRuntime', '—']],
    confirm: ['Acceptance criteria give the pre-purge open position default as 50%.', 'Fan during preconditioning: text says the higher of pre-purge and fan loop; acceptance criteria say the fan follows preconditioning.'] },

  /* ---- Inputs & protection ---- */
  filter_status: { name: 'Filter status', group: 'Inputs & protection',
    behaviour: ['Filter switch (N/O or N/C) or sensor-bus filter monitor reports OK / Replace; shown as a status message and usable for alerts.'] },

  emergency_shutoff: { name: 'Emergency shutoff input', group: 'Inputs & protection',
    behaviour: ['Emergency shutoff (N/O or N/C) detected → all relays off and all fan, conditioning and outside-air damper analog outputs at minimum, immediately (stage-down timers are not respected).'] },

  ui_types: { name: 'Universal input types', group: 'Inputs & protection',
    behaviour: [
      'Current TX 0–10 / 0–20 / 0–50 A (0–10 V) — monitoring.',
      'Supply air, return air, supply water temperature — thermistor, −58 to 302 °F (NTC type 2). Return air is used for air sampling.',
      'CO₂ — 0–2000 ppm on 0–10 V — DCV.',
      'Fresh-air damper feedback — 0–100% on 0–10 V — monitoring.',
      'Dry contacts (N/O and N/C, threshold 10 kΩ): condensate overflow, door/window (Title 24 and normal), key card, generic alarm (monitoring), changeover.'] },

  condensate: { name: 'Condensate overflow protection', group: 'Inputs & protection',
    behaviour: ['When condensate overflow is detected, cooling, heating and fan outputs on relays/thermal valves are off and analog outputs are at minimum.'] },

  door_window: { name: 'Door/window sensor', group: 'Inputs & protection',
    behaviour: [
      'Title 24 type: lowest mapped fan speed keeps running (analog fan at Analog at Recirc).',
      'Normal type: all relays off, analog outputs at minimum.',
      'A Title 24 and a normal door/window sensor of the same contact type cannot both be mapped.'] },

  key_card: { name: 'Key card sensor', group: 'Inputs & protection',
    behaviour: [
      'Card in slot (occupant present): if unoccupied, the zone goes to forced occupied and the desired temperature changes.',
      'Card out of slot: if occupied, the zone goes to key-card auto-away using the auto-away setback.',
      'Key card has priority over the occupancy sensor.'] },

  priority: { name: 'Safety and input priority', group: 'Inputs & protection',
    behaviour: [
      'Overall priority: Emergency shutoff > Freezestat > Door/window (Title 24) > Door/window > Condensate overflow > User intents.',
      'Universal-input functions: Conditioning mode Off > Condensate overflow > Door/window (Title 24) > Door/window > Key card.'] },

  building_limits: { name: 'Sensor validity against building limits', group: 'Inputs & protection',
    behaviour: ['Building limits decide whether temperatures reported by the sensors are valid.'],
    confirm: ['Source text (16 Oct addition) is incomplete.'] },

  /* ---- Configuration ---- */
  multi_module: { name: 'Multiple units in one zone', group: 'Configuration',
    behaviour: ['Up to 4 units can be paired in one zone; the zone can also combine them with other terminal profiles (VAV, SSE, HyperStat/SmartStat) as multi-module.'],
    confirm: ['Text says both "up to three/four".'] },

  failsafe_settings: { name: 'Fail-safe (standalone) settings', group: 'Configuration',
    behaviour: [
      'All algorithms run in standalone mode with default tuners if the CCU is lost.',
      'Sent to the device: OA damper minimum positions, DCV CO₂ target and threshold, MAT mapping and tuners, condensate override mapping, economizer (dry bulb/enthalpy) tuners, SAT control mode. Pre-purge is not sent.'] },

  sensor_bus: { name: 'Sensor bus (one-wire) sensors', group: 'Configuration',
    behaviour: [
      'Duct temperature/humidity sensors on the connect module sensor bus: mixed air, optional supply air and optional outside air (temp, humidity and pressure logical addresses per sensor), plus a filter monitor (DPS).',
      'Only one sensor of each kind (supply air, mixed air, outside air, current TX, filter, condensate, generic alarm) can be mapped across the sensor bus and universal inputs.'],
    confirm: ['Physical addresses differ between sections (address 0 = mixed air vs address 0 = supply air + filter monitor).'] },

  display_settings: { name: 'Device display settings', group: 'Configuration',
    behaviour: ['Show humidity, CO₂ and PM2.5 on the device home screen (yes/no each); disable touch; brightness control.'],
    tuners: [['PM2.5 target', '15 µg/m³']] },

  temp_offset: { name: 'Temperature offset', group: 'Configuration',
    behaviour: ['Configurable temperature offset for the onboard sensor, −10 °F to +10 °F.'] },

  output_test: { name: 'Output test from configuration', group: 'Configuration',
    behaviour: ['Each enabled relay can be forced on, and each analog output set to a test value (0.0–10.0 V), from the configuration screen to check wiring.'] },

  default_config: { name: 'Default configuration on pairing', group: 'Configuration',
    behaviour: [
      'On first pairing the CCU loads the default configuration from the .ini file and shows it on the configuration page.',
      'Changes made on the CCU are saved and sent to the device.'] },
};

const PROFILES = {
  '2pipe': {
    name: '2-pipe FCU',
    summary: 'One coil supplied with either chilled or hot water by the central plant. The controller decides heating or cooling operation from the supply water temperature (or a changeover sensor) and controls the fan speed and the water valve.',
    typicalIO: 'Relays 3 + 1 (electric heat), thermal valves 2, analog outputs 4, universal inputs 6, sensor option PoR',
    portSets: [{ device: 'TFCU', ports: [['Electric heat', 'Aux heating'], ['Digital out 1', 'Fan low speed'], ['Digital out 2', 'Fan medium speed'], ['Digital out 3', 'Fan high speed'],
      ['Thermal valve 1', 'Water valve'], ['Thermal valve 2', 'Water valve'], ['Analog out 1', 'Fan speed'], ['Analog out 2', 'Water modulating valve'],
      ['Analog out 3', 'Externally mapped – not used'], ['Analog out 4', 'FA modulating damper'], ['Thermistor input 1', 'Return air temperature (mandatory)'],
      ['Universal input 2', 'Supply air temperature'], ['Universal input 3', 'Supply water temperature (mandatory)'], ['Universal input 4', 'CO₂ sensor / door-window sensor'],
      ['Universal input 5', 'Fresh-air damper feedback / CO₂ sensor'], ['Universal input 6', 'Condensate overflow N/C']],
    options: [
      ['Digital outputs', 'Fan low speed – ventilation, Fan low, Fan medium, Fan high, Water valve, Fan enable, Occupied enable, FA damper, Humidifier, Dehumidifier, Externally mapped'],
      ['Analog outputs', 'Water modulating valve, Fan speed, FA / DCV modulating damper, Externally mapped'],
      ['Universal inputs', 'Current TX (0–10, 0–20, 0–50 A), Supply water temp, Supply air temp, Return air temp, CO₂, Condensate overflow N/O & N/C, Fresh-air damper feedback, Door/window Title 24 N/O & N/C, Door/window N/O & N/C, Key card N/O & N/C, Generic alarm N/O & N/C, Changeover N/O & N/C']] },
      { device: 'MyStat', ports: [['Relay 1', 'Water valve'], ['Relay 2', 'Fan low speed'], ['Relay 3', 'Aux heating'], ['Relay 4', 'Fan high speed'], ['Analog out', 'Modulating water valve'], ['Universal input', 'Supply water temperature (always enabled)']],
        options: [['Relays', 'Fan low speed, Fan high speed, Water valve, Aux heating, Fan enable, Occupied enable, Humidifier, Dehumidifier, Externally mapped, DCV damper'],
          ['Analog out', 'Modulating water valve, Fan speed, Externally mapped, DCV damper'], ['Universal input', 'Supply water temperature (always enabled)']] }],
    features: [
      'zone_load_pi', 'pi_hold', { id: 'user_intent', tuners: [['maxHeatingUserTemp', '72 °F'], ['minHeatingUserTemp', '67 °F'], ['maxCoolingUserTemp', '77 °F'], ['minCoolingUserTemp', '72 °F']] }, 'occupancy', 'zone_switchover',
      'cond_modes', { id: 'fan_off', behaviour: ['Water sampling continues while the fan is off; air sampling is not done.', 'Conditioning / fan mode vs sampling: Off/Off → no water or air sampling; Off/On → air sampling only; On/Off → water sampling only.'] },
      'water_mode_detect', 'valve_onoff', { id: 'valve_modulating', tuners: [['analogOutXAtMinWaterValve', '0 V'], ['analogOutXAtMaxWaterValve', '10 V']] },
      'thermal_valve_pwm', 'water_sampling', 'air_sampling',
      'fan_staging', { id: 'fan_analog', tuners: [['analogOutXAtMinFan', '0 V'], ['analogOutXAtMaxFan', '10 V'], ['analogOutXAtFanLow', '70%'], ['analogOutXAtFanMedium', '80%'], ['analogOutXAtFanHigh', '100%']] },
      'fan_modes', 'fan_enable', { id: 'min_fan_runtime', confirm: ['Text also says 2 minutes in places.'] },
      { id: 'analog_recirc', confirm: ['Default written as "4V 2V".'] },
      { id: 'aux_heat', behaviour: ['In heating or cooling operation with Auto fan, the highest mapped fan speed runs while the electric heat is on (High, else Medium, else Low).', 'Electric heat and the water valve relay are off when the fan is off.'] },
      'eh_pwm',
      'fa_damper', { id: 'dcv_damper', tuners: [['analogOutXAtMinDCVDamper', '0 V'], ['analogOutXAtMaxDCVDamper', '10 V']] }, { id: 'humidity', confirm: ['Humidity behaviour is taken from the CPU profile; the FCU documents only list the outputs.'] },
      'ui_types', 'condensate', 'door_window', 'key_card', 'priority', 'building_limits',
      'default_config'],
  },

  '4pipe': {
    name: '4-pipe FCU',
    summary: 'Separate heating and cooling coils, each with its own supply. The controller controls the fan speed and which coil valve opens.',
    typicalIO: 'Relays 3 + 1 (electric heat), thermal valves 2, analog outputs 4, universal inputs 6, sensor option PoR',
    portSets: [{ device: 'TFCU', ports: [['Electric heat', 'Aux heating'], ['Digital out 1', 'Fan low speed'], ['Digital out 2', 'Fan medium speed'], ['Digital out 3', 'Fan high speed'],
      ['Thermal valve 1', 'Cooling water valve'], ['Thermal valve 2', 'Heating water valve'], ['Analog out 1', 'Fan speed'], ['Analog out 2', 'Cooling modulating valve'],
      ['Analog out 3', 'Heating modulating valve'], ['Analog out 4', 'FA modulating damper'], ['Thermistor input 1', 'Return air temperature (mandatory)'],
      ['Universal input 2', 'Supply air temperature'], ['Universal input 3', 'Supply water temperature'], ['Universal input 4', 'CO₂ sensor / door-window sensor'],
      ['Universal input 5', 'Fresh-air damper feedback / CO₂ sensor'], ['Universal input 6', 'Condensate overflow']],
    options: [
      ['Digital outputs', 'Fan low speed – ventilation, Fan low, Fan medium, Fan high, Water valve, Fan enable, Occupied enable, DCV damper, Externally mapped'],
      ['Analog outputs', 'Water modulating valve, Fan speed, DCV modulating damper, Externally mapped'],
      ['Universal inputs', 'Current TX (0–10, 0–20, 0–50 A), Supply water temp, Supply air temp, Return air temp, CO₂, Condensate, Fresh-air damper feedback, Door/window Title 24 N/O & N/C, Door/window N/O & N/C, Key card N/O & N/C, Generic alarm N/O & N/C']] },
      { device: 'MyStat', ports: [['Relay 1', 'Fan low speed'], ['Relay 2', 'Fan high speed'], ['Relay 3', 'Water valve'], ['Relay 4', 'Aux heating'], ['Analog out', 'Modulating water valve'], ['Universal input', 'Supply water temperature']],
        options: [['Relays', 'Fan low speed, Fan high speed, Water valve, Aux heating, Fan enable, Occupied enable, Humidifier, Dehumidifier, Externally mapped, DCV damper'],
          ['Analog out', 'Modulating water valve, Fan speed, Externally mapped, DCV damper'], ['Universal input', 'Supply water temperature, Airflow temperature, Generic alarm N/O, Generic alarm N/C, Key card sensor, Door/window sensor']] }],
    features: [
      'zone_load_pi', 'pi_hold', { id: 'user_intent', tuners: [['maxHeatingUserTemp', '72 °F'], ['minHeatingUserTemp', '67 °F'], ['maxCoolingUserTemp', '77 °F'], ['minCoolingUserTemp', '72 °F']] }, 'occupancy',
      { id: 'cond_modes', behaviour: ['Modes offered follow the configuration: heating and cooling mapped → Off/Auto/Heat only/Cool only; heating only → Off/Heat only; cooling only → Off/Cool only; cooling + electric heat → all four.'] },
      { id: 'fan_off', behaviour: ['Water sampling continues while the fan is off; air sampling is not done.', 'Conditioning / fan mode vs sampling: Off/Off → no water or air sampling; Off/On → air sampling only; On/Off → water sampling only.'] },
      { id: 'valve_onoff', name: 'Cooling and heating valves on/off (relay)', behaviour: ['Cooling valve follows the cooling loop output; heating valve follows the heating loop output.', 'Both valves off (analog valves at minimum) when the fan is off.'] },
      { id: 'valve_modulating', name: 'Modulating cooling and heating valves (analog)', behaviour: ['Cooling valve signal follows the cooling loop; heating valve signal follows the heating loop.'],
        tuners: [['analogOutXAtMinCoolingValve', '2 V'], ['analogOutXAtMaxCoolingValve', '10 V'], ['analogOutXAtMinHeatingValve', '2 V'], ['analogOutXAtMaxHeatingValve', '10 V']] },
      'thermal_valve_pwm', 'air_sampling',
      'fan_staging', { id: 'fan_analog', tuners: [['analogOutXAtMinFan', '2 V'], ['analogOutXAtMaxFan', '10 V'], ['analogOutXAtFanLow', '30%'], ['analogOutXAtFanMedium', '60%'], ['analogOutXAtFanHigh', '100%']] },
      'fan_modes', 'fan_enable', 'min_fan_runtime',
      { id: 'analog_recirc', confirm: ['A "Recirculation" note says analogOutXAtMin (fan) and Analog at Recirc are both fixed at 2 V, while other sections give 4 V as the default.'] },
      { id: 'aux_heat', behaviour: [
          'Both coils configured → electric heat is aux reheat. Heating-only → electric heat is secondary (aux) heat, as on the 2-pipe heating side. Cooling-only → electric heat is the primary heat source (see Electric heat PWM).',
          'Auto fan: Fan medium runs whenever the electric heat is on; if medium is not mapped, the lowest mapped speed or Fan enable. Fixed fan speed: relays follow the user speed and the heat follows its own activation rule.',
          'Electric heat and valves are off when the fan is off.'],
        confirm: ['Worked example says it deactivates "2 °F less than heating desired temp" with the same numbers as 2-pipe.'] },
      { id: 'eh_pwm', behaviour: ['Applies when the 4-pipe unit is configured with the cooling coil only.'] },
      'fa_damper', { id: 'dcv_damper', tuners: [['analogOutXAtMinDCVDamper', '2 V'], ['analogOutXAtMaxDCVDamper', '10 V']] }, { id: 'humidity', confirm: ['Humidity behaviour is taken from the CPU profile; the FCU documents only list the outputs.'] },
      { id: 'ui_types', confirm: ['Changeover sensor N/O is mapped 0 = Heating, 1 = Cooling here (opposite of 2-pipe), and changeover is missing from the universal-input option list.'] },
      'condensate', 'door_window', 'key_card', 'priority',
      'default_config'],
  },

  cpu: {
    name: 'CPU (conventional package unit)',
    summary: 'Packaged unit with simple independent cooling and heating stages: up to 2 cooling + 2 heating stages with a single-stage fan, or 1 stage with a 2-speed fan; one analog output for a VFD, valve or modulating cooling/heating. Works as a residential/hotel unit or, with Fan enable mapped, as a commercial unit. Target applications: single-zone staged CAV RTU, single-zone modulating VAV RTU, split units; replacement for 4-wire thermostats (self-powered from the switched load).',
    typicalIO: '4 relays, 1 analog output, 1 universal input; onboard temperature, humidity and occupancy sensing',
    portSets: [{ device: 'MyStat', ports: [['Relay 1 (Y1)', 'Cooling stage 1'], ['Relay 2 (Y2)', 'Fan low speed'], ['Relay 3 (G)', 'Heating stage 1'], ['Relay 4 (W1)', 'Fan high speed'], ['Analog out', 'Cooling'], ['Universal input', 'Key card sensor']],
      options: [['Relays', 'Cooling stage 1, Cooling stage 2, Heating stage 1, Heating stage 2, Fan low speed, Fan high speed, Fan enable, Occupied enable, Humidifier, Dehumidifier, Externally mapped, DCV damper'],
        ['Analog out', 'Cooling, Heating, Linear fan speed, Staged fan, Externally mapped, DCV damper'],
        ['Universal input', 'Airflow temperature, Generic alarm N/O, Generic alarm N/C, Key card sensor, Door/window sensor, 75F wireless door sensor']] }],
    features: [
      'zone_load_pi', 'pi_hold', { id: 'user_intent', behaviour: ['Target min/max inside humidity appear only when a humidifier or dehumidifier is mapped.'] }, 'occupancy',
      { id: 'zone_switchover', behaviour: ['Switch from heating to cooling happens where the cooling loop output becomes > 0 as the temperature keeps rising (and vice versa); until then the previous operation mode is held.'] },
      'cond_modes', 'fan_off',
      'staged_conditioning', 'analog_conditioning',
      { id: 'fan_staging', behaviour: ['HPU/CPU: lower fan relays stay on together with higher ones (stated in the HPU profile).', 'MyStat CPU has 2 fan speeds (low, high): Low on when fan loop > relayActivationHysteresis, off at 0; High on above 50% + H/2, off at ≤ 50% − H/2.'],
        confirm: ['Example text refers to "3 stages" and "Fan stage 3 … 66%" although only low/high are offered.'] },
      { id: 'fan_analog', tuners: [['analogOutXAtMinFan', '2 V'], ['analogOutXAtMaxFan', '10 V'], ['analogOutXAtFanLow', '30%'], ['analogOutXAtFanMedium', '60%'], ['analogOutXAtFanHigh', '100%']] },
      'fan_staged_analog', 'fan_modes', 'fan_application', 'fan_enable',
      { id: 'min_fan_runtime', behaviour: ['Staged fan config: runs at the stage-1 fan speed; linear (analog) fan: last known value in occupied mode; relay fan: last known speed.'] },
      { id: 'analog_recirc', behaviour: ['Staged fan config: Analog at Recirc sets the fan speed when the loops are zero / zone in deadband, so the zone still gets recirculation.'] },
      { id: 'humidity' },
      'ui_types',
      { id: 'door_window', behaviour: ['Title 24: mechanical cooling is shut off and the minimum fan speed runs — analog fan at Analog at Min, staged fan at Analog at Recirc, relay fan at the lowest mapped speed.', 'Up to 2 door/window sensors per unit (including the 75F wireless door sensor); only one key card sensor.'],
        confirm: ['FCU profiles run the analog fan at Analog at Recirc for Title 24; CPU says Analog at Min.'] },
      'key_card',
      { id: 'default_config', confirm: ['Onboard sensing is listed as temperature/humidity/occupancy, while another section mentions onboard CO₂ for DCV.', 'Relay terminal labels differ between tables (G/W1 shown as Fan enable/Heating stage 1 in one, Heating stage 1/Fan high in the default list).'] }],
  },

  hpu: {
    name: 'HPU (heat pump unit)',
    summary: 'A compressor provides both cooling and heating; a reversing valve (changeover relay O/B) decides which. An auxiliary heat source such as an electric element is added for when compressor heating is not enough.',
    typicalIO: 'HyperStat: 6 relays, 3 analog outputs, 2 thermistor inputs, 2 analog inputs; onboard temperature, humidity, CO₂, occupancy, sound and light. MyStat: 4 relays, 1 analog output, 1 universal input',
    portSets: [
      { device: 'HyperStat', ports: [['Relay 1 (Y1)', 'Compressor stage 1'], ['Relay 2 (Y2)', 'Compressor stage 2'], ['Relay 3 (G)', 'Fan low speed'], ['Relay 4 (W1)', 'Aux heating stage 1'], ['Relay 5 (W2)', 'Fan medium speed'], ['Relay 6 (O/B)', 'Changeover, type O (energize in cooling)'],
          ['Analog out 1', 'Compressor speed'], ['Analog out 2', 'Fan speed'], ['Analog out 3', 'DCV damper'], ['Thermistor 1', 'Airflow temperature'], ['Thermistor 2', 'Door/window sensor 1'], ['Analog in 1', 'Key card sensor'], ['Analog in 2', 'Current TX (0–20 A)']],
        options: [['Relays', 'Compressor stage 1, 2, 3, Aux heating stage 1, 2, Fan low, Fan medium, Fan high, Fan enable, Occupied enable, Humidifier, Dehumidifier, Changeover (type O or B), DCV damper'],
          ['Analog outputs', 'Compressor speed, Fan speed, DCV damper'], ['Thermistor 2', 'Door/window sensor 1, External 10K room temperature sensor'],
          ['Analog inputs', 'Current TX (0–10, 0–20, 0–50 A), Key card sensor, Door/window sensor'], ['Other', 'Occupancy sensing enable']] },
      { device: 'MyStat', ports: [['Relay 1', 'Compressor stage 1'], ['Relay 2', 'Aux heating stage'], ['Relay 3', 'Fan low speed'], ['Relay 4', 'O – energize in cooling'], ['Analog out', 'Compressor speed'], ['Universal input', 'Key card sensor']],
        options: [['Relays', 'Compressor stage 1, Compressor stage 2, Aux heating stage, O – energize in cooling, B – energize in heating, Fan low speed, Fan high speed, Fan enable, Occupied enable, Humidifier, Dehumidifier, Externally mapped, DCV damper'],
          ['Analog out', 'Compressor speed, Fan speed, Externally mapped, DCV damper'], ['Universal input', 'Airflow temperature, Generic alarm N/O, Generic alarm N/C, Key card sensor, Door/window sensor']] }],
    features: [
      'zone_load_pi', 'pi_hold', { id: 'user_intent', behaviour: ['Target min/max inside humidity appear only when a humidifier or dehumidifier is mapped.'] }, 'occupancy', 'zone_switchover',
      { id: 'cond_modes', behaviour: ['Change request: with conditioning Off and fan Auto, fan stages still run from the cooling loop (fan loop); a Fan enable relay stays on when occupied and turns on when unoccupied whenever fan loop > 0.'],
        confirm: ['This change request conflicts with "Off: all outputs off".'] },
      'fan_off',
      'compressor_staged', 'compressor_modulating', 'hp_changeover',
      { id: 'fan_staging', behaviour: ['HPU/CPU: lower fan relays stay on together with higher ones (at 100% loop Low, Medium and High are all on), unlike the FCU profiles where only the highest qualifying stage is on.'] },
      { id: 'fan_analog', tuners: [['analogOutXAtMinFan', '2 V'], ['analogOutXAtMaxFan', '10 V'], ['analogOutXAtFanLow', '70%'], ['analogOutXAtFanMedium', '80%'], ['analogOutXAtFanHigh', '100%']],
        confirm: ['Acceptance criteria give 30% / 60% / 100% as the defaults.'] },
      { id: 'fan_modes', behaviour: ['Fixed Medium or High modes also switch on the lower mapped fan relays.'] }, 'fan_enable',
      'aux_heat_2stage',
      { id: 'dcv_damper', tuners: [['analogOutXAtMinDCVDamperPos', '2 V'], ['analogOutXAtMaxDCVDamperPos', '10 V'], ['CO₂ damper opening rate', '10% (0–200%)'], ['CO₂ threshold', '800 ppm (0–2000)'], ['CO₂ target', '1000 ppm (0–2000)']] },
      'dcv_relay', 'humidity',
      { id: 'ui_types', behaviour: ['Thermistor 2 can be a door/window sensor or an external 10K room temperature sensor.', 'Up to 2 door/window sensors per unit, numbered by input; only one key card sensor.'] },
      'door_window', 'key_card',
      'temp_offset', 'output_test',
      { id: 'default_config', confirm: ['Acceptance criteria list different relay defaults (Cooling stage 1/2, Heating stage 1, Fan high on relay 5) and an "Aux heating" analog output option (2–10 V) that is not in the main option list.'] }],
  },

  uv2: {
    name: 'Unit ventilator, 2-pipe with economizer',
    summary: 'Classroom-style unit ventilator (schools, nursing homes, healthcare) bringing conditioned outdoor air into the space: heating, ventilation, mechanical cooling and economizer cooling from one unit. Retrofit on HyperStat Split + connect module replacing 2-wire unit controllers. Typical UVs have an outdoor-air damper, 1–3 fan stages and a modulating water valve; supply air temperature is controlled by face & bypass damper or by a modulating valve. Outside-air optimization (economizer, DCV, MAT safety, pre-purge) can be switched off to run as a plain 2-pipe unit. Markets: US & Canada.',
    typicalIO: 'HyperStat Split + connect module: 8 relays, 4 analog outputs, 8 universal inputs, sensor bus (3 addresses); onboard temperature, humidity, CO₂, PM2.5',
    portSets: [{ device: 'HyperStat Split', ports: [['Sensor bus address 0', 'Supply air temperature & humidity, filter monitor'], ['Sensor bus address 1', 'Mixed air temperature & humidity'], ['Sensor bus address 2', 'Outside air temperature & humidity'],
        ['Relay 1', 'Fan medium speed'], ['Relay 2', 'Fan high speed'], ['Relay 3', 'Fan low speed – ventilation'], ['Relay 4', 'Aux heating stage 1'], ['Relay 5', 'Aux heating stage 2'], ['Relay 6', 'Water valve'], ['Relay 7', 'Occupied enable'], ['Relay 8', 'Fan enable'],
        ['Analog out 1', 'Fan speed'], ['Analog out 2', 'Face & bypass damper'], ['Analog out 3', 'Outside air optimization damper'], ['Analog out 4', 'DCV modulating damper'],
        ['Universal input 1', 'Supply water temperature (mandatory)'], ['Universal input 2', 'Supply air temperature'], ['Universal input 3', 'Mixed air temperature'], ['Universal input 4', 'Outside air temperature'],
        ['Universal input 5', 'Current TX (0–50 A)'], ['Universal input 6', 'Condensate overflow N/C'], ['Universal input 7', 'Filter clogged N/O'], ['Universal input 8', 'Generic alarm N/O']],
      options: [['Relays', 'Fan low speed – ventilation, Fan low, Fan medium, Fan high, Aux heating stage 1, Aux heating stage 2, Water valve, Fan enable, Occupied enable, F&B damper, DCV damper, Humidifier, Dehumidifier, Externally mapped'],
        ['Analog outputs', 'Water modulating valve, Fan speed, Face & bypass damper, OA optimization damper, DCV damper, Externally mapped'],
        ['Universal inputs', 'Supply air, supply water, mixed air, outside air temperature; CO₂; filter status N/O & N/C; condensate overflow N/O & N/C; door/window Title 24 N/O & N/C; door/window N/O & N/C; key card N/O & N/C; generic alarm N/O & N/C; voltage input; thermistor input; generic 1–100 kΩ; current TX 0–10/20/30/50/60/100/120/150/200 A; emergency shutoff N/O & N/C; fan run status N/O & N/C; outside air damper feedback; fire alarm status N/O & N/C']] }],
    features: [
      'zone_load_pi', 'pi_hold', { id: 'user_intent', behaviour: ['Target min/max inside humidity appear only when a humidifier or dehumidifier is mapped.'] }, 'occupancy',
      { id: 'zone_switchover', behaviour: ['Switch happens where the opposite loop output becomes > 0; until then the previous operation mode is held.'] },
      { id: 'cond_modes', behaviour: [
          'Water valve / face position only when the supply water matches the demand (chilled water + cooling demand, hot water + heating demand); otherwise the valve is closed/at minimum, the face & bypass damper fully bypassed and the fan off or at minimum (low-ventilation at low).',
          'Heat only with chilled water: heating comes from aux heat; cool only: aux heat never runs.',
          'Economizer runs only with cooling demand in Auto or Cool only; DCV, MAT safety and condensate override always run.',
          'Condensate overflow or conditioning Off: all relays off, all analog outputs off/minimum.'] },
      { id: 'fan_off', behaviour: ['Fan Off: water valve and fan relays off, analog outputs at minimum.'] },
      'sat_control', 'fb_damper', 'sa_tempering',
      { id: 'water_mode_detect', behaviour: ['Without a hard-wired or communicated supply water temperature, the unit runs heating only and assumes hot water; no sampling.'], tuners: [] },
      { id: 'valve_onoff', behaviour: ['Uses standaloneRelayActivationHysteresis.'] },
      { id: 'valve_modulating', tuners: [['analogOutXAtMinWaterValve', '2 V'], ['analogOutXAtMaxWaterValve', '10 V']] },
      { id: 'water_sampling', confirm: [] },
      { id: 'fan_staging', behaviour: ['Only one fan relay is on at a time. Fan low and Fan low-ventilation cannot both be mapped.'] },
      { id: 'fan_analog', tuners: [['analogOutXAtMinFan', '2 V'], ['analogOutXAtMaxFan', '10 V'], ['analogOutXAtFanLow', '30%'], ['analogOutXAtFanMedium', '60%'], ['analogOutXAtFanHigh', '100%']] },
      'fan_modes', 'fan_enable',
      { id: 'aux_heat_2stage', confirm: ['UV text says reheat is used only in cooling mode, while heat-only with chilled water uses aux heat for heating.', 'Fan behaviour while aux heat runs is not described for the UV.'] },
      'economizer', 'oa_min_position', 'dcv_oa', 'mat_safety', 'prepurge',
      { id: 'dcv_damper', tuners: [['analogOutXAtMinDCVDamper', '2 V'], ['analogOutXAtMaxDCVDamper', '10 V']] },
      { id: 'humidity', behaviour: ['Humidification is locked out when the fan is off or duct humidity exceeds the high limit.'] },
      { id: 'ui_types', behaviour: ['Adds voltage input (0–10 V), thermistor input (ohms), generic 1–100 kΩ, current TX up to 200 A, emergency shutoff, fan run status, fire alarm status, outside-air damper feedback, filter status and condensate pump failure — boolean inputs show OK/Replace, OK/Drain or Normal/Fault.'],
        confirm: ['Universal input 8 (generic alarm) is described with the filter text.'] },
      { id: 'condensate', behaviour: ['Unit ventilator: overflow puts the whole unit into conditioning Off (all relays off, analogs at minimum), updates the status and raises an alert to all peripherals.'] },
      'filter_status', 'emergency_shutoff',
      { id: 'door_window', behaviour: ['Title 24 type keeps mechanical ventilation and runs the fan per Title 24; the non-Title 24 type resets all loops (fan, heating, cooling). Each shows as its own schedule state.'],
        confirm: ['Resetting loops conflicts with "Keep PI loops when outputs are forced off".'] },
      'key_card', 'multi_module', 'failsafe_settings', 'sensor_bus', 'display_settings',
      { id: 'default_config', behaviour: ['Outside-air optimization is on by default; turning it off hides economizer, DCV-on-OA, pre-purge and the OA damper output option. Enabling it requires mixed air and outside air sensors and an OA damper.'] }],
  },

  uv4: {
    name: 'Unit ventilator, 4-pipe with economizer',
    summary: 'Unit ventilator with separate heating and cooling coils (hot and chilled water), retrofitted on HyperStat Split + connect module. Supply air temperature via face & bypass damper with 2-position heating and cooling valves, or via modulating (or 2-position) heating and cooling valves. Outside-air optimization adds economizer, DCV, MAT safety and pre-purge. Markets: US & Canada.',
    typicalIO: 'HyperStat Split + connect module: 8 relays, 4 analog outputs, 8 universal inputs, sensor bus (addresses 0–2; CO₂ on address 3 not yet available)',
    portSets: [{ device: 'HyperStat Split', ports: [['Sensor bus address 0', 'Supply air temperature & humidity, filter monitor'], ['Sensor bus address 1', 'Mixed air temperature & humidity'], ['Sensor bus address 2', 'Outside air temperature & humidity'], ['Sensor bus address 3', 'CO₂ (not available in 4P UV yet)'],
        ['Relay 1', 'Fan medium speed'], ['Relay 2', 'Fan high speed'], ['Relay 3', 'Fan low speed – ventilation'], ['Relay 4', 'Heating water valve'], ['Relay 5', 'Aux heating stage 1'], ['Relay 6', 'Cooling water valve'], ['Relay 7', 'Occupied enable'], ['Relay 8', 'Fan enable'],
        ['Analog out 1', 'Fan speed'], ['Analog out 2', 'Face & bypass damper'], ['Analog out 3', 'Outside air optimization damper'], ['Analog out 4', 'DCV modulating damper'],
        ['Universal input 1', 'Supply water temperature'], ['Universal input 2', 'Supply air temperature'], ['Universal input 3', 'Mixed air temperature'], ['Universal input 4', 'Outside air temperature'],
        ['Universal input 5', 'Current TX (0–50 A)'], ['Universal input 6', 'Condensate overflow N/C'], ['Universal input 7', 'Filter clogged N/O'], ['Universal input 8', 'Generic alarm N/O']],
      options: [['Relays', 'Fan low speed – ventilation, Fan low, Fan medium, Fan high, Aux heating stage 1, Aux heating stage 2, Cooling water valve, Heating water valve, Fan enable, Occupied enable, F&B damper, DCV damper, Humidifier, Dehumidifier, Externally mapped'],
        ['Analog outputs', 'Cooling modulating valve, Heating modulating valve, Face & bypass damper, Fan speed, OA optimization damper, DCV damper, Externally mapped'],
        ['Universal inputs', 'Supply air, chilled water supply, hot water supply, mixed air, outside air temperature; CO₂; filter status N/O & N/C; condensate overflow N/O & N/C; door/window Title 24 N/O & N/C; door/window N/O & N/C; key card N/O & N/C; generic alarm N/O & N/C; voltage input; thermistor input; generic 1–100 kΩ; current TX 0–10/20/30/50/60/100/120/150/200 A; emergency shutoff N/O & N/C; fan run status N/O & N/C; outside air damper feedback; fire alarm status N/O & N/C']] }],
    features: [
      'zone_load_pi', 'pi_hold', { id: 'user_intent', behaviour: ['Target min/max inside humidity appear only when a humidifier or dehumidifier is mapped.'] }, 'occupancy',
      { id: 'zone_switchover', behaviour: ['Switch happens where the opposite loop output becomes > 0; until then the previous operation mode is held.'] },
      { id: 'cond_modes', behaviour: [
          'Modes offered follow the mapping: heating + cooling valves (with or without aux) → Auto/Heat/Cool/Off; cooling valve + aux → Auto/Heat/Cool/Off; heating valve only or aux only → Heat/Off; cooling valve only → Cool/Off; nothing → Off.',
          'Valve opens only when the demand matches the available water (chilled water + cooling, hot water + heating); otherwise valves closed/at minimum, face & bypass fully bypassed, fan off or at minimum (low-ventilation at low).',
          'Heat only with only chilled water: heating from aux heat. Cool only: aux heat never runs; with heating load and the heating valve open, only the heating valve switches off and F&B/fan go off or to minimum.',
          'Economizer only with cooling demand in Auto or Cool only; DCV, MAT safety and condensate override always run.'],
        confirm: ['Cool-only case (b) still refers to "Th2 is less than 65F" from the 2-pipe text.'] },
      { id: 'fan_off', behaviour: ['Fan Off: water valve and fan relays off, analog outputs at minimum.'] },
      'sat_control', 'fb_damper',
      { id: 'sa_tempering', behaviour: [
          'Heating valve follows the SA tempering loop: relay on when the loop > relayActivationHysteresis; analog between analogOutXAtMinHeatingWaterValve and …Max.',
          'Zone load wins: with cooling load, neither valve is driven by tempering; with heating load, zone heating takes priority. Not active in Cool only.',
          'Analog fan runs at Analog at Recirc while tempering; after conditioning the F&B damper holds its position for minFanRuntimePostConditioning.'],
        confirm: ['4P UV says tempering works when CO₂ is above the threshold and DCV is active; 2P UV says CO₂ below threshold and DCV loop 0.'] },
      { id: 'valve_onoff', name: 'Cooling and heating valves on/off (relay)', behaviour: ['Cooling valve follows the cooling loop, heating valve the heating loop; uses standaloneRelayActivationHysteresis.'] },
      { id: 'valve_modulating', name: 'Modulating cooling and heating valves (analog)', behaviour: ['Cooling valve signal follows the cooling loop; heating valve signal follows the heating loop.'],
        tuners: [['analogOutXAtMinCoolingValve', '2 V'], ['analogOutXAtMaxCoolingValve', '10 V'], ['analogOutXAtMinHeatingValve', '2 V'], ['analogOutXAtMaxHeatingValve', '10 V']] },
      { id: 'fan_staging', behaviour: ['Only one fan relay is energized at a time. Fan low and Fan low-ventilation cannot both be mapped.'] },
      { id: 'fan_analog', tuners: [['analogOutXAtMinFan', '2 V'], ['analogOutXAtMaxFan', '10 V'], ['analogOutXAtFanLow', '30%'], ['analogOutXAtFanMedium', '60%'], ['analogOutXAtFanHigh', '100%']] },
      { id: 'fan_modes', behaviour: ['Unoccupied: fan relays operate as in Auto.'] }, 'fan_enable',
      { id: 'min_fan_runtime', behaviour: ['Applies when conditioning drops to 0, on the occupied → unoccupied transition or from load to deadband within occupied. The stage-down timer starts only after the minimum fan run time.'] },
      { id: 'aux_heat_2stage', behaviour: ['UV: only one fan relay is energized — aux stage 1 runs Fan medium (or Low if Medium not mapped), stage 2 runs Fan high.'],
        confirm: ['Text says reheat is used only in cooling mode, while heat-only with chilled water uses aux heat for heating.'] },
      'economizer',
      { id: 'oa_min_position', behaviour: ['Staged fan with economizer active: the stage-1 analog value is used for fan control.'] },
      'dcv_oa',
      { id: 'mat_safety', behaviour: ['Applies only to the OA modulating damper (analog) and OA damper (relay).'] },
      'prepurge',
      { id: 'dcv_damper', tuners: [['analogOutXAtMinDCVDamper', '2 V'], ['analogOutXAtMaxDCVDamper', '10 V']] },
      'humidity',
      { id: 'ui_types', behaviour: [
          'Adds chilled water and hot water supply temperatures, voltage input, thermistor input, generic 1–100 kΩ, current TX up to 200 A, emergency shutoff, fan run status, fire alarm status, outside-air damper feedback, filter status and condensate overflow.',
          'HyperStat Split input map (CCU → firmware type) also lists building and duct static pressure (0–1/2/10 in.WC), discharge air temperature, discharge/exhaust fan run, trip and auto/manual status, and high/low differential pressure switches; current TX 0–30/60/100/120/150/200 A and pressure sensors are sent to firmware as generic voltage, status contacts as generic resistance.'],
        confirm: ['Firmware types for fire alarm N/C, door/window N/O (both types), key card N/O & N/C and supply water temperature are "to be filled in".', 'Universal input 8 (generic alarm) is described with the filter text.'] },
      { id: 'condensate', behaviour: ['4P UV: overflow switches all relays off and keeps analog outputs at minimum; status updated.'] },
      'filter_status', 'emergency_shutoff',
      { id: 'door_window', behaviour: ['Title 24 type keeps mechanical ventilation; the non-Title 24 type resets all loops.'], confirm: ['Resetting loops conflicts with "Keep PI loops when outputs are forced off".'] },
      'key_card', 'multi_module',
      { id: 'failsafe_settings', confirm: ['4P UV marks most of the settings list with "?" (OA minimum positions, DCV, economizer); MAT, condensate override and SAT control mode "should be there"; pre-purge optional.'] },
      { id: 'sensor_bus', behaviour: ['Address 3 (CO₂) is not used in 4P UV; to be added later for all Split profiles.'] },
      { id: 'display_settings', behaviour: ['Also VOC on the home screen. 4P UV deviations: no space/desired temperature display and no PIN lock (default disabled) — planned for 2P UV.'] },
      { id: 'default_config', behaviour: ['Outside-air optimization enabling requires mixed air and outside air sensors and an OA damper; F&B vs modulating-valve choice restricts analog options only.'],
        confirm: ['Relay 7 default is Occupied enable here; the 2-pipe UV document listed Aux heating stage 2 for the 4P UV relay 7.'] }],
  },
};

/* Resolve a profile's feature entry: shared feature + profile-specific additions. */
function profileFeature(entry) {
  const e = typeof entry === 'string' ? { id: entry } : entry;
  const base = FEATURES[e.id];
  return {
    id: e.id, name: e.name || base.name, group: base.group,
    behaviour: [...(base.behaviour || []), ...(e.behaviour || [])],
    tuners: e.tuners ? [...(base.tuners || []), ...e.tuners] : (base.tuners || []),
    confirm: [...(base.confirm || []), ...(e.confirm || [])],
  };
}

/* All features of a profile, resolved and ordered by FEATURE_GROUPS (stable within a group). */
function profileFeatures(pid) {
  return PROFILES[pid].features.map(profileFeature)
    .map((f, i) => ({ f, i })).sort((a, b) => FEATURE_GROUPS.indexOf(a.f.group) - FEATURE_GROUPS.indexOf(b.f.group) || a.i - b.i).map(x => x.f);
}

/* Shared form definition: inlined into both the page and the Worker by build.mjs.
   Edit questions here only. */
const O = (...pairs) => pairs.map(p => Array.isArray(p) ? {v:p[0], l:p[1]} : {v:p, l:p});

const SECTIONS = [
  { id:'overview', core:true, title:'Overview', desc:'What is being asked for, and why.', fields:[
    { key:'overview.title', label:'Requirement / product name', type:'text', wide:true, hint:'Working name is fine.' },
    { key:'overview.requested_by', label:'Requested by', type:'text' },
    { key:'overview.date_needed', label:'Needed by', type:'text', hint:'Date or quarter, e.g. 2027-Q3.' },
    { key:'overview.product_type', label:'Product type', type:'select', options:O(['thermostat','Thermostat'],['sensor','Sensor'],['controller','Controller'],['io_module','I/O expansion module'],['gateway','Gateway'],['tablet','Tablet / touch panel'],['other','Other']) },
    { key:'overview.product_type_other', label:'Describe product type', type:'text', showIf:{k:'overview.product_type', eq:'other'} },
    { key:'overview.users', label:'Primary users', type:'text', hint:'e.g. installers, facility managers' },
    { key:'overview.kind', label:'Type of request', type:'select', options:O(['new','New product'],['variant','Variant of an existing product'],['firmware_only','New firmware / profile on existing hardware'],['tbd','Not sure yet']) },
    { key:'overview.base_family', label:'Existing product it builds on', type:'select', options:'@families', showIf:{k:'overview.kind', in:['variant','firmware_only']} },
    { key:'overview.regions', label:'Target regions', type:'multi', wide:true, options:O(['na','North America'],['eu','Europe'],['uk','UK'],['in','India'],['mea','Middle East & Africa'],['apac','Asia Pacific'],['latam','Latin America']) },
    { key:'overview.volume', label:'Expected annual volume', type:'number', unit:'units' },
  ]},

  { id:'why', core:true, title:'Why', prose:true, desc:'The reason for this product.', fields:[
    { key:'why.text', label:'Why', type:'textarea', wide:true, rows:7,
      hint:'Customer problem and who has it; what exists today and why it does not fit (cost, power, wiring, features); target markets and applications; business opportunity.' },
  ]},

  { id:'what', core:true, title:'What', prose:true, desc:'What the product will do.', fields:[
    { key:'what.text', label:'What', type:'textarea', wide:true, rows:7,
      hint:'What the product is and controls; key capabilities and I/O in a sentence or two; supported equipment / configurations; typical applications.' },
  ]},

  { id:'io', when:'the product itself switches or measures field wiring (relays, analog, universal or digital points)', title:'Hardware I/O', desc:'Field wiring points per device. Zeros are left out of the document.', fields:[
    { key:'io.relays', label:'Relay outputs', type:'number', unit:'qty' },
    { key:'io.relay_rating', label:'Relay rating', type:'text', hint:'e.g. 2 A @ 24 VAC', showIf:{k:'io.relays', gt:0} },
    { key:'io.analog_outputs', label:'Analog outputs', type:'number', unit:'qty' },
    { key:'io.ao_types', label:'Analog output signal types', type:'multi', options:O(['0-10v','0–10 V'],['2-10v','2–10 V'],['4-20ma','4–20 mA'],['pwm','PWM']), showIf:{k:'io.analog_outputs', gt:0} },
    { key:'io.analog_inputs', label:'Analog inputs', type:'number', unit:'qty' },
    { key:'io.ai_types', label:'Analog input signal types', type:'multi', options:O(['0-10v','0–10 V'],['4-20ma','4–20 mA'],['thermistor','Thermistor'],['rtd','RTD']), showIf:{k:'io.analog_inputs', gt:0} },
    { key:'io.universal_inputs', label:'Universal inputs', type:'number', unit:'qty' },
    { key:'io.ui_types', label:'Universal input combinations supported', type:'multi', options:O(['thermistor_10k','10K thermistor'],['0-10v','0–10 V'],['4-20ma','4–20 mA'],['dry_contact','Dry contact'],['pulse','Pulse / counter'],['resistance','Resistance']), showIf:{k:'io.universal_inputs', gt:0} },
    { key:'io.digital_inputs', label:'Digital / binary inputs', type:'number', unit:'qty' },
    { key:'io.other', label:'Other I/O or notes', type:'textarea', wide:true },
  ]},

  { id:'sensing', when:'the product has built-in sensors or must support remote ones', title:'On-board sensing', desc:'Sensors built into the device.', fields:[
    { key:'sensing.onboard', label:'On-board sensors', type:'multi', wide:true, options:O(['temp','Temperature'],['humidity','Humidity'],['co2','CO₂'],['voc','VOC'],['pm','PM2.5'],['pir','PIR / occupancy'],['light','Ambient light'],['sound','Sound'],['pressure','Pressure']) },
    { key:'sensing.external', label:'External / remote sensors to support', type:'textarea', wide:true },
  ]},

  { id:'comms', when:'the product has any wired or wireless interface', title:'Connectivity', desc:'Pick interfaces first; protocol questions open under each one.', fields:[
    { key:'comms.interfaces', label:'Communication interfaces', type:'multi', wide:true, options:O(['rs485','RS-485'],['ethernet','Ethernet'],['rf','RF'],['ble','Bluetooth LE'],['nfc','NFC'],['wifi','Wi-Fi'],['usb','USB'],['other','Other']) },

    { key:'comms.rs485.ports', label:'RS-485 · number of ports', type:'number', sub:true, showIf:{k:'comms.interfaces', has:'rs485'} },
    { key:'comms.rs485.protocols', label:'RS-485 · protocols', type:'multi', sub:true, options:O(['modbus_rtu','Modbus RTU'],['bacnet_mstp','BACnet MS/TP'],['other','Other']), showIf:{k:'comms.interfaces', has:'rs485'} },
    { key:'comms.rs485.modbus_role', label:'Modbus RTU · role', type:'select', sub:true, options:O(['client','Client (master)'],['server','Server (slave)'],['both','Both']), showIf:[{k:'comms.interfaces', has:'rs485'},{k:'comms.rs485.protocols', has:'modbus_rtu'}] },
    { key:'comms.rs485.other', label:'RS-485 · other protocol', type:'text', sub:true, showIf:[{k:'comms.interfaces', has:'rs485'},{k:'comms.rs485.protocols', has:'other'}] },

    { key:'comms.ethernet.protocols', label:'Ethernet · protocols', type:'multi', sub:true, options:O(['modbus_tcp','Modbus TCP/IP'],['bacnet_ip','BACnet/IP'],['bacnet_sc','BACnet/SC (secure)'],['other','Other']), showIf:{k:'comms.interfaces', has:'ethernet'} },
    { key:'comms.ethernet.ports', label:'Ethernet · number of ports', type:'number', sub:true, showIf:{k:'comms.interfaces', has:'ethernet'} },
    { key:'comms.ethernet.other', label:'Ethernet · other protocol', type:'text', sub:true, showIf:[{k:'comms.interfaces', has:'ethernet'},{k:'comms.ethernet.protocols', has:'other'}] },

    { key:'comms.rf.links', label:'RF · connects to', type:'multi', sub:true, options:O(['ccu','CCU'],['peer','Other field devices'],['sensors','Wireless sensors'],['tbd','TBD']), showIf:{k:'comms.interfaces', has:'rf'} },
    { key:'comms.rf.notes', label:'RF · band / stack notes', type:'text', sub:true, showIf:{k:'comms.interfaces', has:'rf'} },

    { key:'comms.ble.uses', label:'BLE · used for', type:'multi', sub:true, options:O(['commissioning','Commissioning / setup app'],['config','Configuration'],['ota','Firmware update (OTA)'],['sensor','Sensor link'],['external','Interface to external systems']), showIf:{k:'comms.interfaces', has:'ble'} },
    { key:'comms.ble.encryption', label:'BLE · encrypted link to the outside world?', type:'ynt', sub:true, showIf:{k:'comms.interfaces', has:'ble'} },
    { key:'comms.ble.version', label:'BLE · minimum version', type:'text', sub:true, hint:'e.g. 5.0 or later', showIf:{k:'comms.interfaces', has:'ble'} },

    { key:'comms.nfc.uses', label:'NFC · used for', type:'multi', sub:true, options:O(['commissioning','Commissioning / setup'],['config','Configuration'],['identify','Tap to identify']), showIf:{k:'comms.interfaces', has:'nfc'} },

    { key:'comms.wifi.protocols', label:'Wi-Fi · protocols', type:'multi', sub:true, options:O(['modbus_tcp','Modbus TCP/IP'],['bacnet_ip','BACnet/IP'],['bacnet_sc','BACnet/SC (secure)'],['mqtt','MQTT'],['other','Other']), showIf:{k:'comms.interfaces', has:'wifi'} },
    { key:'comms.wifi.version', label:'Wi-Fi · minimum standard', type:'text', sub:true, hint:'e.g. Wi-Fi 5 or later', showIf:{k:'comms.interfaces', has:'wifi'} },

    { key:'comms.usb.uses', label:'USB · used for', type:'multi', sub:true, options:O(['service','Service / debug'],['ota','Firmware update'],['power','Power'],['peripherals','Peripherals / accessories']), showIf:{k:'comms.interfaces', has:'usb'} },
    { key:'comms.usb.ports', label:'USB · number of ports', type:'number', sub:true, showIf:{k:'comms.interfaces', has:'usb'} },
    { key:'comms.other', label:'Other interface', type:'text', sub:true, showIf:{k:'comms.interfaces', has:'other'} },
    { key:'comms.external', label:'Interfaces provided by another board or dock', type:'text', wide:true, hint:'Pick only interfaces on this product above. Name here any that a separate board or dock provides.' },
  ]},

  { id:'compute', when:'processor, performance, memory or storage targets matter', title:'Compute & memory', desc:'', fields:[
    { key:'plat.performance', label:'Performance target', type:'text', hint:'e.g. on par with an existing product' },
    { key:'plat.ram', label:'Minimum RAM', type:'number', unit:'GB' },
    { key:'plat.storage', label:'Minimum storage', type:'number', unit:'GB' },
  ]},

  { id:'platform', when:'the operating system, its version or third-party apps matter', title:'Software platform', desc:'', fields:[
    { key:'plat.os', label:'Operating system', type:'select', options:O(['firmware','Embedded firmware'],['android','Android'],['linux','Linux'],['other','Other'],['tbd','TBD']) },
    { key:'plat.os_version', label:'OS version and updates', type:'text', hint:'e.g. Android 12 or later, upgradeable', showIf:{k:'plat.os', in:['android','linux','other','tbd']} },
    { key:'plat.sdk', label:'Third-party apps / SDK support?', type:'ynt', showIf:{k:'plat.os', in:['android','linux','other','tbd']} },
    { key:'plat.sdk_notes', label:'What should the SDK allow?', type:'textarea', wide:true, showIf:[{k:'plat.os', in:['android','linux','other','tbd']},{k:'plat.sdk', eq:'yes'}] },
  ]},

  { id:'display', when:'someone sees, touches, hears or operates the product: screen, LEDs, buttons, touch, camera, speaker', title:'User interface', desc:'How people use the device.', fields:[
    { group:'Display', key:'ui.display', label:'Display type', type:'select', options:O(['none','None'],['led','LED indicators only'],['segment','Segment LCD'],['tft','TFT LCD'],['oled','OLED'],['epaper','E-paper'],['tbd','TBD']) },
    { group:'Display', key:'ui.size', label:'Preferred display size', type:'number', unit:'inches', showIf:{k:'ui.display', in:['segment','tft','oled','epaper']} },
    { group:'Display', key:'ui.orientation', label:'Orientation', type:'select', options:O(['portrait','Portrait'],['landscape','Landscape'],['square','Square / round'],['tbd','TBD']), showIf:{k:'ui.display', in:['segment','tft','oled','epaper']} },
    { group:'Display', key:'ui.resolution', label:'Display resolution', type:'text', hint:'e.g. 800p, 1280 × 800', showIf:{k:'ui.display', in:['tft','oled']} },
    { group:'Display', key:'ui.notes', label:'Screen / UX notes', type:'textarea', wide:true, hint:'Key screens, branding, languages, units.' },
    { group:'Touch & controls', key:'ui.input', label:'User input', type:'multi', options:O(['touchscreen','Touchscreen'],['cap_buttons','Capacitive buttons'],['buttons','Physical buttons'],['knob','Rotary knob'],['none','None']) },
    { group:'Touch & controls', key:'ui.touch', label:'Touch', type:'text', hint:'e.g. capacitive, multi-touch, usable with gloves', showIf:{k:'ui.input', has:'touchscreen'} },
    { group:'Camera & audio', key:'ui.camera', label:'Camera', type:'text', hint:'Minimum needed, or "none"' },
    { group:'Camera & audio', key:'ui.audio', label:'Speaker / microphone', type:'text', hint:'e.g. stereo speaker, no microphone' },
  ]},

  { id:'power', when:'there is hardware: line voltage, 24 V, 12 V, PoE, USB, battery or any other source', title:'Power', desc:'Every way the product is powered. Battery questions open when Battery is picked.', fields:[
    { key:'io.power', label:'Power source', type:'multi', wide:true, options:O(['24vac','24 VAC'],['24vdc','24 VDC'],['12vdc','12 VDC'],['line','Line voltage'],['poe','PoE'],['usb','USB / USB-C'],['battery','Battery'],['other','Other']) },
    { key:'io.power_other', label:'Describe the power source', type:'text', showIf:{k:'io.power', has:'other'} },
    { key:'io.power_details', label:'Power requirements', type:'text', wide:true, hint:'Voltage range, consumption limit, backup behaviour' },
    { key:'plat.battery_capacity', label:'Minimum battery capacity', type:'number', unit:'mAh', showIf:{k:'io.power', has:'battery'} },
    { key:'plat.battery_runtime', label:'Battery runtime target', type:'number', unit:'hours', showIf:{k:'io.power', has:'battery'} },
  ]},

  { id:'environment', when:'temperature, humidity or ingress protection limits apply', title:'Environment', desc:'', fields:[
    { key:'plat.temp_operating', label:'Operating temperature', type:'text', hint:'e.g. 0 to 60 °C' },
    { key:'plat.temp_storage', label:'Storage temperature', type:'text', hint:'e.g. -20 to 70 °C' },
    { key:'plat.humidity', label:'Humidity', type:'text', hint:'e.g. up to 95% RH, non-condensing' },
    { key:'mech.ip', label:'Ingress protection', type:'text', hint:'e.g. IP20, IP54' },
  ]},

  { id:'mech', when:'there is hardware with an enclosure, plastics, mounting or size to define', title:'Form factor & mechanical', desc:'Reuse existing plastics where possible.', fields:[
    { key:'mech.reuse', label:'Reuse an existing product family\'s plastics?', type:'ynt' },
    { key:'mech.family', label:'Product family to reuse', type:'select', options:'@families', showIf:{k:'mech.reuse', eq:'yes'} },
    { key:'mech.enclosure', label:'Describe enclosure requirements', type:'textarea', wide:true, hint:'Size, shape, look — anything known so far.', showIf:{k:'mech.reuse', in:['no','tbd']} },
    { key:'mech.mounting', label:'Mounting', type:'multi', wide:true, options:O(['wall_box','Wall (back box)'],['wall_surface','Wall (surface)'],['din','DIN rail'],['duct','Duct'],['ceiling','Ceiling'],['panel','Panel / enclosure'],['other','Other']) },
    { key:'mech.mounting_other', label:'Describe the mounting', type:'text', wide:true, hint:'e.g. on the wall, using an existing dock', showIf:{k:'mech.mounting', has:'other'} },
    { key:'mech.dimensions', label:'Max dimensions', type:'text', hint:'W × H × D mm' },
    { key:'mech.cad', label:'Mechanical / CAD file link', type:'text', wide:true, hint:'Link to the mechanical model, used later for the visual mock-up.' },
  ]},

  { id:'cert', when:'approvals or compliance are known or need assessing', title:'Certification & compliance', desc:'', fields:[
    { key:'cert.list', label:'Certifications required', type:'multi', wide:true, options:O(['ul','UL'],['fcc','FCC'],['ic','ISED (Canada)'],['ce','CE'],['red','EU RED'],['ukca','UKCA'],['btl','BTL (BACnet)'],['rohs','RoHS'],['reach','REACH'],['bis','BIS (India)'],['tbd','TBD']) },
    { key:'cert.assess', label:'To be assessed (not confirmed yet)', type:'text', wide:true, hint:'Certifications that engineering or compliance still has to confirm.' },
    { key:'cert.other', label:'Other certifications / standards', type:'text', wide:true },
  ]},

  { id:'firmware', when:'the product runs HVAC control profiles or has operating modes to define', title:'Operation & control profiles', desc:'Hardware and firmware are captured together in this one sheet.', fields:[
    { key:'fw.operation', label:'Operating mode', type:'multi', wide:true, options:O(['standalone','Standalone application'],['ccu','Connected to CCU'],['failsafe','Failsafe-only standalone (when CCU is lost)'],['bms','Integrated with BMS']) },
    { key:'fw.profiles', label:'Profiles to support', type:'multi', wide:true, options:O(['2pipe','2-pipe FCU'],['4pipe','4-pipe FCU'],['cpu','Conventional package unit'],['hpu','Heat pump unit'],['uv2','Unit ventilator 2-pipe (economizer)'],['uv4','Unit ventilator 4-pipe (economizer)'],['vav','VAV'],['monitor','Monitoring only'],['other','Other'],['none','Not applicable']) },
    { key:'fw.profiles_other', label:'Other profiles', type:'text', wide:true, showIf:{k:'fw.profiles', has:'other'} },
    { key:'fw.profile_std', label:'Standard profiles, or exceptions needed?', type:'select', options:O(['standard','Standard as-is'],['exceptions','Exceptions needed'],['tbd','TBD']), showIf:{k:'fw.profiles', lacks:'none'} },
    { key:'fw.profile_exceptions', label:'Describe the exceptions', type:'textarea', wide:true, showIf:[{k:'fw.profiles', lacks:'none'},{k:'fw.profile_std', eq:'exceptions'}] },
  ]},

  { id:'features', when:'product capabilities such as scheduling or low-code matter', title:'Features', desc:'Yes/no for each capability. Add more rows below as features are agreed.', fields:[
    { key:'feat.scheduling', label:'Scheduling', type:'multi', wide:true, options:O(['none','Not needed'],['standalone','Standalone (on device)'],['ccu','Via CCU'],['bacnet','Via BACnet']) },
    { key:'feat.lowcode', label:'Low-code (Site Sequencer) support', type:'ynt' },
    { key:'feat.lowcode_notes', label:'Low-code notes', type:'text', showIf:{k:'feat.lowcode', eq:'yes'} },
    { key:'feat.custom', label:'Additional features', type:'features', wide:true, hint:'Name each capability and whether it is required.' },
  ]},

  { id:'updates', when:'software or firmware in the field needs updating, or there are security requirements', title:'Software updates & security', desc:'', fields:[
    { key:'feat.ota', label:'Firmware update (OTA)', type:'multi', wide:true, options:O(['none','Not needed'],['rf','Via RF'],['ble','Via Bluetooth'],['ip','Via Ethernet / IP'],['usb','Via USB / local']) },
    { key:'upd.rollout', label:'Rollout and recovery', type:'text', wide:true, hint:'e.g. staged rollout, roll back if an update fails' },
    { key:'upd.support', label:'Update support period', type:'text', hint:'e.g. 5 years of security updates' },
    { key:'upd.security', label:'Security requirements', type:'textarea', wide:true, hint:'e.g. signed updates, secure boot, encrypted storage' },
  ]},

  { id:'variants', when:'there are optional versions, docks or add-ons', title:'Variants & accessories', desc:'', fields:[
    { key:'var.options', label:'Variants', type:'textarea', wide:true, hint:'Optional versions, one per line, e.g. with cellular' },
    { key:'var.accessories', label:'Accessories', type:'textarea', wide:true, hint:'Docks, mounts and add-ons, one per line' },
  ]},

  { id:'cost', when:'cost targets are known', title:'Cost', desc:'', fields:[
    { key:'overview.target_cost', label:'Target BOM cost', type:'number', unit:'USD' },
    { key:'overview.landed_cost', label:'Target landed cost', type:'number', unit:'USD' },
  ]},

  { id:'mockup', when:'the user wants a visual mock-up', title:'Visual mock-up', phase:'Preview later phase', desc:'Captured now; a rendered virtual product from this spec plus the mechanical file comes in a later phase.', fields:[
    { key:'mock.wanted', label:'Generate a visual mock-up from this spec?', type:'ynt' },
    { key:'mock.refs', label:'Reference images / links', type:'textarea', wide:true },
  ]},

  { id:'boq', when:'the user wants a cost estimate from the BOQ', title:'BOQ & cost estimate', phase:'Costing later phase', desc:'Once the BOQ list is loaded, the tool will estimate cost and list the parts each requirement pulls in.', fields:[
    { key:'boq.wanted', label:'Estimate cost from the BOQ?', type:'ynt' },
    { key:'boq.detail', label:'Level of detail', type:'select', options:O(['summary','Summary (approx. cost + key parts)'],['detailed','Detailed breakdown']), showIf:{k:'boq.wanted', eq:'yes'} },
    { key:'boq.notes', label:'Costing notes', type:'textarea', wide:true, hint:'Known parts, preferred suppliers, cost constraints.' },
  ]},

  { id:'mapping', when:'existing products were compared or considered', title:'Existing product match', phase:'Matching phase 2', desc:'Phase 2 will compare this spec with existing products and say whether one already fits (with extra profile engineering) or a new product is needed.', fields:[
    { key:'map.similar', label:'Products you think are close', type:'multi', wide:true, options:'@families' },
    { key:'map.notes', label:'Why existing products don\'t fit', type:'textarea', wide:true },
  ]},

  { id:'notes', when:'there is background that fits no section', title:'Notes', desc:'', fields:[
    { key:'notes.open', label:'Open questions (old field, left out of the document)', type:'textarea', wide:true, legacy:true },
    { key:'notes.proposed', label:'Proposed design and estimates (old field, left out of the document)', type:'textarea', wide:true, legacy:true },
    { key:'extra.fields', label:'Added fields', type:'extras', hidden:true },
    { key:'form.sections', label:'Section layout', type:'layout', hidden:true },
    { key:'notes.other', label:'Other notes', type:'textarea', wide:true },
  ]},
];

/* ---- Profile sections: one per profile in PROFILES (profiles.js), shown when that profile is selected ---- */
const FEATURE_CHOICES = [{v:'std', l:'Standard'}, {v:'chg', l:'Changed'}, {v:'no', l:'Not needed'}];
(function addProfileSections(){
  const at = SECTIONS.findIndex(s => s.id === 'firmware') + 1;
  const extra = Object.entries(PROFILES).map(([pid, p]) => {
    const when = {k:'fw.profiles', has:pid};
    const fields = [];
    for (const f of profileFeatures(pid)){
      fields.push({ key:`prof.${pid}.${f.id}`, label:f.name, type:'feature', options:FEATURE_CHOICES, wide:true,
        group:f.group, profile:pid, feature:f.id, showIf:when });
      fields.push({ key:`prof.${pid}.${f.id}.notes`, label:`${f.name}: what changes?`, type:'textarea', wide:true, sub:true,
        showIf:[when, {k:`prof.${pid}.${f.id}`, eq:'chg'}] });
    }
    fields.push({ key:`prof.${pid}.other`, label:`Other ${p.name} changes or additions`, type:'textarea', wide:true, showIf:when });
    return { id:`profile_${pid}`, title:`Profile: ${p.name}`, profile:pid,
      desc:`Shown because ${p.name} is selected. Each feature defaults to Standard; mark only what changes or isn't needed.`, fields };
  });
  SECTIONS.splice(at, 0, ...extra);
})();

/* ---- Adaptive sections -------------------------------------------------------
   Overview, Why and What are always there. Every other section above is a library
   section: it appears only once it holds an answer. Anything the library doesn't
   cover is stored in two generic answers, so no code change is needed:
     extra.fields  : [{ section, label, value, need }]  section = library id, or the title of a new section
                     need = required | preferred | engineering | proposed | estimate
     form.sections : [{ section, title?, hidden? }]     order, renames and hiding, all optional */
const EXTRA_NEEDS = { required:'Required', preferred:'Nice to have', proposed:'Proposed (not a requirement)', estimate:'Estimate', engineering:'Ask engineering' };
const NO_EXTRAS = ['why', 'what', 'notes'];
/* "Other" answers and the field that describes them: exported as one value */
const OTHER_DETAIL = { 'overview.product_type':'overview.product_type_other', 'mech.mounting':'mech.mounting_other', 'comms.interfaces':'comms.other',
  'io.power':'io.power_other', 'comms.rs485.protocols':'comms.rs485.other', 'comms.ethernet.protocols':'comms.ethernet.other', 'fw.profiles':'fw.profiles_other' };

function resolveSection(name){
  const n = String(name || '').trim(), l = n.toLowerCase();
  return SECTIONS.find(s => !s.profile && (s.id === l || s.title.toLowerCase() === l))?.id || n;
}
/* Sections in use, in display order: [{ key, title, def|null, hidden }] */
function specSections(d){
  const extras = d['extra.fields'] || [], layout = d['form.sections'] || [];
  const list = SECTIONS.filter(s => s.core || (s.profile ? (d['fw.profiles'] || []).includes(s.profile)
    : s.fields.some(f => !f.hidden && f.key in d) || extras.some(x => x.section === s.id))).map(s => ({ key:s.id, title:s.title, def:s }));
  const known = new Set(SECTIONS.map(s => s.id)), custom = [];
  for (const x of extras) if (!known.has(x.section) && !custom.some(c => c.key.toLowerCase() === x.section.toLowerCase())) custom.push({ key:x.section, title:x.section, def:null });
  const late = ['mockup', 'boq', 'mapping', 'notes'];
  const at = list.findIndex(s => late.includes(s.key));
  list.splice(at < 0 ? list.length : at, 0, ...custom);
  const pos = k => layout.findIndex(e => e.section.toLowerCase() === k.toLowerCase());
  for (const s of list){ const e = layout[pos(s.key)]; if (e){ if (e.title) s.title = e.title; s.hidden = !!e.hidden && !s.def?.core; } }
  const rank = s => s.def?.core ? 0 : pos(s.key) >= 0 ? 1 : s.key === 'notes' ? 3 : 2;
  return list.map((s, i) => [s, i]).sort(([a, i], [b, j]) => rank(a) - rank(b) || (rank(a) === 1 ? pos(a.key) - pos(b.key) : i - j)).map(([s]) => s);
}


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
