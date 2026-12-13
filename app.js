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

function createSmartImg(mediaName) {
  const img = document.createElement('img');
  const dotIdx = mediaName.lastIndexOf('.');
  const base = dotIdx > -1 ? mediaName.slice(0, dotIdx) : mediaName;
  const origExt = dotIdx > -1 ? mediaName.slice(dotIdx) : '';
  const candidates = [];
  const add = s => { if (s && candidates.indexOf(s) === -1) candidates.push(s); };
  const addAllExts = nameBase => {
    add(nameBase);
    ['.PNG', '.png', '.JPG', '.jpg', '.JPEG', '.jpeg', '.WEBP', '.webp', '.png.JPG', '.png.jpg'].forEach(ext => {
      add(nameBase + ext);
      add(nameBase.toLowerCase() + ext);
      add(nameBase.toUpperCase() + ext);
    });
  };
  add(mediaName);
  if (origExt) {
    add(base.toLowerCase() + origExt);
    add(base.toUpperCase() + origExt);
  }
  addAllExts(base);
  ['media/', 'images/', 'img/', 'assets/', 'posts/'].forEach(dir => {
    add(dir + mediaName);
    addAllExts(dir + base);
  });
  let idx = 0;
  let currentSrc = candidates[0];
  img.onerror = () => {
    idx++;
    if (idx < candidates.length) {
      currentSrc = candidates[idx];
      img.src = encodeURI(currentSrc);
    }
  };
  img.onclick = () => viewFull(currentSrc);
  img.src = encodeURI(currentSrc);
  return img;
}

function triggerVisibleTranslations() {
  if (!autoTranslate) return;
  const chatArea = document.getElementById('chatArea');
  if (!chatArea) return;
  const rect = chatArea.getBoundingClientRect();
  const pending = chatArea.querySelectorAll('[data-trans-text]');
  let delay = 0;
  pending.forEach(bubble => {
    if (bubble.dataset.transStarted === '1') return;
    const bRect = bubble.getBoundingClientRect();
    if (bRect.bottom >= rect.top - 250 && bRect.top <= rect.bottom + 400) {
      bubble.dataset.transStarted = '1';
      const txt = bubble.dataset.transText;
      const tBtn = bubble.parentElement ? bubble.parentElement.querySelector('.trans-btn') : null;
      setTimeout(() => {
        if (window.translateBubble) window.translateBubble(txt, bubble, tBtn);
      }, delay);
      delay += 120;
    }
  });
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
  renderOnThisDay();
  render(document.getElementById('searchInput').value);
  if (autoTranslate) setTimeout(triggerVisibleTranslations, 60);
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
    triggerVisibleTranslations();
  }, 60);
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
  triggerVisibleTranslations();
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
  m = dateStr.match(/ngày\s+(\d+)\s+tháng\s+(\d+)[,\s]+(\d{4})/i);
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
    triggerVisibleTranslations();
  }, 60);
}

function jumpToLatest() {
  document.getElementById('calendarDialog').close();
  currentTab = 'all';
  selectedDateFilter = 'all';
  render('');
  const chatArea = document.getElementById('chatArea');
  setTimeout(() => {
    chatArea.scrollTop = chatArea.scrollHeight;
    triggerVisibleTranslations();
  }, 50);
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

  previewMsgs.forEach((msg, idx) => {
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
    let plainText = '';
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
        plainText = msg.text.replace(/\{nickname\}|\{\{nickname\}\}/gi, userNickname);
        bub.textContent = plainText;
      }
    }
    body.appendChild(bub);

    if (plainText && window.needsTranslation && window.needsTranslation(plainText)) {
      if (autoTranslate) {
        setTimeout(() => window.translateBubble(plainText, bub, null), idx * 150);
      } else {
        const tBtn = document.createElement('button');
        tBtn.style.cssText = 'display:block;margin-top:4px;font-size:11px;color:#3b5998;background:#eef2ff;border:none;padding:2px 8px;border-radius:10px;cursor:pointer;';
        tBtn.textContent = 'Dịch sang tiếng Việt';
        tBtn.onclick = () => window.translateBubble(plainText, bub, tBtn);
        body.appendChild(tBtn);
      }
    }

    row.appendChild(body);
    otdList.appendChild(row);
  });
}

function toggleLike(msgId, btnEl) {
  const idx = likedMessages.indexOf(msgId);
  if (idx > -1) {
    likedMessages.splice(idx, 1);
    btnEl.classList.remove('liked');
    btnEl.textContent = '♡';
  } else {
    likedMessages.push(msgId);
    btnEl.classList.add('liked');
    btnEl.textContent = '♥';
  }
  localStorage.setItem('delight_likes', JSON.stringify(likedMessages));
}

function buildStickerDrawer() {
  const drawer = document.getElementById('stickerDrawer');
  const stMap = window.STICKER_MAP || {};
  drawer.innerHTML = '';
  Object.keys(stMap).forEach(key => {
    const item = document.createElement('div');
    item.className = 'sticker-pick-item';
    item.appendChild(createStickerEl(stMap[key]));
    item.onclick = () => sendUserSticker(key);
    drawer.appendChild(item);
  });
}

function toggleStickerDrawer() {
  document.getElementById('stickerDrawer').classList.toggle('open');
}

function getCurrentTimeStr() {
  const now = new Date();
  return String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
}

