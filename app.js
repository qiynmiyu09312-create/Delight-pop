window.POP_DATA = { profile: { name: "Delight", bio: "Đã 351 ngày bên nhau" }, groups: new Array() };
window.POP_PARTS = new Array();
window.POP_ARCHIVE = { groups: new Array() };
let allGroups = new Array();
let currentTab = 'all';

const BS = String.fromCharCode(92);
const NL = String.fromCharCode(10);
const CR = String.fromCharCode(13);

function cleanJs(code) {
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
}

function parseDateKey(dateStr) {
  const m = (dateStr || '').match(/ngày\s+(\d+)\s+tháng\s+(\d+)[,\s]+(\d+)/i);
  if (!m) return 99999999;
  return parseInt(m[3], 10) * 10000 + parseInt(m[2], 10) * 100 + parseInt(m[1], 10);
}

function createStickerEl(stInfo) {
  const stBox = document.createElement('div');
  const sz = 96;
  const s = stInfo.sheet;
  const base = s.replace(/\.png\.jpg$/i, '').replace(/\.png$/i, '');
  const urls = [
    "url('" + s + "')",
    "url('" + base + ".png.jpg')",
    "url('" + base + ".png.JPG')",
    "url('" + base + ".PNG')",
    "url('" + base + ".JPG')"
  ].join(', ');
  stBox.style.width = sz + 'px';
  stBox.style.height = sz + 'px';
  stBox.style.backgroundImage = urls;
  stBox.style.backgroundSize = (stInfo.cols * sz) + "px " + (stInfo.rows * sz) + "px";
  stBox.style.backgroundPosition = "-" + (stInfo.col * sz) + "px -" + (stInfo.row * sz) + "px";
  stBox.style.backgroundRepeat = 'no-repeat';
  stBox.style.borderRadius = '10px';
  return stBox;
}

async function loadAllParts() {
  const files = ['data.js'];
  for (let i = 2; i <= 36; i++) files.push('part' + i + '.js');
  files.push('archive.js');

  for (const file of files) {
    try {
      const res = await fetch(file + '?v=' + Date.now());
      if (!res.ok) continue;
      const raw = await res.text();
      (new Function(cleanJs(raw)))();
    } catch (e) {}
  }

  allGroups = (new Array()).concat(window.POP_DATA.groups || new Array());
  (window.POP_PARTS || new Array()).forEach(p => {
    if (Array.isArray(p)) allGroups.push(...p);
  });

  const imgMap = window.EXACT_IMAGE_MAP || {};
  allGroups.forEach(g => g.messages.forEach(m => {
    if (m.media && imgMap[m.media]) {
      m.media = imgMap[m.media];
    }
  }));

  (window.MY_MESSAGES || new Array()).forEach(myMsg => {
    const myKey = parseDateKey(myMsg.date);
    let targetGroup = allGroups.find(g => parseDateKey(g.date) === myKey);
    const msgObj = { time: myMsg.time, text: myMsg.text, media: myMsg.media, sender: 'me' };
    if (targetGroup) {
      targetGroup.messages.push(msgObj);
      targetGroup.messages.sort((a, b) => (a.time || '').localeCompare(b.time || ''));
    } else {
      allGroups.push({ date: myMsg.date, messages: [msgObj] });
    }
  });

  allGroups.sort((a, b) => parseDateKey(a.date) - parseDateKey(b.date));

  render();
}

function render(keyword = '') {
  const chatArea = document.getElementById('chatArea');
  chatArea.innerHTML = '';
  const source = currentTab === 'all' ? allGroups : (window.POP_ARCHIVE.groups || new Array());
  const kw = keyword.toLowerCase();
  const stMap = window.STICKER_MAP || {};

  if (!source.length) {
    chatArea.innerHTML = '<div style="text-align:center;color:#888;padding:20px;">Không có dữ liệu tin nhắn.</div>';
    return;
  }

  source.forEach(group => {
    const filtered = group.messages.filter(m => !kw || (m.text && m.text.toLowerCase().includes(kw)));
    if (!filtered.length) return;

    const dateEl = document.createElement('div');
    dateEl.className = 'date-badge';
    dateEl.textContent = group.date;
    chatArea.appendChild(dateEl);

    filtered.forEach(msg => {
      const row = document.createElement('div');
      row.className = 'msg-row' + (msg.sender === 'me' ? ' me' : '');
      const bubble = document.createElement('div');
      bubble.className = 'bubble';

      if (msg.media) {
        if (stMap[msg.media]) {
          bubble.appendChild(createStickerEl(stMap[msg.media]));
        } else {
          const isVideo = msg.media.toLowerCase().endsWith('.mp4');
          const el = document.createElement(isVideo ? 'video' : 'img');
          el.src = encodeURI(msg.media);
          if (isVideo) el.controls = true;
          el.onclick = () => viewFull(msg.media);
          bubble.appendChild(el);
        }
      }

      if (msg.text) {
        const lines = msg.text.split('\n');
        lines.forEach(line => {
          const trimmed = line.trim();
          if (stMap[trimmed]) {
            bubble.appendChild(createStickerEl(stMap[trimmed]));
          } else if (trimmed) {
            const p = document.createElement('div');
            p.textContent = line;
            bubble.appendChild(p);
          }
        });
      }

      if (bubble.children.length === 0) return;

      const time = document.createElement('span');
      time.className = 'time';
      time.textContent = msg.time || '';
      row.appendChild(bubble);
      row.appendChild(time);
      chatArea.appendChild(row);
    });
  });
}

function setTab(tab) {
  currentTab = tab;
  document.getElementById('btnAll').classList.toggle('active', tab === 'all');
  document.getElementById('btnArchive').classList.toggle('active', tab === 'archive');
  render(document.getElementById('searchInput').value);
}

function openMedia() {
  const gallery = document.getElementById('gallery');
  gallery.innerHTML = '';
  const imgMap = window.EXACT_IMAGE_MAP || {};
  const uniqueImgs = Object.values(imgMap).filter((v, i, a) => a.indexOf(v) === i);
  const allMedia = uniqueImgs.concat(["6a96d4e71660ab6f83fb5bcc.MP4", "6a96d5501397673da4192114.MP4", "6a96d74211347c5038b503d4.MP4", "6a96d79e3ee1d77aa01052be.MP4"]);
  allMedia.forEach(src => {
    const isVideo = src.toLowerCase().endsWith('.mp4');
    const el = document.createElement(isVideo ? 'video' : 'img');
    el.src = encodeURI(src);
    el.onclick = () => viewFull(src);
    gallery.appendChild(el);
  });
  document.getElementById('mediaDialog').showModal();
}

function viewFull(src) {
  const box = document.getElementById('viewerContent');
  const isVideo = src.toLowerCase().endsWith('.mp4');
  box.innerHTML = isVideo
    ? '<video src="' + encodeURI(src) + '" controls autoplay></video>'
    : '<img src="' + encodeURI(src) + '" />';
  document.getElementById('viewer').showModal();
}

document.getElementById('searchInput').addEventListener('input', e => render(e.target.value));
loadAllParts();
