let allGroups = new Array();
let currentTab = 'all';
let selectedMonth = 'all';
let autoTranslate = false;
const sheetImgCache = {};

function loadSheetImage(sheetName) {
  if (sheetImgCache[sheetName]) return sheetImgCache[sheetName];
  const base = sheetName.replace(/\.png\.jpg$/i, '').replace(/\.png$/i, '');
  const list = [sheetName, base + '.png.jpg', base + '.png.JPG', base + '.PNG', base + '.JPG'];
  sheetImgCache[sheetName] = new Promise(resolve => {
    let i = 0;
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => {
      i++;
      if (i < list.length) img.src = encodeURI(list[i]);
      else resolve(null);
    };
    img.src = encodeURI(list[0]);
  });
  return sheetImgCache[sheetName];
}

function createStickerEl(stInfo) {
  const canvas = document.createElement('canvas');
  canvas.width = 184;
  canvas.height = 184;
  canvas.className = 'sticker-canvas';
  loadSheetImage(stInfo.sheet).then(img => {
    if (!img) return;
    const cw = img.naturalWidth / stInfo.cols;
    const ch = img.naturalHeight / stInfo.rows;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 184, 184);
    ctx.drawImage(img, stInfo.col * cw, stInfo.row * ch, cw, ch, 0, 0, 184, 184);
  });
  return canvas;
}

function toggleAutoTranslate() {
  autoTranslate = !autoTranslate;
  const btn = document.getElementById('btnTrans');
  btn.textContent = autoTranslate ? '🌐 Dịch: Bật' : '🌐 Dịch: Tắt';
  btn.classList.toggle('active', autoTranslate);
  render(document.getElementById('searchInput').value);
}

function buildMonthOptions() {
  const sel = document.getElementById('monthFilter');
  const set = new Set();
  allGroups.forEach(g => {
    const mk = window.getMonthKey(g.date);
    if (mk) set.add(mk);
  });
  const sorted = Array.from(set).sort();
  sel.innerHTML = '';
  const allOpt = document.createElement('option');
  allOpt.value = 'all';
  allOpt.textContent = '📅 Tất cả tháng';
  sel.appendChild(allOpt);
  sorted.forEach(mk => {
    const p = mk.split('-');
    const opt = document.createElement('option');
    opt.value = mk;
    opt.textContent = 'Tháng ' + parseInt(p[1], 10) + '/' + p[0];
    sel.appendChild(opt);
  });
}

function filterByMonth(val) {
  selectedMonth = val;
  render(document.getElementById('searchInput').value);
  document.getElementById('chatArea').scrollTo({ top: 0, behavior: 'smooth' });
}

function render(keyword = '') {
  const chatArea = document.getElementById('chatArea');
  chatArea.innerHTML = '';
  const source = currentTab === 'all' ? allGroups : (window.POP_ARCHIVE.groups || new Array());
  const kw = keyword.toLowerCase();
  const stMap = window.STICKER_MAP || {};
  const list = source.filter(g => selectedMonth === 'all' || window.getMonthKey(g.date) === selectedMonth);

  if (!list.length) {
    const empty = document.createElement('div');
    empty.style.cssText = 'text-align:center;color:#fff;padding:20px;';
    empty.textContent = 'Không có dữ liệu tin nhắn.';
    chatArea.appendChild(empty);
    return;
  }

  list.forEach(group => {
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
      const isSame = (!isMe && prevSender === 'delight' && msg.time === prevTime);
      prevSender = sender;
      prevTime = msg.time;

      const row = document.createElement('div');
      row.className = (isMe ? 'row-me' : 'row-delight') + (isSame ? ' cont' : '');

      if (!isMe) {
        if (!isSame) {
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

      if (!isSame) {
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
      let hasSt = false;
      let hasBody = false;
      let transLines = new Array();

      if (msg.media) {
        if (stMap[msg.media]) {
          bubble.appendChild(createStickerEl(stMap[msg.media]));
          hasSt = true;
        } else {
          const isVid = msg.media.toLowerCase().endsWith('.mp4');
          const el = document.createElement(isVid ? 'video' : 'img');
          el.src = encodeURI(msg.media);
          if (isVid) el.controls = true;
          el.onclick = () => viewFull(msg.media);
          bubble.appendChild(el);
          hasBody = true;
        }
      }

      if (msg.text) {
        msg.text.split('\n').forEach(line => {
          const tr = line.trim();
          if (stMap[tr]) {
            bubble.appendChild(createStickerEl(stMap[tr]));
            hasSt = true;
          } else if (tr) {
            const p = document.createElement('div');
            p.textContent = line;
            bubble.appendChild(p);
            hasBody = true;
            transLines.push(line);
          }
        });
      }

      if (bubble.children.length === 0) return;
      if (hasSt && !hasBody) bubble.classList.add('sticker-only');
      col.appendChild(bubble);

      const full = transLines.join('\n');
      if (full && window.needsTranslation && window.needsTranslation(full)) {
        if (autoTranslate) {
          window.translateBubble(full, bubble, null);
        } else {
          const tBtn = document.createElement('button');
          tBtn.className = 'trans-btn';
          tBtn.textContent = 'Dịch sang tiếng Việt';
          tBtn.onclick = () => window.translateBubble(full, bubble, tBtn);
          col.appendChild(tBtn);
        }
      }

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
  const unique = Object.values(imgMap).filter((v, i, a) => a.indexOf(v) === i);
  const all = unique.concat(["6a96d4e71660ab6f83fb5bcc.MP4", "6a96d5501397673da4192114.MP4", "6a96d74211347c5038b503d4.MP4", "6a96d79e3ee1d77aa01052be.MP4"]);
  all.forEach(src => {
    const isVid = src.toLowerCase().endsWith('.mp4');
    const el = document.createElement(isVid ? 'video' : 'img');
    el.src = encodeURI(src);
    el.onclick = () => viewFull(src);
    gallery.appendChild(el);
  });
  document.getElementById('mediaDialog').showModal();
}

function viewFull(src) {
  const box = document.getElementById('viewerContent');
  box.innerHTML = '';
  const isVid = src.toLowerCase().endsWith('.mp4');
  const el = document.createElement(isVid ? 'video' : 'img');
  el.src = encodeURI(src);
  if (isVid) { el.controls = true; el.autoplay = true; }
  box.appendChild(el);
  document.getElementById('viewer').showModal();
}

document.getElementById('searchInput').addEventListener('input', e => render(e.target.value));

window.fetchAllData().then(groups => {
  allGroups = groups;
  buildMonthOptions();
  render();
});
