window.TRANS_CACHE = {};
window.TRANS_QUEUE = [];
window.TRANS_RUNNING = false;

window.needsTranslation = function(text) {
  if (!text) return false;
  const hasKrJp = /[\uAC00-\uD7AF\u3040-\u30FF\u4E00-\u9FAF]/.test(text);
  const hasVi = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(text);
  const clean = text.replace(/\[Trả lời:.*?\]/g, '');
  const hasEn = !hasVi && /[a-zA-Z]{3,}/.test(clean);
  return hasKrJp || hasEn;
};

async function requestTranslate(text) {
  if (window.TRANS_CACHE[text]) return window.TRANS_CACHE[text];
  try {
    const host = 'https://translate.' + 'googleapis.com';
    const path = '/translate_a/single?client=gtx&sl=auto&tl=vi&dt=t&q=' + encodeURIComponent(text);
    const res = await fetch(host + path);
    if (res.ok) {
      const data = await res.json();
      const vi = (data[0] || []).map(item => item[0]).join('');
      if (vi) {
        window.TRANS_CACHE[text] = vi;
        return vi;
      }
    }
  } catch (e) {}

  try {
    const langPair = /[\u3040-\u30FF]/.test(text) ? 'ja|vi' : (/[\uAC00-\uD7AF]/.test(text) ? 'ko|vi' : 'en|vi');
    const url2 = 'https://translated.net' + encodeURIComponent(text.slice(0, 450)) + '&langpair=' + langPair;
    const res2 = await fetch(url2);
    const data2 = await res2.json();
    const vi2 = data2 && data2.responseData && data2.responseData.translatedText;
    if (vi2) {
      window.TRANS_CACHE[text] = vi2;
      return vi2;
    }
  } catch (e) {}
  return '';
}

async function processQueue() {
  if (window.TRANS_RUNNING) return;
  window.TRANS_RUNNING = true;
  while (window.TRANS_QUEUE.length > 0) {
    const task = window.TRANS_QUEUE.shift();
    if (!document.body.contains(task.containerEl)) continue;
    const vi = await requestTranslate(task.text);
    if (task.btnEl) task.btnEl.remove();
    if (vi && vi.toLowerCase() !== task.text.toLowerCase()) {
      let box = task.containerEl.querySelector('.trans-box');
      if (!box) {
        box = document.createElement('div');
        box.className = 'trans-box';
        task.containerEl.appendChild(box);
      }
      box.textContent = vi;
    }
    await new Promise(r => setTimeout(r, 80));
  }
  window.TRANS_RUNNING = false;
}

window.translateBubble = function(text, containerEl, btnEl) {
  if (btnEl) btnEl.textContent = 'Đang dịch...';
  if (window.TRANS_CACHE[text]) {
    if (btnEl) btnEl.remove();
    const vi = window.TRANS_CACHE[text];
    if (vi && vi.toLowerCase() !== text.toLowerCase()) {
      let box = containerEl.querySelector('.trans-box');
      if (!box) {
        box = document.createElement('div');
        box.className = 'trans-box';
        containerEl.appendChild(box);
      }
      box.textContent = vi;
    }
    return;
  }
  window.TRANS_QUEUE.push({ text, containerEl, btnEl });
  processQueue();
};
