window.TRANS_CACHE = {};

window.needsTranslation = function(text) {
  if (!text) return false;
  var hasKrJp = /[\uAC00-\uD7AF\u3040-\u30FF\u4E00-\u9FAF]/.test(text);
  var hasVi = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(text);
  var clean = text.replace(/\[Trả lời:.*?\]/g, '');
  var hasEn = !hasVi && /[a-zA-Z]{3,}/.test(clean);
  return hasKrJp || hasEn;
};

async function fetchGoogleTrans(cleanText) {
  var u = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=vi&dt=t&q=' + encodeURIComponent(cleanText);
  var res = await fetch(u);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  var data = await res.json();
  return (data[0] || []).map(function(x) { return x[0]; }).join('');
}

async function fetchMyMemoryTrans(cleanText) {
  var isKr = /[\uAC00-\uD7AF]/.test(cleanText);
  var isJp = /[\u3040-\u30FF]/.test(cleanText);
  var sl = isKr ? 'ko' : (isJp ? 'ja' : 'en');
  var u = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(cleanText) + '&langpair=' + sl + '|vi';
  var res = await fetch(u);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  var data = await res.json();
  return (data && data.responseData && data.responseData.translatedText) || '';
}

window.translateBubble = async function(text, el, btn) {
  if (btn) btn.textContent = 'Đang dịch...';
  var cleanText = text.replace(/\[Trả lời:\s*/g, 'Trả lời: ').replace(/\]/g, '').trim();
  var vi = window.TRANS_CACHE[cleanText];

  if (!vi) {
    try {
      vi = await fetchGoogleTrans(cleanText);
    } catch (e1) {
      try {
        vi = await fetchMyMemoryTrans(cleanText);
      } catch (e2) {
        vi = '';
      }
    }
    if (vi) window.TRANS_CACHE[cleanText] = vi;
  }

  if (btn) btn.remove();
  if (!vi) {
    var errBox = el.querySelector('.trans-box');
    if (!errBox) {
      errBox = document.createElement('div');
      errBox.className = 'trans-box';
      el.appendChild(errBox);
    }
    errBox.textContent = '(Tạm thời không dịch được, thử lại sau)';
    return;
  }

  var box = el.querySelector('.trans-box');
  if (!box) {
    box = document.createElement('div');
    box.className = 'trans-box';
    el.appendChild(box);
  }
  box.textContent = vi;
};
