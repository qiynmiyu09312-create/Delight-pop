window.TRANS_CACHE = {};

window.needsTranslation = function(text) {
  if (!text) return false;
  const hasKrJp = /[\uAC00-\uD7AF\u3040-\u30FF\u4E00-\u9FAF]/.test(text);
  const hasVi = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(text);
  const clean = text.replace(/\[Trả lời:.*?\]/g, '');
  const hasEn = !hasVi && /[a-zA-Z]{3,}/.test(clean);
  return hasKrJp || hasEn;
};

window.translateBubble = async function(text, containerEl, btnEl) {
  if (btnEl) btnEl.textContent = 'Đang dịch...';
  let vi = window.TRANS_CACHE[text];
  if (!vi) {
    try {
      const host = 'https://translate.' + 'googleapis.com';
      const path = '/translate_a/single?client=gtx&sl=auto&tl=vi&dt=t&q=' + encodeURIComponent(text);
      const res = await fetch(host + path);
      const data = await res.json();
      vi = (data[0] || []).map(item => item[0]).join('');
      if (vi) window.TRANS_CACHE[text] = vi;
    } catch (e) {
      vi = '(Không thể dịch lúc này)';
    }
  }
  if (btnEl) btnEl.remove();
  if (!vi || vi.toLowerCase() === text.toLowerCase()) return;
  let box = containerEl.querySelector('.trans-box');
  if (!box) {
    box = document.createElement('div');
    box.className = 'trans-box';
    containerEl.appendChild(box);
  }
  box.textContent = vi;
};
