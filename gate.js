/* Экран входа по коду. Код хранится не открытым текстом, а «отпечатком» (SHA-256).
   Важно: это защита от случайных глаз, а не настоящая защита — сайт статичный. */
(() => {
  'use strict';
  const H = '5c505da502ecf790fd690a48dd5806acf511e3503fe433a920d0307daf0f43e3';
  const KEY = 'sb_ok';
  const html = document.documentElement;
  const gate = document.getElementById('gate');
  let open;
  window.SB_GATE = new Promise(r => { open = r; });

  const ok = (() => { try { return sessionStorage.getItem(KEY) === H.slice(0, 16); } catch (e) { return false; } })();
  if (ok || !gate) { html.classList.remove('gated'); if (gate) gate.parentNode.removeChild(gate); open(); return; }

  const L = window.I18N || { ru: {}, kk: {} };
  const lang = () => (localStorage.getItem('sb_lang') === 'kk' ? 'kk' : 'ru');
  const tx = k => (L[lang()] && L[lang()][k]) || L.ru[k] || '';
  const $ = s => gate.querySelector(s);
  const form = $('.gate__form'), inp = $('#gateCode'), btn = $('.gate__go'), err = $('.gate__err'), eye = $('.gate__eye');

  function paint() {
    const l = lang();
    $('.gate__brand').textContent = tx('brand');
    $('.gate__title').innerHTML = tx('hero_title');
    $('.gate__lead').textContent = tx('gate_lead');
    $('label[for="gateCode"]').textContent = tx('gate_label');
    inp.placeholder = tx('gate_ph');
    $('.gate__go span').textContent = tx('gate_btn');
    if (err.textContent) err.textContent = tx('gate_err');
    eye.setAttribute('aria-label', tx(inp.type === 'password' ? 'gate_show' : 'gate_hide'));
    gate.querySelectorAll('.gate__lang button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === l)));
    gate.querySelector('.gate__lang').setAttribute('aria-label', tx('lang_label'));
  }

  // запасной отпечаток, если браузер не умеет SHA-256 (например, страница открыта как файл)
  const fnv = s => { let h = 0x811c9dc5; for (const c of s) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(16); };
  async function check(v) {
    if (window.crypto && crypto.subtle && window.TextEncoder) {
      const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v));
      return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('') === H;
    }
    return fnv(v) === '6b9c99ca';
  }

  function unlock() {
    try { sessionStorage.setItem(KEY, H.slice(0, 16)); } catch (e) { /* приватный режим: просто пускаем */ }
    gate.classList.add('is-ok');
    btn.disabled = true;
    const fast = matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(() => {
      html.classList.remove('gated');
      gate.classList.add('is-out');
      scrollTo(0, 0);
      open();
      setTimeout(() => gate.parentNode && gate.parentNode.removeChild(gate), fast ? 250 : 750);
    }, fast ? 120 : 380);
  }

  function fail() {
    err.textContent = tx('gate_err');
    form.classList.remove('is-bad'); void form.offsetWidth; form.classList.add('is-bad');
    inp.setAttribute('aria-invalid', 'true');
    inp.select();
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const v = inp.value.trim();
    if (!v) { inp.focus(); return; }
    btn.classList.add('is-busy');
    const good = await check(v);
    btn.classList.remove('is-busy');
    good ? unlock() : fail();
  });
  inp.addEventListener('input', () => {
    if (err.textContent) { err.textContent = ''; inp.removeAttribute('aria-invalid'); form.classList.remove('is-bad'); }
  });
  eye.addEventListener('click', () => {
    inp.type = inp.type === 'password' ? 'text' : 'password';
    eye.setAttribute('aria-pressed', String(inp.type === 'text'));
    paint(); inp.focus();
  });
  gate.querySelector('.gate__lang').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.dataset.lang === lang()) return;
    // переключаем язык всего сайта той же кнопкой, что в шапке
    const head = document.querySelector('.bar .lang button[data-lang="' + b.dataset.lang + '"]');
    if (head) head.click(); else localStorage.setItem('sb_lang', b.dataset.lang);
    paint();
  });

  paint();
  if (matchMedia('(hover: hover)').matches) inp.focus({ preventScroll: true });
})();
