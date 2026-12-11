window.TRANS_CACHE = {};

window.needsTranslation = function(text) {
  if (!text) return false;
  var hasKrJp = /[\uAC00-\uD7AF\u3040-\u30FF\u4E00-\u9FAF]/.test(text);
  var hasVi = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(text);
  var clean = text.replace(/\[Trả lời:.*?\]/g, '');
  var hasEn = !hasVi && /[a-zA-Z]{3,}/.test(clean);
  return hasKrJp || hasEn;
};

window.translateBubble = async function(text, el, btn) {
  if (btn) btn.textContent = 'Đang dịch...';
  var cleanText = text.replace(/\[Trả lời:\s*/g, 'Trả lời: ').replace(/\]/g, '').trim();
  var vi = window.TRANS_CACHE[cleanText];

  if (!vi) {
    try {
      var u = 'https://' + 'translate.googleapis' + '.com/translate_a/single?client=gtx&sl=auto&tl=vi&dt=t&q=' + encodeURIComponent(cleanText);
      var res = await fetch(u);
      var data = await res.json();
      vi = (data[0] || []).map(function(x) { return x[0]; }).join('');
      if (vi) window.TRANS_CACHE[cleanText] = vi;
    } catch (e) {
      vi = '(Lỗi mạng: không thể dịch)';
    }
  }

  if (btn) btn.remove();
  if (!vi) return;

  var box = el.querySelector('.trans-box');
  if (!box) {
    box = document.createElement('div');
    box.className = 'trans-box';
    el.appendChild(box);
  }
  box.textContent = vi;
};
