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

function detectLang(text) {
  if (/[\u3040-\u30FF]/.test(text)) return 'ja';
  if (/[\uAC00-\uD7AF]/.test(text)) return 'ko';
  return 'en';
}

async function fetchVi(text) {
  const cleanText = text.replace(/\[Trả lời:\s*/g, 'Trả lời: ').replace(/\]/g, '').trim();
  const srcLang = detectLang(cleanText);

  try {
    const m1 = 'https://';
    const m2 = 'api.mymemory';
    const m3 = '.translated.net/get?q=';
    const api1 = m1 + m2 + m3 + encodeURIComponent(cleanText.slice(0, 480)) + '&langpair=' + srcLang + '|vi';
    const res1 = await fetch(api1);
    if (res1.ok) {
      const data1 = await res1.json();
      const translated = data1 && data1.responseData && data1.responseData.translatedText;
      if (translated && !translated.includes('MYMEMORY WARNING')) {
        return translated;
      }
    }
  } catch (e) {}

  try {
    const p1 = 'https://';
    const p2 = 'translate.googleapis';
    const p3 = '.com/translate_a/single?client=gtx&sl=' + srcLang + '&tl=vi&dt=t&q=';
    const res2 = await fetch(p1 + p2 + p3 + encodeURIComponent(cleanText));
    if (res2.ok) {
      const data2 = await res2.json();
      const vi2 = (data2[0] || []).map(x => x[0]).join('');
      if (vi2) return vi2;
    }
  } catch (e) {}

  return '(Không thể dịch lúc này)';
}

async function runTranslateQueue() {
  if (window.TRANS_BUSY) return;
  window.TRANS_BUSY = true;
  while (window.TRANS_QUEUE.length > 0) {
    const item = window.TRANS_QUEUE.shift();
    if (!document.body.contains(item.el)) continue;

    let vi = window.TRANS_CACHE[item.text];
    if (!vi) {
      vi = await fetchVi(item.text);
      if (vi && !vi.startsWith('(Không')) {
        window.TRANS_CACHE[item.text] = vi;
      }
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
    await new Promise(ok => setTimeout(ok, 250));
  }
  window.TRANS_BUSY = false;
}

window.translateBubble = function(text, el, btn) {
  if (btn) btn.textContent = 'Đang dịch...';
  window.TRANS_QUEUE.push({ text: text, el: el, btn: btn });
  runTranslateQueue();
};
