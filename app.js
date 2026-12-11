window.POP_DATA = { profile: { name: "Delight", bio: "Đã 351 ngày bên nhau" }, groups: new Array() };
window.POP_PARTS = new Array();
window.POP_ARCHIVE = { groups: new Array() };
let allGroups = new Array();
let currentTab = 'all';
let selectedMonth = 'all';
let autoTranslate = false;
const transCache = {};
const sheetImgCache = {};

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

function getMonthKey(dateStr) {
  const m = (dateStr || '').match(/tháng\s+(\d+)[,\s]+(\d+)/i);
  if (!m) return null;
  const mm = m[1].padStart(2, '0');
  return m[2] + '-' + mm;
}

function loadSheetImage(sheetName) {
  if (sheetImgCache[sheetName]) return sheetImgCache[sheetName];
  const base = sheetName.replace(/\.png\.jpg$/i, '').replace(/\.png$/i, '');
  const candidates = [sheetName, base + '.png.jpg', base + '.png.JPG', base + '.PNG', base + '.JPG'];

  sheetImgCache[sheetName] = new Promise(resolve => {
    let idx = 0;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => {
      idx++;
      if (idx < candidates.length) {
        img.src = encodeURI(candidates[idx]);
      } else {
        resolve(null);
      }
    };
    img.src = encodeURI(candidates[0]);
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
    const cellW = img.naturalWidth / stInfo.cols;
    const cellH = img.naturalHeight / stInfo.rows;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(
      img,
      stInfo.col * cellW, stInfo.row * cellH, cellW, cellH,
      0, 0, canvas.width, canvas.height
    );
  });
  return canvas;
}

function needsTranslation(text) {
  if (!text) return false;
  // Có chữ Hàn, Nhật hoặc tiếng Anh (từ 3 chữ cái Latinh liên tiếp trở lên, loại trừ từ tiếng Việt có dấu)
  const hasKrJp = /[\uAC00-\uD7AF\u3040-\u30FF\u4E00-\u9FAF]/.test(text);
  const hasViDiacritics = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(text);
  const hasEnWords = !hasViDiacritics && /[a-zA-Z]{3,}/.test(text.replace(/\[Trả lời:.*?\]/g, ''));
  return hasKrJp || hasEnWords;
}

async function fetchTranslation(text) {
  if (transCache[text]) return transCache[text];
  try {
    const url = 'https://googleapis.com' + encodeURIComponent(text);
    const res = await fetch(url);
    const data = await res.json();
    const translated = (data[0] || []).map(item => item[0]).join('');
    if (translated) transCache[text] = translated;
    return translated || '';
  } catch (e) {
    return '(Không thể dịch lúc này)';
  }
}

async function translateBubble(text, containerEl, btnEl) {
  if (btnEl) btnEl.textContent = 'Đang dịch...';
  const vi = await fetchTranslation(text);
  if (btnEl) btnEl.remove();
  if (!vi || vi.toLowerCase() === text.toLowerCase()) return;
  let box = containerEl.querySelector('.trans-box');
  if (!box) {
    box = document.createElement('div');
    box.className = 'trans-box';
    containerEl.appendChild(box);
  }
  box.textContent = vi;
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
  const currentVal = sel.value;
  const months = new Set();
  allGroups.forEach(g => {
    const mk = getMonthKey(g.date);
    if (mk) months.add(mk);
  });
  const sorted = Array.from(months).sort();
  sel.innerHTML = '<option value="all">📅 Tất cả tháng</option>';
  sorted.forEach(mk => {
    const parts = mk.split('-');
    const opt = document.createElement('option');
    opt.value = mk;
    opt.textContent = 'Tháng ' + parseInt(parts[1], 10) + '/' + parts[0];
    sel.appendChild(opt);
  });
  if (sorted.includes(currentVal)) sel.value = currentVal;
}

function filterByMonth(val) {
  selectedMonth = val;
  render(document.getElementById('searchInput').value);
  document.getElementById('chatArea').scrollTo({ top: 0, behavior: 'smooth' });
}

async function loadAllParts() {
  try {
    const files = ['data.js'];
    for (let i = 2; i <= 36; i++) files.push('part' + i + '.js');
    files.push('archive.js');

    const texts = await Promise.all(files.map(async file => {
      try {
        const res = await fetch(file + '?v=12');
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
    buildMonthOptions();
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

  const monthFiltered = source.filter(g => selectedMonth === 'all' || getMonthKey(g.date) === selectedMonth);

  if (!monthFiltered.length) {
    const empty = document.createElement('div');
    empty.style.cssText = 'text-align:center;color:#fff;padding:20px;';
    empty.textContent = 'Không có dữ liệu tin nhắn.';
    chatArea.appendChild(empty);
    return;
  }

  monthFiltered.forEach(group => {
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
      let translatableLines = [];

      if (msg.media) {
