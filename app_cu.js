let allGroups = new Array();
let currentTab = 'all';
let selectedDateFilter = 'all';
let autoTranslate = false;
const sheetImgCache = {};

let userNickname = localStorage.getItem('delight_nickname') || 'miyuu';
let likedMessages = JSON.parse(localStorage.getItem('delight_likes') || '[]');
let customUserMessages = JSON.parse(localStorage.getItem('delight_custom_msgs') || '[]');
let activeCalYear = 2025;
let activeCalMonth = 12;

document.getElementById('nicknameInput').value = userNickname;
document.getElementById('nicknameInput').addEventListener('input', e => {
  userNickname = e.target.value.trim() || 'Tôi';
  localStorage.setItem('delight_nickname', userNickname);
});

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
  const wBtn = document.getElementById('welcomeLangBtn');
  if (btn) {
    btn.classList.toggle('active', autoTranslate);
    btn.textContent = autoTranslate ? '🌐 ON' : '🌐';
  }
  if (wBtn) {
    wBtn.classList.toggle('active', autoTranslate);
    wBtn.textContent = autoTranslate ? '🌐 Dịch: Bật' : '🌐 Dịch: Tắt';
  }
  render(document.getElementById('searchInput').value);
}

function enterChat(mode) {
  const nickVal = document.getElementById('nicknameInput').value.trim();
  if (nickVal) {
    userNickname = nickVal;
    localStorage.setItem('delight_nickname', userNickname);
  }
  document.getElementById('welcomeScreen').classList.add('hidden');
  document.getElementById('chatView').classList.remove('hidden');

  selectedDateFilter = 'all';
  if (mode === 'archive') {
    currentTab = 'archive';
  } else if (mode === 'hearts') {
    currentTab = 'hearts';
  } else {
    currentTab = 'all';
  }

  render(document.getElementById('searchInput').value);

  const chatArea = document.getElementById('chatArea');
  setTimeout(() => {
    if (mode === 'continue') {
      const savedScroll = parseInt(localStorage.getItem('delight_last_scroll') || '0', 10);
      chatArea.scrollTop = savedScroll || chatArea.scrollHeight;
    } else if (mode === 'latest') {
      chatArea.scrollTop = chatArea.scrollHeight;
    } else {
      chatArea.scrollTop = 0;
    }
  }, 50);
}

function backToWelcome() {
  const chatArea = document.getElementById('chatArea');
  localStorage.setItem('delight_last_scroll', chatArea.scrollTop);
  document.getElementById('chatView').classList.add('hidden');
  document.getElementById('welcomeScreen').classList.remove('hidden');
}

document.getElementById('chatArea').addEventListener('scroll', () => {
  const chatArea = document.getElementById('chatArea');
  localStorage.setItem('delight_last_scroll', chatArea.scrollTop);
});

function toggleSearchBar(forceState) {
  const drawer = document.getElementById('searchDrawer');
  const next = typeof forceState === 'boolean' ? forceState : !drawer.classList.contains('open');
  drawer.classList.toggle('open', next);
  if (next) {
    document.getElementById('searchInput').focus();
  } else {
    document.getElementById('searchInput').value = '';
    render('');
  }
}

function parseYMD(dateStr) {
  if (!dateStr) return null;
  let m = dateStr.match(/(\d{4})[.\-\/년\s]+(\d{1,2})[.\-\/월\s]+(\d{1,2})/);
  if (m) return { y: parseInt(m[1], 10), m: parseInt(m[2], 10), d: parseInt(m[3], 10) };
  m = dateStr.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (m) return { y: parseInt(m[3], 10), m: parseInt(m[2], 10), d: parseInt(m[1], 10) };
  return null;
}

function getDateKey(dateStr) {
  const p = parseYMD(dateStr);
  if (!p) return dateStr;
  return p.y + '-' + String(p.m).padStart(2, '0') + '-' + String(p.d).padStart(2, '0');
}

function openCalendar() {
  const years = new Set();
  allGroups.forEach(g => {
    const p = parseYMD(g.date);
    if (p) years.add(p.y);
  });
  if (years.size === 0) years.add(new Date().getFullYear());

  const sortedYears = Array.from(years).sort((a, b) => a - b);
  const ySel = document.getElementById('calYearSelect');
  ySel.innerHTML = '';
  sortedYears.forEach(y => {
    const opt = document.createElement('option');
    opt.value = y;
    opt.textContent = 'Năm ' + y;
    ySel.appendChild(opt);
  });

  const mSel = document.getElementById('calMonthSelect');
  mSel.innerHTML = '';
  for (let i = 1; i <= 12; i++) {
    const opt = document.createElement('option');
    opt.value = i;
    opt.textContent = 'Tháng ' + i;
    mSel.appendChild(opt);
  }

  ySel.value = activeCalYear;
  mSel.value = activeCalMonth;
  renderCalendarGrid();
  document.getElementById('calendarDialog').showModal();
}

