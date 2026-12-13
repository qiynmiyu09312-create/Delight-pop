window.TRANS_CACHE = JSON.parse(localStorage.getItem('delight_trans_cache') || '{}');

function saveTransCache() {
  try {
    var keys = Object.keys(window.TRANS_CACHE);
    if (keys.length > 500) {
      delete window.TRANS_CACHE[keys[0]];
    }
    localStorage.setItem('delight_trans_cache', JSON.stringify(window.TRANS_CACHE));
  } catch (e) {}
}

window.needsTranslation = function(text) {
  if (!text) return false;
  var hasKrJp = /[\uAC00-\uD7AF\u3040-\u30FF\u4E00-\u9FAF]/.test(text);
  var hasVi = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(text);
  var clean = text.replace(/\[Trả lời:.*?\]/g, '');
  var hasEn = !hasVi && /[a-zA-Z]{3,}/.test(clean);
  return hasKrJp || hasEn;
};

function fetchWithTimeout(url, ms) {
  return new Promise(function(resolve, reject) {
    var timer = setTimeout(function() { reject(new Error('Timeout')); }, ms || 6000);
    fetch(url).then(function(res) {
      clearTimeout(timer);
      if (!res.ok) reject(new Error('HTTP ' + res.status));
      else resolve(res.json());
    }).catch(function(err) {
      clearTimeout(timer);
      reject(err);
    });
  });
}

async function fetchGoogleMobile(cleanText) {
  var u = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=vi&dt=t&q=' + encodeURIComponent(cleanText);
  var data = await fetchWithTimeout(u, 5500);
  return (data[0] || []).map(function(x) { return x[0]; }).join('');
}

async function fetchLingvaMobile(cleanText) {
  var isKr = /[\uAC00-\uD7AF]/.test(cleanText);
  var isJp = /[\u3040-\u30FF]/.test(cleanText);
  var sl = isKr ? 'ko' : (isJp ? 'ja' : 'en');
  var u = 'https://lingva.ml/api/v1/' + sl + '/vi/' + encodeURIComponent(cleanText);
  var data = await fetchWithTimeout(u, 6500);
  return (data && data.translation) || '';
}

async function fetchMyMemoryMobile(cleanText) {
  var isKr = /[\uAC00-\uD7AF]/.test(cleanText);
  var isJp = /[\u3040-\u30FF]/.test(cleanText);
  var sl = isKr ? 'ko' : (isJp ? 'ja' : 'en');
  var u = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(cleanText) + '&langpair=' + sl + '|vi';
  var data = await fetchWithTimeout(u, 6500);
  return (data && data.responseData && data.responseData.translatedText) || '';
}

window.translateBubble = async function(text, el, btn) {
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Đang dịch...';
  }
  var cleanText = text.replace(/\[Trả lời:\s*/g, 'Trả lời: ').replace(/\]/g, '').trim();
  var vi = window.TRANS_CACHE[cleanText];

  if (!vi) {
    var providers = [fetchGoogleMobile, fetchLingvaMobile, fetchMyMemoryMobile];
    for (var i = 0; i < providers.length; i++) {
      try {
        var resText = await providers[i](cleanText);
        if (resText && resText.trim()) {
          vi = resText.trim();
          break;
        }
      } catch (e) {}
    }
    if (vi) {
      window.TRANS_CACHE[cleanText] = vi;
      saveTransCache();
    }
  }

  if (!vi) {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Thử dịch lại';
    } else {
      var errBox = el.querySelector('.trans-box');
      if (!errBox) {
        errBox = document.createElement('div');
        errBox.className = 'trans-box';
        el.appendChild(errBox);
      }
      errBox.textContent = '(Mạng yếu, bấm để thử lại)';
      errBox.style.cursor = 'pointer';
      errBox.onclick = function() { window.translateBubble(text, el, null); };
    }
    return;
  }

  if (btn) btn.remove();

  var box = el.querySelector('.trans-box');
  if (!box) {
    box = document.createElement('div');
    box.className = 'trans-box';
    el.appendChild(box);
  }
  box.textContent = vi;
};
