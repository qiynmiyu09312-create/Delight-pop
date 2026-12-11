window.TRANS_CACHE = {};
window.TRANS_QUEUE = [];
window.TRANS_BUSY = false;

window.needsTranslation = function(text) {
  if (!text) return false;
  const hasKrJp = /[\uAC00-\uD7AF\u3040-\u30FF\u4E00-\u9FAF]/.test(text);
  const hasVi = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(text);
  const clean = text.replace(/\[Trả lời:.*?\]/g, '');
  const hasEn = !hasVi && /[a-zA-Z]{3,}/.test(clean);
  return hasKrJp || hasEn;
};

async function runTranslateQueue() {
  if (window.TRANS_BUSY) return;
  window.TRANS_BUSY = true;
  while (window.TRANS_QUEUE.length > 0) {
    const item = window.TRANS_QUEUE.shift();
    if (!document.body.contains(item.el)) continue;
    let vi = window.TRANS_CACHE[item.text];
    if (!vi) {
      try {
        const p1 = 'https://';
        const p2 = 'translate.googleapis';
        const p3 = '.com/translate_a/single?client=gtx&sl=auto&tl=vi&dt=t&q=';
        const r = await fetch(p1 + p2 + p3 + encodeURIComponent(item.text));
        const d = await r.json();
        vi = (d[0] || []).map(x => x[0]).join('');
        if (vi) window.TRANS_CACHE[item.text] = vi;
      } catch (e) {}
    }
    if (item.btn) item.btn.remove();
    if (vi && vi.toLowerCase() !== item.text.toLowerCase()) {
      let box = item.el.querySelector('.trans-box');
      if (!box) {
        box = document.createElement('div');
        box.className = 'trans-box';
        item.el.appendChild(box);
      }
      box.textContent = vi;
    }
    await new Promise(ok => setTimeout(ok, 120));
  }
  window.TRANS_BUSY = false;
}

window.translateBubble = function(text, el, btn) {
  if (btn) btn.textContent = 'Đang dịch...';
  window.TRANS_QUEUE.push({ text: text, el: el, btn: btn });
  runTranslateQueue();
};
