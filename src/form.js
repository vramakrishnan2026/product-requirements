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
