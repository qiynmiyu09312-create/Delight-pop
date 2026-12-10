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
  return stBox;
}

async function loadAllParts() {
  try {
    const files = ['data.js'];
    for (let i = 2; i <= 36; i++) files.push('part' + i + '.js');
    files.push('archive.js');

    const texts = await Promise.all(files.map(async file => {
      try {
        const res = await fetch(file + '?v=9');
        if (!res.ok) return null;
        return await res.text();
      } catch (e) {
        return null;
      }
    }));

    texts.forEach(raw => {
      if (!raw) return;
      try {
        (new Function(cleanJs(raw)))();
      } catch (e) {}
    });

    allGroups = (new Array()).concat(window.POP_DATA.groups || new Array());
    (window.POP_PARTS || new Array()).forEach(p => {
      if (Array.isArray(p)) allGroups.push(...p);
    });

    const imgMap = window.EXACT_IMAGE_MAP || {};
    allGroups.forEach(g => g.messages.forEach(m => {
      if (m.media && imgMap[m.media]) m.media = imgMap[m.media];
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
  } catch (err) {
    document.getElementById('chatArea').textContent = 'Lỗi tải dữ liệu: ' + err.message;
  }
}

function render(keyword = '') {
  const chatArea = document.getElementById('chatArea');
  chatArea.innerHTML = '';
  const source = currentTab === 'all' ? allGroups : (window.POP_ARCHIVE.groups || new Array());
  const kw = keyword.toLowerCase();
  const stMap = window.STICKER_MAP || {};

  if (!source.length) {
    const empty = document.createElement('div');
    empty.style.cssText = 'text-align:center;color:#fff;padding:20px;';
    empty.textContent = 'Không có dữ liệu tin nhắn.';
    chatArea.appendChild(empty);
    return;
  }

  source.forEach(group => {
    const filtered = group.messages.filter(m => !kw || (m.text && m.text.toLowerCase().includes(kw)));
    if (!filtered.length) return;

    const dateEl = document.createElement('div');
    dateEl.className = 'date-badge';
    dateEl.textContent = group.date;
    chatArea.appendChild(dateEl);

    let prevSender = null;
    let prevTime = null;

    filtered.forEach(msg => {
      const isMe = (msg.sender === 'me');
      const sender = isMe ? 'me' : 'delight';
      const isSameCluster = (!isMe && prevSender === 'delight' && msg.time === prevTime);
      prevSender = sender;
      prevTime = msg.time;

      const row = document.createElement('div');
      row.className = (isMe ? 'row-me' : 'row-delight') + (isSameCluster ? ' cont' : '');

      if (!isMe) {
        if (!isSameCluster) {
          const av = document.createElement('img');
          av.className = 'av-delight';
          av.src = 'avatar.png.JPG';
          row.appendChild(av);
        } else {
          const sp = document.createElement('div');
          sp.className = 'av-spacer';
          row.appendChild(sp);
        }
      }

      const col = document.createElement('div');
      col.className = isMe ? 'col-me' : 'col-delight';

      if (!isSameCluster) {
        const header = document.createElement('div');
        header.className = isMe ? 'name-me' : 'name-delight';
        if (isMe) {
          const b = document.createElement('span');
          b.className = 'badge-me';
          b.textContent = 'Tôi';
          const t = document.createElement('span');
          t.textContent = msg.time || '';
          header.appendChild(b);
          header.appendChild(t);
        } else {
          const n = document.createElement('strong');
          n.textContent = 'Delight';
          const c = document.createElement('span');
          c.className = 'check-icon';
          c.textContent = '✓';
          const t = document.createElement('span');
          t.textContent = msg.time || '';
          header.appendChild(n);
          header.appendChild(c);
          header.appendChild(t);
        }
        col.appendChild(header);
      }

      const bubble = document.createElement('div');
      bubble.className = isMe ? 'bubble-me' : 'bubble-delight';
      let hasSticker = false;
      let hasTextOrMedia = false;

      if (msg.media) {
        if (stMap[msg.media]) {
          bubble.appendChild(createStickerEl(stMap[msg.media]));
          hasSticker = true;
        } else {
          const isVideo = msg.media.toLowerCase().endsWith('.mp4');
          const el = document.createElement(isVideo ? 'video' : 'img');
          el.src = encodeURI(msg.media);
          if (isVideo) el.controls = true;
          el.onclick = () => viewFull(msg.media);
          bubble.appendChild(el);
          hasTextOrMedia = true;
        }
      }

      if (msg.text) {
        const lines = msg.text.split('\n');
        lines.forEach(line => {
          const trimmed = line.trim();
          if (stMap[trimmed]) {
            bubble.appendChild(createStickerEl(stMap[trimmed]));
            hasSticker = true;
          } else if (trimmed) {
            const p = document.createElement('div');
            p.textContent = line;
            bubble.appendChild(p);
            hasTextOrMedia = true;
          }
        });
      }

      if (bubble.children.length === 0) return;
      if (hasSticker && !hasTextOrMedia) bubble.classList.add('sticker-only');

      col.appendChild(bubble);
      row.appendChild(col);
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
  box.innerHTML = '';
  const isVideo = src.toLowerCase().endsWith('.mp4');
  const el = document.createElement(isVideo ? 'video' : 'img');
  el.src = encodeURI(src);
  if (isVideo) { el.controls = true; el.autoplay = true; }
  box.appendChild(el);
  document.getElementById('viewer').showModal();
}

document.getElementById('searchInput').addEventListener('input', e => render(e.target.value));
loadAllParts();
