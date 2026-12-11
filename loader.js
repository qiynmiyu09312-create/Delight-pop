window.POP_DATA = { profile: { name: "Delight", bio: "Đã 351 ngày bên nhau" }, groups: new Array() };
window.POP_PARTS = new Array();
window.POP_ARCHIVE = { groups: new Array() };

window.parseDateKey = function(dateStr) {
  const m = (dateStr || '').match(/ngày\s+(\d+)\s+tháng\s+(\d+)[,\s]+(\d+)/i);
  if (!m) return 99999999;
  return parseInt(m[3], 10) * 10000 + parseInt(m[2], 10) * 100 + parseInt(m[1], 10);
};

window.getMonthKey = function(dateStr) {
  const m = (dateStr || '').match(/tháng\s+(\d+)[,\s]+(\d+)/i);
  if (!m) return null;
  return m[2] + '-' + m[1].padStart(2, '0');
};

window.cleanJs = function(code) {
  const BS = String.fromCharCode(92);
  const NL = String.fromCharCode(10);
  const CR = String.fromCharCode(13);
  let out = '', inStr = false, esc = false;
  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    if (esc) { out += ch; esc = false; continue; }
    if (ch === BS) { out += ch; esc = true; continue; }
    if (ch === '"') { inStr = !inStr; out += ch; continue; }
    if (inStr && (ch === NL || ch === CR)) {
      if (ch === NL) out += BS + String.fromCharCode(110);
      continue;
    }
    out += ch;
  }
  return out;
};

window.fetchAllData = async function() {
  const files = ['data.js'];
  for (let i = 2; i <= 36; i++) files.push('part' + i + '.js');
  files.push('archive.js');

  const texts = await Promise.all(files.map(async file => {
    try {
      const res = await fetch(file + '?v=20');
      return res.ok ? await res.text() : null;
    } catch (e) {
      return null;
    }
  }));

  texts.forEach(raw => {
    if (!raw) return;
    try { (new Function(window.cleanJs(raw)))(); } catch (e) {}
  });

  const groups = (new Array()).concat(window.POP_DATA.groups || new Array());
  (window.POP_PARTS || new Array()).forEach(p => {
    if (Array.isArray(p)) groups.push(...p);
  });

  const imgMap = window.EXACT_IMAGE_MAP || {};
  groups.forEach(g => g.messages.forEach(m => {
    if (m.media && imgMap[m.media]) m.media = imgMap[m.media];
  }));

  (window.MY_MESSAGES || new Array()).forEach(myMsg => {
    const myKey = window.parseDateKey(myMsg.date);
    let target = groups.find(g => window.parseDateKey(g.date) === myKey);
    const obj = { time: myMsg.time, text: myMsg.text, media: myMsg.media, sender: 'me' };
    if (target) {
      target.messages.push(obj);
      target.messages.sort((a, b) => (a.time || '').localeCompare(b.time || ''));
    } else {
      groups.push({ date: myMsg.date, messages: [obj] });
    }
  });

  groups.sort((a, b) => window.parseDateKey(a.date) - window.parseDateKey(b.date));
  return groups;
};