function sendUserMessage() {
  const input = document.getElementById('msgInput');
  const text = input.value.trim();
  if (!text) return;
  customUserMessages.push({ sender: 'me', text: text, time: getCurrentTimeStr() });
  localStorage.setItem('delight_custom_msgs', JSON.stringify(customUserMessages));
  input.value = '';
  render(document.getElementById('searchInput').value);
  const chatArea = document.getElementById('chatArea');
  chatArea.scrollTop = chatArea.scrollHeight;
}

function sendUserSticker(stickerKey) {
  customUserMessages.push({ sender: 'me', media: stickerKey, time: getCurrentTimeStr() });
  localStorage.setItem('delight_custom_msgs', JSON.stringify(customUserMessages));
  document.getElementById('stickerDrawer').classList.remove('open');
  render(document.getElementById('searchInput').value);
  const chatArea = document.getElementById('chatArea');
  chatArea.scrollTop = chatArea.scrollHeight;
}

function render(keyword = '') {
  const chatArea = document.getElementById('chatArea');
  chatArea.innerHTML = '';
  const source = currentTab === 'archive' ? ((window.POP_ARCHIVE && window.POP_ARCHIVE.groups) || new Array()) : allGroups;
  const kw = keyword.toLowerCase();
  const stMap = window.STICKER_MAP || {};

  const displayGroups = source.map(g => ({ date: g.date, messages: g.messages.slice() }));
  if (customUserMessages.length > 0 && currentTab === 'all') {
    if (displayGroups.length > 0) {
      displayGroups[displayGroups.length - 1].messages.push(...customUserMessages);
    } else {
      displayGroups.push({ date: 'Hôm nay', messages: customUserMessages.slice() });
    }
  }

  if (!displayGroups.length) {
    const empty = document.createElement('div');
    empty.style.cssText = 'text-align:center;color:#fff;padding:20px;';
    empty.textContent = 'Không có dữ liệu tin nhắn.';
    chatArea.appendChild(empty);
    return;
  }

  displayGroups.forEach(group => {
    const filtered = group.messages.filter((m, mIdx) => {
      const msgId = group.date + '_' + mIdx;
      if (currentTab === 'hearts' && !likedMessages.includes(msgId)) return false;
      if (kw && !(m.text && m.text.toLowerCase().includes(kw))) return false;
      return true;
    });
    if (!filtered.length) return;

    const dateEl = document.createElement('div');
    dateEl.className = 'date-badge';
    dateEl.textContent = group.date;
    dateEl.setAttribute('data-date-key', getDateKey(group.date));
    chatArea.appendChild(dateEl);

    let prevSender = null;
    let prevTime = null;

    filtered.forEach((msg, mIdx) => {
      const isMe = (msg.sender === 'me');
      const sender = isMe ? 'me' : 'delight';
      const isSame = (!isMe && prevSender === 'delight' && msg.time && msg.time === prevTime);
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
          b.textContent = userNickname || 'Tôi';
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

      const bubbleWrap = document.createElement('div');
      bubbleWrap.className = 'bubble-wrap';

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
          if (isVid) {
            const el = document.createElement('video');
            el.src = encodeURI(msg.media);
            el.controls = true;
            el.onclick = () => viewFull(msg.media);
            bubble.appendChild(el);
          } else {
            bubble.appendChild(createSmartImg(msg.media));
          }
          hasBody = true;
        }
      }

      if (msg.text) {
        const processedText = msg.text.replace(/\{nickname\}|\{\{nickname\}\}/gi, userNickname);
        processedText.split('\n').forEach(line => {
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
      bubbleWrap.appendChild(bubble);

      if (!isMe) {
        const msgId = group.date + '_' + mIdx;
        const hBtn = document.createElement('button');
        const isLiked = likedMessages.includes(msgId);
        hBtn.className = 'heart-btn' + (isLiked ? ' liked' : '');
        hBtn.textContent = isLiked ? '♥' : '♡';
        hBtn.onclick = () => toggleLike(msgId, hBtn);
        bubbleWrap.appendChild(hBtn);
      }

      col.appendChild(bubbleWrap);

      const full = transLines.join('\n');
      if (full && window.needsTranslation && window.needsTranslation(full)) {
        bubble.dataset.transText = full;
        const tBtn = document.createElement('button');
        tBtn.className = 'trans-btn';
        tBtn.textContent = 'Dịch sang tiếng Việt';
        tBtn.onclick = () => window.translateBubble(full, bubble, tBtn);
        col.appendChild(tBtn);
      }

      row.appendChild(col);
      chatArea.appendChild(row);
    });
  });

  if (autoTranslate) setTimeout(triggerVisibleTranslations, 60);
}

function openMedia() {
  const gallery = document.getElementById('gallery');
  gallery.innerHTML = '';
  const imgMap = window.EXACT_IMAGE_MAP || {};
  const unique = Object.values(imgMap).filter((v, i, a) => a.indexOf(v) === i);
  const all = unique.concat(["6a96d4e71660ab6f83fb5bcc.MP4", "6a96d5501397673da4192114.MP4", "6a96d74211347c5038b503d4.MP4", "6a96d79e3ee1d77aa01052be.MP4"]);
  all.forEach(src => {
    const isVid = src.toLowerCase().endsWith('.mp4');
    if (isVid) {
      const el = document.createElement('video');
      el.src = encodeURI(src);
      el.onclick = () => viewFull(src);
      gallery.appendChild(el);
    } else {
      gallery.appendChild(createSmartImg(src));
    }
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
  if (allGroups.length > 0) {
    const lastP = parseYMD(allGroups[allGroups.length - 1].date);
    if (lastP) {
      activeCalYear = lastP.y;
      activeCalMonth = lastP.m;
    }
  }
  renderOnThisDay();
  buildStickerDrawer();
  render();
});
