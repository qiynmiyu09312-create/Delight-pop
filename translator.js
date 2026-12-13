window.TRANS_CACHE = JSON.parse(localStorage.getItem('delight_trans_cache') || '{}');

function saveTransCache() {
  try {
    var keys = Object.keys(window.TRANS_CACHE);
    if (keys.length > 600) delete window.TRANS_CACHE[keys[0]];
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

function jsonpRequest(url, callbackParamName) {
  return new Promise(function(resolve, reject) {
    var cbName = 'tr_cb_' + Date.now() + '_' + Math.floor(Math.random() * 100000);
    var script = document.createElement('script');
    var timer = setTimeout(function() {
      cleanup();
      reject(new Error('JSONP timeout'));
    }, 6000);

    function cleanup() {
      clearTimeout(timer);
      if (script.parentNode) script.parentNode.removeChild(script);
      try { delete window[cbName]; } catch (e) { window[cbName] = undefined; }
    }

    window[cbName] = function(data) {
      cleanup();
      resolve(data);
    };

    script.onerror = function() {
      cleanup();
      reject(new Error('JSONP error'));
    };

    var sep = url.indexOf('?') > -1 ? '&' : '?';
    script.src = url + sep + callbackParamName + '=' + cbName;
    document.head.appendChild(script);
  });
}

async function tryGoogleFetch(cleanText) {
  var u = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=vi&dt=t&q=' + encodeURIComponent(cleanText);
  var res = await fetch(u, { credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  var data = await res.json();
  return (data[0] || []).map(function(x) { return x[0]; }).join('');
}

async function tryGoogleDictChrome(cleanText) {
  var u = 'https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=auto&tl=vi&q=' + encodeURIComponent(cleanText);
  var res = await fetch(u, { credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  var data = await res.json();
  if (Array.isArray(data) && typeof data[0] === 'string') return data[0];
  if (Array.isArray(data) && Array.isArray(data[0])) return data[0][0];
  return '';
}

async function tryMyMemoryJsonp(cleanText) {
  var isKr = /[\uAC00-\uD7AF]/.test(cleanText);
  var isJp = /[\u3040-\u30FF]/.test(cleanText);
  var sl = isKr ? 'ko' : (isJp ? 'ja' : 'en');
  var u = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(cleanText) + '&langpair=' + sl + '|vi';
  var data = await jsonpRequest(u, 'callback');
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
    var methods = [tryGoogleFetch, tryGoogleDictChrome, tryMyMemoryJsonp];
    for (var i = 0; i < methods.length; i++) {
      try {
        var out = await methods[i](cleanText);
        if (out && out.trim()) {
          vi = out.trim();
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
      errBox.textContent = '(Bấm để dịch lại)';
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