function changeCalMonth(delta) {
  let y = parseInt(document.getElementById('calYearSelect').value, 10);
  let m = parseInt(document.getElementById('calMonthSelect').value, 10) + delta;
  if (m < 1) { m = 12; y--; }
  if (m > 12) { m = 1; y++; }
  const ySel = document.getElementById('calYearSelect');
  if (!Array.from(ySel.options).some(o => parseInt(o.value, 10) === y)) return;
  ySel.value = y;
  document.getElementById('calMonthSelect').value = m;
  renderCalendarGrid();
}

function renderCalendarGrid() {
  activeCalYear = parseInt(document.getElementById('calYearSelect').value, 10);
  activeCalMonth = parseInt(document.getElementById('calMonthSelect').value, 10);

  const msgDates = new Set();
  allGroups.forEach(g => {
    const p = parseYMD(g.date);
    if (p && p.y === activeCalYear && p.m === activeCalMonth) {
      msgDates.add(p.d);
    }
  });

  const grid = document.getElementById('calGrid');
  grid.innerHTML = '';

  const firstWeekday = new Date(activeCalYear, activeCalMonth - 1, 1).getDay();
  const daysInMonth = new Date(activeCalYear, activeCalMonth, 0).getDate();

  for (let i = 0; i < firstWeekday; i++) {
    grid.appendChild(document.createElement('div'));
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const cell = document.createElement('div');
    cell.className = 'cal-day';
    const key = activeCalYear + '-' + String(activeCalMonth).padStart(2, '0') + '-' + String(d).padStart(2, '0');
    if (selectedDateFilter === key) cell.classList.add('active-day');

    const num = document.createElement('span');
    num.textContent = d;
    cell.appendChild(num);

    if (msgDates.has(d)) {
      cell.classList.add('has-msg');
      const dot = document.createElement('div');
      dot.className = 'cal-dot';
      cell.appendChild(dot);
      cell.onclick = () => {
        document.getElementById('calendarDialog').close();
        jumpToDate(key);
      };
    }
    grid.appendChild(cell);
  }
}

function jumpToDate(dateKey) {
  currentTab = 'all';
  selectedDateFilter = 'all';
  render(document.getElementById('searchInput').value);
  setTimeout(() => {
    const target = document.querySelector('[data-date-key="' + dateKey + '"]');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, 60);
}

function jumpToLatest() {
  document.getElementById('calendarDialog').close();
  currentTab = 'all';
  selectedDateFilter = 'all';
  render('');
  const chatArea = document.getElementById('chatArea');
  setTimeout(() => { chatArea.scrollTop = chatArea.scrollHeight; }, 50);
}

function renderOnThisDay() {
  const otdList = document.getElementById('otdList');
  const otdDateLabel = document.getElementById('otdDateLabel');
  if (!otdList || !allGroups.length) return;

  const now = new Date();
  const targetM = now.getMonth() + 1;
  const targetD = now.getDate();

  let matched = allGroups.find(g => {
    const p = parseYMD(g.date);
    return p && p.m === targetM && p.d === targetD;
  });

  if (!matched) matched = allGroups[allGroups.length - 1];

  otdDateLabel.textContent = matched.date || '';
  otdList.innerHTML = '';
  const stMap = window.STICKER_MAP || {};
  const previewMsgs = matched.messages.filter(m => m.sender !== 'me').slice(0, 4);

  previewMsgs.forEach(msg => {
    const row = document.createElement('div');
    row.className = 'otd-item';
    const av = document.createElement('img');
    av.className = 'otd-av';
    av.src = 'avatar.png.JPG';
    row.appendChild(av);

    const body = document.createElement('div');
    body.className = 'otd-body';
    const meta = document.createElement('div');
    meta.className = 'otd-meta';
    meta.innerHTML = '<strong>Delight</strong> <span style="color:#5b86c5;">✓</span> <span>' + (msg.time || '') + '</span>';
    body.appendChild(meta);

    const bub = document.createElement('div');
    bub.className = 'otd-bubble';
    if (msg.media && stMap[msg.media]) {
      bub.style.background = 'transparent';
      bub.style.padding = '0';
      bub.appendChild(createStickerEl(stMap[msg.media]));
    } else if (msg.text) {
      const tr = msg.text.trim();
      if (stMap[tr]) {
        bub.style.background = 'transparent';
        bub.style.padding = '0';
        bub.appendChild(createStickerEl(stMap[tr]));
      } else {
