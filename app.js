(() => {
  'use strict';
  const D = window.DATA, L = window.I18N;
  const root = r => typeof r === 'string' ? document.querySelector(r) : r;
  const $ = (s, r = document) => root(r).querySelector(s);
  const $$ = (s, r = document) => [...root(r).querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // ?export=1 внутри скрытой рамки: страница для снимков слайдов — без анимаций, всё сразу на месте
  const EXPORT = /[?&]export=1(&|$)/.test(location.search) && window.parent !== window;
  if (EXPORT) document.documentElement.classList.add('is-export');

  /* ---------- Состояние ---------- */
  const st = {
    lang: localStorage.getItem('sb_lang') === 'kk' ? 'kk' : 'ru',
    flow: 0, channel: 1, risk: 'old', metric: 'appointments', nzSrc: 'all', nz: 'birth', nzT: '', nzAll: false, eaM: 'app', reason: 'front',
    region: null, pinned: false, sort: { key: 'appointments', dir: 'desc' },
    showAll: false,
    pm: window.PAYD.months - 1, mapM: window.PAYD.months - 1, acc: 'rb', typesAll: false, payFocus: false, accView: 'types', typeOpen: null, regAll: false, feeAll: false, hol: '9 мая'
  };
  const charts = {};

  /* ---------- Тексты и числа ---------- */
  const t = (k, vars) => {
    // window.DEMO ставит data.js с условными данными: тогда берём тексты с хвостом _demo
    if (window.DEMO && L.ru[k + '_demo']) k += '_demo';
    let s = (L[st.lang] && L[st.lang][k]) ?? L.ru[k] ?? k;
    if (vars) for (const [a, b] of Object.entries(vars)) s = s.replaceAll('{' + a + '}', b);
    return s;
  };
  const nf = new Intl.NumberFormat('ru-RU');
  const n = v => nf.format(Math.round(v));
  const fx = (v, d) => new Intl.NumberFormat('ru-RU', { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
  const d1 = v => new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v);
  const pct = (v, digits = 1) => new Intl.NumberFormat('ru-RU', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v) + '%';
  /* суммы от 1000 млрд показываем в триллионах: 1 500,0 млрд → 1,500 трлн */
  const money = v => v >= 1000 ? { v: v / 1000, dec: 3, u: t('trln') } : { v, dec: 1, u: t('bln') };
  const people = k => k >= 1000 ? d1(k / 1000) + ' ' + t('mln') : d1(k) + ' ' + t('thous');
  const lbl = (dict, id) => (dict[id] && dict[id][st.lang]) || id;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const css = getComputedStyle(document.documentElement);
  // запасные значения: если скрипт успел запуститься раньше стилей, цвета не пропадут
  const FALLBACK = { ink: '#e9f5ef', 'ink-soft': '#9fbcaf', 'ink-faint': '#6f8f81', accent: '#35c48f', 'accent-2': '#7be0b4', gold: '#f2bb4f', sky: '#55c6dc', coral: '#f27d6c', violet: '#a490f6' };
  const C = k => css.getPropertyValue('--' + k).trim() || FALLBACK[k];
  const COL = {
    ink: C('ink'), soft: C('ink-soft'), faint: C('ink-faint'), accent: C('accent'), accent2: C('accent-2'),
    gold: C('gold'), sky: C('sky'), coral: C('coral'), violet: C('violet'), line: 'rgba(214,255,236,.07)'
  };
  const hexA = (h, a) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h).trim()); if (!m) return h; const v = parseInt(m[1], 16); return `rgba(${v >> 16},${(v >> 8) & 255},${v & 255},${a})`; };
  const vgrad = (c, a1, a2) => ({ type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: hexA(c, a1) }, { offset: 1, color: hexA(c, a2) }] });
  const glow = (c, w = 2.5) => ({ width: w, color: c, shadowBlur: 14, shadowColor: hexA(c, .55), cap: 'round' });
  const axisX = xs => ({ type: 'category', data: xs, boundaryGap: false, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: COL.faint, margin: 12 } });
  const axisY = f => ({ type: 'value', splitLine: { lineStyle: { color: COL.line, type: [3, 5] } }, axisLabel: { color: COL.faint, formatter: f } });
  const ptr = { type: 'line', lineStyle: { color: 'rgba(214,255,236,.25)', type: [3, 4] } };
  /* клик по любому месту графика = выбор месяца */
  const monthClick = (c, fn) => c.getZr().on('click', e => {
    if (!c.containPixel('grid', [e.offsetX, e.offsetY])) return;
    const v = c.convertFromPixel({ gridIndex: 0 }, [e.offsetX, e.offsetY]); if (v && v[0] != null) fn(Math.max(0, Math.min(PD.months - 1, Math.round(v[0]))));
  });
  const CH_COL = { con: COL.coral, proactive: COL.accent, pep: COL.sky, mobile: COL.violet, composite: COL.gold };

  /* ---------- Счётчики ---------- */
  const counted = new WeakSet();
  function setCount(el, animate) {
    const v = +el.dataset.count, dec = +(el.dataset.dec || 0), suf = el.dataset.suf || '', from = +(el.dataset.from || 0);
    const out = x => (dec ? fx(x, dec) : n(x)) + suf;
    if (!animate || reduced || counted.has(el)) { el.textContent = out(v); counted.add(el); return; }
    counted.add(el);
    const dur = el.dataset.from ? 800 : 1500, t0 = performance.now();
    const step = now => {
      const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 4);
      el.textContent = out(from + (v - from) * e);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    setTimeout(() => { if (el.isConnected) el.textContent = out(v); }, dur + 120);   // страховка, если вкладка в фоне
  }
  const num = (v, opts = {}) =>
    `<span data-count="${v}"${opts.dec ? ` data-dec="${opts.dec}"` : ''}${opts.suf ? ` data-suf="${esc(opts.suf)}"` : ''}>${opts.dec ? fx(v, opts.dec) : n(v)}${opts.suf || ''}</span>`;
  function armCounters(root) {
    $$('[data-count]', root).forEach(el => {
      const host = el.closest('.is-in');
      if (host) setCount(el, false); else { el.textContent = el.dataset.dec ? fx(0, +el.dataset.dec) : '0'; pending.add(el); }
    });
  }
  const pending = new Set();

  const delta = (now, prev, goodWhenUp = null) => {
    const diff = now - prev, p = prev ? diff / prev * 100 : 0;
    const cls = goodWhenUp === null || diff === 0 ? 'flat' : (diff > 0) === goodWhenUp ? 'up' : 'down';
    const arrow = diff > 0 ? '↑' : diff < 0 ? '↓' : '→';
    return `<span class="delta delta--${cls}">${arrow} ${pct(Math.abs(p))}</span>`;
  };

  /* ---------- Переводы в HTML ---------- */
  function applyI18n() {
    document.documentElement.lang = st.lang === 'kk' ? 'kk' : 'ru';
    document.title = t('doc_title');
    $$('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    $$('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
    $$('[data-period]').forEach(el => { el.textContent = D.period[st.lang]; });
    $$('.lang button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === st.lang)));
    $('.lang').setAttribute('aria-label', t('lang_label'));
  }

  /* ---------- 1. KPI ---------- */
  function renderKpis() {
    const types = D.paymentTypes, first = types[0][1], last = types[types.length - 1][1];
    $('#kpis').innerHTML = [
      `<div class="kpi kpi--accent" style="--i:0"><div class="kpi__v">${num(D.services)}</div><div class="kpi__l">${t('kpi_services')}</div><div class="kpi__n">${D.period[st.lang]}</div></div>`,
      `<div class="kpi" style="--i:1"><div class="kpi__v">${num(D.appointments)}</div><div class="kpi__l">${t('kpi_appointments')}</div><div class="kpi__n">${delta(D.appointments, D.appointmentsPrev)} ${t('vs_prev')}</div></div>`,
      `<div class="kpi" style="--i:2"><div class="kpi__v">${num(last)}</div><div class="kpi__l">${t('kpi_types')}</div><div class="kpi__n">${t('kpi_types_note', { v: first })}</div></div>`,
      `<div class="kpi" style="--i:3"><div class="kpi__v">${num(D.refusalsByGK)}</div><div class="kpi__l">${t('kpi_gk')}</div><div class="kpi__n">${t('kpi_gk_note', { v: n(D.refusals) })}</div></div>`
    ].join('');
    armCounters($('#kpis'));
  }

  /* ---------- 2. Потоки ---------- */
  function seg(host, items, active, onPick) {
    host.innerHTML = items.map(([id, text]) =>
      `<button type="button" role="tab" data-id="${id}" aria-selected="${id === active}">${esc(text)}</button>`).join('');
    host.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      $$('button', host).forEach(x => x.setAttribute('aria-selected', String(x === b)));
      onPick(b.dataset.id);
    };
  }
  function renderFlowTabs() {
    seg($('#flowTabs'), D.flows.map((f, i) => [String(i), t('flow_' + f.id)]), String(st.flow), id => { st.flow = +id; renderFlows(true); });
  }
  function renderFlows(animate) {
    const f = D.flows[st.flow];
    const max = Math.max(...f.items.map(i => i.sum)), tot = money(f.total);
    $('#flowPanel').innerHTML = `
      <div class="flows__total">
        <div class="flows__big">${num(tot.v, { dec: tot.dec })}<small>${tot.u} · ${t('flow_total')}</small></div>
        <div class="flows__people"><b>${people(f.people)}</b><span>${t('flow_people')}</span></div>
      </div>
      <ol class="frows">${f.items.map((it, i) => `
        <li class="frow" style="--i:${i}">
          <span class="frow__name">${t('f_' + it.id)}</span>
          <span class="frow__sum">${(m => fx(m.v, m.dec) + '<small>' + m.u + '</small>')(money(it.sum))}</span>
          <span class="frow__meta">${people(it.people)} ${t('u_' + it.unit)}</span>
          <span class="frow__share">${t('share')} ${pct(it.sum / f.total * 100)}</span>
          <span class="frow__bar"><i style="--w:${Math.max(it.sum / max, .006)}"></i></span>
        </li>`).join('')}
      </ol>`;
    const list = $('.frows', '#flowPanel');
    if ($('#flowPanel').classList.contains('is-in')) {
      if (animate) { void list.offsetWidth; requestAnimationFrame(() => list.classList.add('is-in')); }
      else list.classList.add('is-in');
      $$('[data-count]', '#flowPanel').forEach(el => { counted.delete(el); setCount(el, animate); });
    } else armCounters($('#flowPanel'));
  }

  function renderGrowthText() {
    const p = D.paymentTypes, a = p[0][1], b = p[p.length - 1][1], y = p[p.length - 1][0];
    $('#growthTitle').innerHTML = t('growth_title', { b });
    $('#growthLead').textContent = t('growth_lead', { a, b, y });
  }

  const baseText = { color: COL.soft, fontFamily: 'Golos Text, system-ui, sans-serif' };
  const tooltipBase = {
    backgroundColor: 'rgba(12,27,21,.96)', borderColor: 'rgba(214,255,236,.14)', borderWidth: 1, padding: [10, 14],
    textStyle: { color: COL.ink, fontFamily: 'Golos Text, system-ui, sans-serif', fontSize: 13 },
    extraCssText: 'border-radius:12px;box-shadow:0 18px 40px -12px rgba(0,0,0,.6);'
  };

  function growthOption() {
    const p = D.paymentTypes;
    return {
      textStyle: baseText, animationDuration: 2600, animationEasing: 'cubicInOut',
      grid: { left: 8, right: 70, top: 40, bottom: 8, containLabel: true },
      tooltip: { ...tooltipBase, trigger: 'axis', axisPointer: ptr, formatter: ps => `<b>${ps[0].value[0]}</b> · ${ps[0].value[1]} ${t('growth_unit')}` },
      xAxis: { type: 'value', min: 1997, max: 2027, interval: 5, axisLine: { show: false }, axisTick: { show: false }, splitLine: { show: false }, axisLabel: { color: COL.faint, formatter: v => (v % 5 === 0 ? v : '') } },
      yAxis: { ...axisY(), min: 0, max: 90, interval: 30 },
      series: [{
        type: 'line', data: p.map(([y, v], i) => i === p.length - 1 ? { value: [y, v], label: { show: false } } : [y, v]), symbol: 'circle', symbolSize: 8, smooth: 0.3,
        lineStyle: { ...glow(COL.accent, 3.5), color: { type: 'linear', x: 0, y: 0, x2: 1, y2: 0, colorStops: [{ offset: 0, color: COL.sky }, { offset: .6, color: COL.accent }, { offset: 1, color: COL.gold }] } },
        itemStyle: { color: COL.accent2, borderColor: '#08130f', borderWidth: 2 },
        label: { show: true, position: 'top', color: COL.soft, fontSize: 11, distance: 9 },
        endLabel: { show: true, valueAnimation: true, color: COL.gold, fontFamily: 'Unbounded', fontSize: 20, fontWeight: 500, distance: 10, formatter: q => q.value[1] },
        labelLayout: { hideOverlap: true },
        areaStyle: { color: vgrad(COL.accent, .32, 0) }
      }, {
        type: 'effectScatter', data: [p[p.length - 1]], symbolSize: 14, rippleEffect: { scale: 3.2, brushType: 'stroke', period: 3 },
        itemStyle: { color: COL.gold, shadowBlur: 12, shadowColor: hexA(COL.gold, .7) }, z: 5, animationDelay: 2400
      }]
    };
  }

  /* ---------- 3. Каналы ---------- */
  const chTotal = () => D.channels.reduce((s, c) => s + c.value, 0);
  function renderChannels() {
    const total = chTotal();
    $('#chList').innerHTML = D.channels.map((c, i) => `
      <button type="button" class="chbtn" role="tab" data-i="${i}" aria-selected="${i === st.channel}" style="--c:${CH_COL[c.id]}">
        <span class="chbtn__dot"></span><span class="chbtn__name">${t('ch_' + c.id)}</span>
        <span class="chbtn__v">${n(c.value)}</span><span class="chbtn__p">${pct(c.value / total * 100)}</span>
      </button>`).join('');
    $('#chList').onclick = e => { const b = e.target.closest('.chbtn'); if (b) pickChannel(+b.dataset.i); };
    renderChDetail(false);
    renderShares();
  }
  function renderShares() {
    const total = chTotal(), host = $('#shares');
    host.innerHTML = `<div class="shares__h"><span>${t('sh_title')}</span><b>${n(total)}</b></div><div class="shares__col">` +
      D.channels.map((c, i) => { const p = c.value / total * 100; return `<button type="button" class="sh${p < 11 ? ' sh--sm' : ''}" data-i="${i}" aria-pressed="${i === st.channel}" style="--c:${CH_COL[c.id]};--i:${i};flex-grow:${c.value}">
        <span class="sh__t"><span class="sh__n">${t('ch_' + c.id)}</span><span class="sh__v">${n(c.value)}</span></span><span class="sh__p">${pct(p)}</span></button>`; }).join('') + '</div>';
    host.onclick = e => { const b = e.target.closest('.sh'); if (b) pickChannel(+b.dataset.i); };
  }
  function pickChannel(i) {
    if (i === st.channel) return;
    st.channel = i; st.showAll = false;
    $$('.chbtn').forEach(b => b.setAttribute('aria-selected', String(+b.dataset.i === i)));
    renderChDetail(true);
    $$('#shares .sh').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.i === i)));
  }
  function barsHTML(items, dict, color, limit) {
    const max = Math.max(...items.map(x => x[1]));
    const list = limit ? items.slice(0, limit) : items;
    return list.map(([id, v], i) => `
      <li class="bar-row" style="--i:${i};--c:${color}">
        <span class="bar-row__name">${esc(lbl(dict, id))}</span><span class="bar-row__v">${n(v)}</span>
        <span class="bar-row__track"><i style="--w:${Math.max(v / max, .008)}"></i></span>
      </li>`).join('');
  }
  function renderChDetail(swap) {
    const c = D.channels[st.channel], el = $('#chDetail'), total = chTotal();
    const LIMIT = 7;
    let body;
    if (!c.items.length) body = `<p class="chdetail__note">${t('ch_con_note')}</p>`;
    else {
      body = `<ol class="bars">${barsHTML(c.items, PAY, CH_COL[c.id], st.showAll ? 0 : LIMIT)}</ol>`;
      if (c.items.length > LIMIT) body += `<button type="button" class="more" id="chMore">${st.showAll ? t('collapse') : t('show_all', { n: c.items.length })}</button>`;
    }
    el.innerHTML = `<div class="chdetail__head"><h3>${t('ch_' + c.id)}</h3><span>${n(c.value)} · ${pct(c.value / total * 100)}</span></div>${body}`;
    const bars = $('.bars', el);
    if (bars) requestAnimationFrame(() => requestAnimationFrame(() => bars.classList.add('is-in')));
    const more = $('#chMore');
    if (more) more.onclick = () => { st.showAll = !st.showAll; renderChDetail(false); };
    if (swap) { el.classList.remove('is-swap'); void el.offsetWidth; el.classList.add('is-swap'); }
  }

  /* ---------- 4. Регионы ---------- */
  const B = D.branches.map(r => ({
    code: r[0], app: r[1], ref: r[2], appPrev: r[3], refPrev: r[4],
    back: r[5], front: r[6], backPrev: r[7], frontPrev: r[8],
    get rate() { return this.ref / this.app * 100; },
    get ret() { return this.back + this.front; },
    get retPrev() { return this.backPrev + this.frontPrev; }
  }));
  const byCode = Object.fromEntries(B.map(b => [b.code, b]));
  const METRICS = {
    appointments: { val: b => b.app, fmt: n, colors: ['#123a2c', '#35c48f', '#b8f5d8'] },
    refusals:     { val: b => b.ref, fmt: n, colors: ['#2a2a1f', '#d99a3e', '#ffd88a'] },
    refusal_rate: { val: b => b.rate, fmt: v => pct(v), colors: ['#1e2a2a', '#c96a5b', '#ffb4a3'] },
    returns:      { val: b => b.ret, fmt: n, colors: ['#1c2236', '#7e6be0', '#d6ccff'] },
    pay:          { val: b => regPay(RIDX[b.code], st.mapM), fmt: v => tgs(v), colors: ['#0e2c2a', '#26ad98', '#c6f6ea'], range: () => PAY_RANGE },
    growth:       { val: b => (b.app / b.appPrev - 1) * 100, fmt: v => (v > 0 ? '+' : v < 0 ? '−' : '') + pct(Math.abs(v)), colors: ['#e0705f', '#1f3b31', '#7be0b4'],
                    range: () => { const a = Math.max(...B.map(b => Math.abs(b.app / b.appPrev - 1) * 100)); return [-a, a]; } }
  };
  const CITY = { KZ71: [71.45, 51.15], KZ75: [76.92, 43.25], KZ79: [69.6, 42.33] };
  const regionName = code => (window.BRANCH[code] || {})[st.lang] || code;
  const fullParts = code => ((window.REGFULL || {})[code] || {})[st.lang] || [regionName(code)];
  const fullName = code => cap(fullParts(code).join(' '));
  const OBL = /^(область|облысы)$/;

  function renderMetricTabs() {
    seg($('#metricTabs'), Object.keys(METRICS).map(k => [k, t('m_' + k)]), st.metric, id => {
      if (id !== 'pay') tlStop();
      st.metric = id; updateMap(); renderTable();
    });
  }
  function mapPeriod() {
    $('#mapTl').hidden = st.metric !== 'pay'; $('#mapPer').hidden = st.metric === 'pay';
    $('#mapPer').textContent = t('map_per', { p: D.period[st.lang] });
  }
  /* Карта всегда в своих пропорциях, по центру окна — в любом размере */
  let KZ_A = 0;
  function mapBox() {
    if (!KZ_A) { const xs = [], ys = []; for (const f of window.KZ_GEO.features) f.geometry.coordinates.flat(2).forEach(q => { xs.push(q[0]); ys.push(q[1]); });
      KZ_A = (Math.max(...xs) - Math.min(...xs)) * .68 / (Math.max(...ys) - Math.min(...ys)); }
    const el = $('#mapChart'), tp = !isFull() || innerWidth <= 760 ? 24 : innerWidth <= 1100 ? 150 : 110, W = Math.max(el.clientWidth - 32, 100), H = Math.max(el.clientHeight - tp - 56, 80);
    const w = Math.min(W, H * KZ_A), h = w / KZ_A;
    return { left: Math.round((el.clientWidth - w) / 2), top: Math.round(tp + (H - h) / 2), width: Math.round(w), height: Math.round(h) };
  }
  function mapOption() {
    const m = METRICS[st.metric];
    const vals = B.map(m.val), [min, max] = m.range ? m.range() : [Math.min(...vals), Math.max(...vals)];
    const legend = $('#mapLegend');
    mapPeriod();
    legend.style.setProperty('--l0', m.colors[0]); legend.style.setProperty('--l1', m.colors[2]);
    legend.innerHTML = `<span>${m.fmt(min)}</span><i></i><span>${m.fmt(max)}</span>`;
    return {
      textStyle: baseText, animationDurationUpdate: 0,
      tooltip: { ...tooltipBase, trigger: 'item', formatter: p => byCode[p.name] ? tipRegion(p.name) : '' },
      geo: {
        map: 'kz', roam: false, aspectScale: 0.68, ...mapBox(),
        selectedMode: false,
        itemStyle: { borderColor: 'rgba(8,19,15,.9)', borderWidth: 1.2, areaColor: '#163026' },
        emphasis: { label: { show: lblOn(), color: '#08130f', textShadowBlur: 0, rich: lblRich('#08130f') }, itemStyle: { areaColor: 'rgba(233,245,239,.88)', borderColor: '#e9f5ef', borderWidth: 1.5 } },
        regions: regionsOpt(),
        label: { show: lblOn(), formatter: p => CITY[p.name] || !byCode[p.name] ? '' : fullParts(p.name).map(x => `{${OBL.test(x) ? 'o' : 'n'}|${x}}`).join('\n') + `\n{v|${m.fmt(m.val(byCode[p.name]))}}`,
          color: COL.ink, textShadowColor: 'rgba(4,10,8,.9)', textShadowBlur: 6, rich: lblRich(COL.ink) }
      },
      series: [
        { type: 'map', geoIndex: 0, emphasis: { disabled: true }, select: { disabled: true }, data: B.map(b => ({ name: b.code, value: m.val(b) })) },
        { type: 'effectScatter', coordinateSystem: 'geo', zlevel: 2, rippleEffect: { scale: 3.2, brushType: 'stroke', period: 4 },
          symbolSize: 11, itemStyle: { color: COL.ink, borderColor: '#08130f', borderWidth: 2 },
          tooltip: { formatter: p => tipRegion(p.name) },
          label: { show: true, position: 'right', color: COL.ink, fontSize: 12, fontWeight: 600, textBorderColor: 'rgba(8,19,15,.95)', textBorderWidth: 3,
            formatter: p => regionName(p.name).replace(/^г\. /, '').replace(/ қ\.$/, '') + (lblOn() ? ' · ' + m.fmt(m.val(byCode[p.name])) : '') },
          data: Object.entries(CITY).map(([code, xy]) => ({ name: code, value: xy })) }
      ]
    };
  }
  /* Подписи с цифрами внутри регионов — когда карта достаточно широкая */
  const lblOn = () => { const el = $('#mapChart'); return (el ? el.clientWidth : innerWidth) >= 600; };
  const lblRich = c => ({ n: { color: c, fontSize: 11.5, fontWeight: 600, lineHeight: 14, fontFamily: 'Golos Text, system-ui, sans-serif' },
    o: { color: c, fontSize: 9.5, lineHeight: 12, opacity: .6, fontFamily: 'Golos Text, system-ui, sans-serif' },
    v: { color: c, fontSize: 12.5, fontWeight: 500, lineHeight: 19, fontFamily: 'Unbounded, Golos Text, sans-serif' } });
  const sgn = v => (v > 0 ? '+' : v < 0 ? '−' : '') + pct(Math.abs(v));
  function tipRegion(code) {
    const b = byCode[code], i = RIDX[code], mm = st.mapM, pay = regPay(i, mm), ppl = regPay(i, mm, 0);
    const row = (l, v, x = '') => `<tr><td>${l}</td><td><b>${v}</b>${x ? ` <small>${x}</small>` : ''}</td></tr>`;
    return `<b class="tip__h">${esc(fullName(code))}</b><table class="tip">` +
      row(t('m_appointments'), n(b.app), sgn((b.app / b.appPrev - 1) * 100) + ' ' + t('vs25s')) +
      row(t('m_refusals'), n(b.ref), sgn((b.ref / b.refPrev - 1) * 100) + ' ' + t('vs25s')) +
      row(t('m_refusal_rate'), pct(b.rate)) + row(t('m_returns'), n(b.ret)) +
      row(t('tip_pay', { m: mon(mm, 'short') }), tgs(pay), ppl ? cnts(ppl) + ' ' + t('ppl') : '') +
      `</table><span class="tip__f">${t('tip_click')}</span>`;
  }

  /* Цвета регионов считаем сами, чтобы плавно перетекать от одного показателя к другому */
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const rgb = c => `rgb(${c.map(Math.round).join(',')})`;
  const BASE = hex('#163026');
  let shown = {}, lon = null, mapAnim = 0;
  function targetColors() {
    const m = METRICS[st.metric], vals = B.map(m.val), [min, max] = m.range ? m.range() : [Math.min(...vals), Math.max(...vals)];
    const stops = m.colors.map(hex), out = {};
    for (const b of B) {
      const k = max > min ? (m.val(b) - min) / (max - min) : 0;
      out[b.code] = k < .5 ? mix(stops[0], stops[1], k * 2) : mix(stops[1], stops[2], (k - .5) * 2);
    }
    return out;
  }
  const LBL_OFF = { KZ61: [-6, -26], KZ19: [-8, -6] };   // подписи, которые иначе наезжают на города
  function regionsOpt() {
    return B.map(b => {
      const on = st.pinned && st.region === b.code;
      const c = shown[b.code] || BASE, light = (c[0] * .299 + c[1] * .587 + c[2] * .114) / 255 > .5;   // светлая заливка — тёмная подпись
      return { name: b.code, itemStyle: { areaColor: rgb(c), borderColor: on ? COL.gold : 'rgba(8,19,15,.9)', borderWidth: on ? 3 : 1.2, opacity: st.region && !on ? .55 : 1 },
        label: { color: light ? '#08130f' : COL.ink, textShadowBlur: light ? 0 : 6, rich: lblRich(light ? '#08130f' : COL.ink), offset: LBL_OFF[b.code] || [0, 0] } };
    });
  }
  function paintRegions() { if (charts.map) charts.map.setOption({ geo: { regions: regionsOpt() } }); }
  function tweenMap(fast) {
    if (EXPORT) { Object.assign(shown, targetColors()); paintRegions(); return; }
    if (!lon) {   // середина каждого региона по долготе — для «волны» с запада на восток
      lon = {};
      for (const f of window.KZ_GEO.features) {
        const xs = f.geometry.coordinates.flat(2).map(p => p[0]);
        lon[f.properties.name] = (Math.min(...xs) + Math.max(...xs)) / 2;
      }
    }
    const from = { ...shown }, to = targetColors();
    const lmin = Math.min(...Object.values(lon)), lmax = Math.max(...Object.values(lon));
    const dur = reduced ? 300 : fast ? 650 : 800, spread = reduced ? 0 : fast ? 260 : 450, t0 = performance.now();
    cancelAnimationFrame(mapAnim);
    const step = now => {
      let done = true;
      for (const b of B) {
        const delay = spread * (lon[b.code] - lmin) / (lmax - lmin);
        const p = Math.max(0, Math.min(1, (now - t0 - delay) / dur));
        if (p < 1) done = false;
        const e = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        shown[b.code] = mix(from[b.code] || BASE, to[b.code], e);
      }
      paintRegions();
      if (!done) mapAnim = requestAnimationFrame(step);
    };
    mapAnim = requestAnimationFrame(step);
    clearTimeout(tweenMap.safe);   // страховка: если вкладка была в фоне, всё равно прийти к нужным цветам
    tweenMap.safe = setTimeout(() => { cancelAnimationFrame(mapAnim); Object.assign(shown, to); paintRegions(); }, dur + spread + 250);
  }
  function updateMap(fast) { renderPicker(); if (charts.map) { charts.map.setOption(mapOption()); tweenMap(fast); } }

  /* Досье: вся информация о выбранном регионе (или о стране целиком, если регион не выбран) */
  const regAcc = (idx, k, m, met = 1) => accOk(k, m) ? idx.reduce((a, i) => a + ((PD.acc[k].reg[m][i] || [0, 0])[met] || 0), 0) : 0;
  function dsData(code) {
    const list = code ? [byCode[code]] : B, S = f => list.reduce((a, b) => a + f(b), 0);
    return { app: S(b => b.app), appPrev: S(b => b.appPrev), ref: S(b => b.ref), refPrev: S(b => b.refPrev), ret: S(b => b.ret), retPrev: S(b => b.retPrev),
      back: S(b => b.back), front: S(b => b.front), idx: code ? [RIDX[code]] : CODES.map((_, i) => i) };
  }
  function buildDossier() {
    $('#dossier').innerHTML = `<div class="ds__head" id="dsHead"></div><div class="ds__stats" id="dsStats"></div>
      <div class="ds__grid">
        <div class="ds__p ds__p--wide"><div class="panel__head"><h4>${'<span data-i18n="ds_months"></span>'}</h4><span id="dsMonNote"></span></div><div class="chart chart--ds" id="dsChart" role="img"></div></div>
        <div class="ds__p" id="dsAcc"></div>
        <div class="ds__p" id="dsNz"></div>
        <div class="ds__p" id="dsCmp"></div>
      </div>`;
  }
  function renderDossier(swap) {
    const code = st.region, d = dsData(code), all = dsData(null), m = st.mapM, el = $('#dossier');
    const rank = code ? [...B].sort((a, b) => b.app - a.app).findIndex(b => b.code === code) + 1 : 0;
    const ytdOf = idx => { let v = 0; for (let q = 0; q <= m; q++) ACC_IDS.forEach(k => v += regAcc(idx, k, q)); return v; };
    const ytd = ytdOf(d.idx), ytdAll = ytdOf(all.idx), sumM = ACC_IDS.reduce((a, k) => a + regAcc(d.idx, k, m), 0), ppl = ACC_IDS.reduce((a, k) => a + regAcc(d.idx, k, m, 0), 0);
    const rate = d.ref / d.app * 100, rateAll = all.ref / all.app * 100, rate25 = d.refPrev / d.appPrev * 100;
    $('#dsHead').innerHTML = `<div class="ds__title"><span class="ds__kicker">${t(code ? 'ds_region' : 'ds_country')}</span><h3>${esc(code ? fullName(code) : t('ds_all'))}</h3></div>` +
      (code ? `<div class="ds__chips"><span class="ds__chip">${t('ds_rank', { r: rank, n: B.length })}</span><span class="ds__chip">${t('ds_share', { p: pct(d.app / all.app * 100) })}</span>
        <span class="ds__nav"><button type="button" class="ds__arr" data-d="-1" aria-label="${t('ds_prev')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button><button type="button" class="ds__arr" data-d="1" aria-label="${t('ds_next')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button></span>
        <button type="button" class="more more--sm ds__go">${t('ds_go')}</button><button type="button" class="more more--sm ds__reset">${t('ds_reset')}</button></div>` : `<p class="ds__hint">${t('ds_hint')}</p>`);
    const stat = (v, l, x, c) => `<div class="dstat"${c ? ` style="--c:${c}"` : ''}><b>${v}</b><span>${l}</span>${x ? `<div class="dstat__x">${x}</div>` : ''}</div>`;
    $('#dsStats').innerHTML = [
      stat(n(d.app), t('m_appointments'), delta(d.app, d.appPrev) + ' ' + t('vs25s'), COL.accent),
      stat(n(d.ref), t('m_refusals'), delta(d.ref, d.refPrev, false) + ' ' + t('vs25s'), COL.gold),
      stat(pct(rate), t('m_refusal_rate'), code ? `<small>${t('ds_avg', { p: pct(rateAll) })}</small>` : `<small>${t('ds_was', { p: pct(rate25) })}</small>`, COL.coral),
      stat(n(d.ret), t('m_returns'), d.retPrev ? delta(d.ret, d.retPrev, false) + ' ' + t('vs25s') : '', COL.violet),
      stat(tgs(ytd), t('ds_ytd', { m: mon(m) }), code ? `<small>${t('ds_of', { p: pct(ytd / ytdAll * 100) })}</small>` : '', COL.sky),
      stat(cnts(ppl), t('ds_ppl', { m: mon(m) }), ppl ? `<small>${t('ds_avgpay', { v: tgs(sumM / ppl) })}</small>` : '', '#5fd4c4')
    ].join('');
    $('#dsMonNote').textContent = t('ds_mon_note');
    // счета за месяц
    const acc = ACC_IDS.map(k => [k, regAcc(d.idx, k, m), regAcc(d.idx, k, m, 0)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]), at = acc.reduce((a, x) => a + x[1], 0) || 1;
    $('#dsAcc').innerHTML = `<div class="panel__head"><h4>${t('ds_acc', { m: mon(m) })}</h4><span>${tgs(sumM)}</span></div>
      <ol class="bars">${acc.map(([k, v, c], i) => `<li class="bar-row bar-row--dot" style="--i:${i};--c:${ACC_COL[k]}"><span class="bar-row__name">${esc(lbl(window.ACC, k + '_s'))}</span><span class="bar-row__v"><small>${tgs(v)}</small>${pct(v / at * 100)}</span><span class="bar-row__track"><i style="--w:${Math.max(v / acc[0][1], .01)}"></i></span></li>`).join('')}</ol>`;
    // назначения по этапам жизни
    const nz = LIFE.map(([id, c, ids]) => [id, c, NZ.filter(x => ids.includes(x.id)).reduce((a, x) => a + d.idx.reduce((q, i) => q + Math.max(x.regs[i], 0), 0), 0)]).filter(x => x[2] > 0).sort((a, b) => b[2] - a[2]);
    const nt = nz.reduce((a, x) => a + x[2], 0) || 1;
    $('#dsNz').innerHTML = `<div class="panel__head"><h4>${t('ds_nz')}</h4><span>${n(nt)}</span></div>
      <ol class="bars">${nz.map(([id, c, v], i) => `<li class="bar-row bar-row--dot" style="--i:${i};--c:${c}"><span class="bar-row__name">${t('lf_' + id)}</span><span class="bar-row__v"><small>${n(v)}</small>${pct(v / nt * 100)}</span><span class="bar-row__track"><i style="--w:${Math.max(v / nz[0][2], .01)}"></i></span></li>`).join('')}</ol>`;
    // 2026 к 2025
    const cm = [['m_appointments', d.appPrev, d.app, null], ['m_refusals', d.refPrev, d.ref, false], ['m_returns', d.retPrev, d.ret, false]];
    $('#dsCmp').innerHTML = `<div class="panel__head"><h4>${t('ds_cmp')}</h4><span class="ykeys"><i></i>2025 <i class="is-now"></i>2026</span></div>
      <ol class="cmp">${cm.map(([k, a, b, g], i) => cmpRow(i, t(k), a, b, Math.max(a, b) || 1, `<span class="cmp__v"><small>${n(a)}</small><b>${n(b)}</b>${a ? delta(b, a, g) : ''}</span>`)).join('')}</ol>
      <div class="ds__split"><span>${t('ds_split')}</span><div class="rcard__split-bar">${d.ret ? `<i style="width:${d.back / d.ret * 100}%;background:${COL.violet}"></i><i style="width:${d.front / d.ret * 100}%;background:${COL.sky}"></i>` : ''}</div>
        <div class="rcard__keys"><span style="--c:${COL.violet}">${t('back')} ${n(d.back)}</span><span style="--c:${COL.sky}">${t('front')} ${n(d.front)}</span></div></div>`;
    const r = $('.ds__reset', el); if (r) r.onclick = () => selectRegion(null);
    const go = $('.ds__go', el); if (go) go.onclick = () => {
      rgSelect(code); const s = $('#branch'); if (!s) return;
      const jump = () => smoothScrollTo(() => secTop(s), 1200);
      if (!isFull()) return jump();
      closeAtlas(); const t0 = Date.now();   // сначала свернуть карту на весь экран, потом листать
      (function wait() { if (!isFull() || Date.now() - t0 > 2000) setTimeout(jump, 80); else setTimeout(wait, 50); })();
    };
    if (el.classList.contains('is-in')) { showBars(el); $$('.cmp', el).forEach(x => requestAnimationFrame(() => requestAnimationFrame(() => x.classList.add('is-in')))); }
    if (charts.ds) charts.ds.setOption(dsOption(), { replaceMerge: ['series'] });
    if (swap) { el.classList.remove('is-swap'); void el.offsetWidth; el.classList.add('is-swap'); }
  }
  function dsOption() {
    const idx = dsData(st.region).idx, xs = Array.from({ length: PD.months }, (_, q) => mon(q, 'short'));
    const vals = ACC_IDS.map(k => xs.map((_, q) => regAcc(idx, k, q))), mx = Math.max(...xs.map((_, q) => vals.reduce((a, v) => a + v[q], 0))), div = mx >= 1e9 ? 1e9 : 1e6;
    const top = xs.map((_, q) => { let t2 = -1; vals.forEach((v, j) => { if (v[q] > 0) t2 = j; }); return t2; });
    return {
      textStyle: baseText, animationDuration: 1000, animationEasing: 'cubicOut', animationDurationUpdate: 600, animationDelay: i => i * 40,
      grid: { left: 4, right: 8, top: 14, bottom: 4, containLabel: true },
      tooltip: { ...tooltipBase, trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(214,255,236,.04)' } },
        formatter: ps => `<b>${cap(mon(ps[0].dataIndex))} 2026</b> · ${tgs(vals.reduce((a, v) => a + v[ps[0].dataIndex], 0))}<br>` +
          ps.filter(p => p.value).reverse().map(p => `${p.marker}${esc(p.seriesName)}: ${tgs(vals[p.seriesIndex][p.dataIndex])}`).join('<br>') },
      xAxis: { type: 'category', data: xs, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: COL.faint } },
      yAxis: { ...axisY(v => fx(v, 0)), name: div === 1e9 ? t('bln') : t('mlnT'), nameTextStyle: { color: COL.faint, align: 'left' } },
      series: ACC_IDS.map((k, j) => ({ name: lbl(window.ACC, k + '_s'), type: 'bar', stack: 'r', barMaxWidth: 26, barCategoryGap: '38%',
        data: xs.map((_, q) => { const on = q === st.mapM; return { value: +(vals[j][q] / div).toFixed(3),
          itemStyle: { color: vgrad(ACC_COL[k], 1, on ? .75 : .55), opacity: on ? 1 : .5, borderRadius: top[q] === j ? [7, 7, 0, 0] : 0,
            shadowBlur: on ? 18 : 0, shadowColor: hexA(ACC_COL[k], .55) } }; }) }))
    };
  }
  /* Кнопки всех филиалов: по алфавиту, с цифрой выбранного показателя */
  const pickOrder = () => [...B].sort((a, b) => regionName(a.code).replace(/^г\. /, '').localeCompare(regionName(b.code).replace(/^г\. /, ''), st.lang)).map(b => b.code);
  function renderPicker() {
    const host = $('#rpick'), m = METRICS[st.metric], mx = Math.max(...B.map(b => Math.abs(m.val(b)))) || 1;
    host.setAttribute('aria-label', t('rp_label'));
    host.innerHTML = `<button type="button" class="rp rp--all" data-code="" aria-pressed="${!st.region}"><span class="rp__n">${t('ds_all')}</span><span class="rp__v">${t('rp_all_n', { n: B.length })}</span></button>` +
      pickOrder().map(c => { const b = byCode[c], v = m.val(b); return `<button type="button" class="rp" data-code="${c}" aria-pressed="${st.region === c}"><span class="rp__n">${esc(regionName(c))}</span><span class="rp__v">${t('m_' + st.metric)}: <b>${m.fmt(v)}</b></span><i class="rp__bar" style="--w:${Math.max(Math.abs(v) / mx, .03)}${st.metric === 'growth' ? ';--bc:' + (v < 0 ? COL.coral : COL.accent) : ''}"></i></button>`; }).join('');
    centerPick(false);
  }
  function centerPick(smooth) {
    const host = $('#rpick'), b = $('.rp[aria-pressed="true"]', host);
    if (b && host.scrollWidth > host.clientWidth + 2) host.scrollTo({ left: b.offsetLeft - host.clientWidth / 2 + b.offsetWidth / 2, behavior: smooth && !reduced ? 'smooth' : 'auto' });
  }
  function bindPicker() {
    $('#rpick').addEventListener('click', e => { const b = e.target.closest('.rp'); if (b) selectRegion(b.dataset.code || null, false, true); });
    $('#dossier').addEventListener('click', e => {
      const a = e.target.closest('.ds__arr'); if (!a) return;
      const o = pickOrder(), k = o.indexOf(st.region), nx = o[(k + +a.dataset.d + o.length) % o.length];
      selectRegion(nx, false, true); const f = $(`.ds__arr[data-d="${a.dataset.d}"]`); if (f) f.focus({ preventScroll: true });
    });
  }
  /* Карта — свёрнутое окно; кнопка или клик по региону открывают все данные на весь экран */
  const isFull = () => $('#atlas').classList.contains('is-full');
  /* Карта: подогнать под новый размер сразу, без ожидания (и не перерисовывать, если размер тот же) */
  let mapWH = '';
  const el2key = () => { const e = $('#mapChart'); return e.clientWidth + 'x' + e.clientHeight; };
  function fitMap() {
    if (!charts.map) return;
    const k = el2key(); if (k === mapWH) return;
    mapWH = k; charts.map.resize(); charts.map.setOption(mapOption());
  }
  /* Где на экране сама карта Казахстана (её рамка внутри холста) */
  function geoRect() { const e = $('#mapChart').getBoundingClientRect(), b = mapBox(); return { x: e.left + b.left, y: e.top + b.top, w: b.width, e }; }
  /* Увеличение: окно раскрывается из рамки маленькой карты, а карта растёт с её места до полного размера.
     Двигаются только transform (карта) и clip-path (окно) — браузер рисует это плавно */
  /* открытие — мягко и подольше; сворачивание — короче и с чётким концом, чтобы не было «мёртвого» хвоста */
  const ZOOM = 760, ZEASE = 'cubic-bezier(.22, 1, .36, 1)', ZOUT = 460, ZEASE_OUT = 'cubic-bezier(.55, 0, .25, 1)';
  function zoomAtlas(a, C, gs, g1, open, end) {
    const m = $('#mapChart'), sc = gs.w / g1.w, W = innerWidth, H = innerHeight, r = parseFloat(getComputedStyle($('.map--full')).borderTopLeftRadius) || 0;
    const tx = gs.x - g1.e.left - sc * (g1.x - g1.e.left), ty = gs.y - g1.e.top - sc * (g1.y - g1.e.top);
    const clip = `inset(${C.top}px ${W - C.right}px ${H - C.bottom}px ${C.left}px round ${r}px)`, full = 'inset(0px 0px 0px 0px round 0px)';
    const small = `translate(${tx}px, ${ty}px) scale(${sc})`, o = open ? { duration: ZOOM, easing: ZEASE, fill: 'both' } : { duration: ZOUT, easing: ZEASE_OUT, fill: 'both' };
    m.style.transformOrigin = '0 0'; m.style.willChange = 'transform';
    a.classList.add('is-zoom', open ? 'is-zin' : 'is-zout');
    const an = [a.animate({ clipPath: open ? [clip, full] : [full, clip] }, o), m.animate({ transform: open ? [small, 'none'] : ['none', small] }, o)];
    const z = st.zoom = { an, open, end };
    Promise.all(an.map(x => x.finished)).then(() => {
      if (st.zoom !== z) return;
      st.zoom = null;
      an.forEach(x => x.cancel()); m.style.transformOrigin = ''; m.style.willChange = '';
      a.classList.remove('is-zoom', 'is-zin', 'is-zout');
      z.end();
    }, () => {});
  }
  /* Нажали наоборот, пока карта ещё летит: развернуть ту же анимацию с текущего места */
  function flipZoom(open, end) {
    const z = st.zoom, a = $('#atlas');
    z.open = open; z.end = end;
    a.classList.remove('is-zin', 'is-zout'); void a.offsetWidth; a.classList.add(open ? 'is-zin' : 'is-zout');
    z.an.forEach(x => x.reverse());
  }
  const afterOpen = () => { if (!charts.ds) loadLib().then(() => chartInits.dsChart()); };   // график досье — после анимации
  function closeDone() {
    const a = $('#atlas');
    a.classList.remove('is-full', 'is-closing', 'is-fx'); document.documentElement.classList.remove('atlas-on');
    $$('.atlas-ph').forEach(x => x.parentNode.removeChild(x));
    scrollTo(0, st.atlasY || scrollY); fitMap();
    $('#atlasOpen').focus({ preventScroll: true });
  }
  function openAtlas() {
    if (st.zoom && !st.zoom.open) { flipZoom(true, afterOpen); return; }
    if (isFull()) return;
    st.atlasY = scrollY; tlStop();
    const a = $('#atlas'), card = $('.map--full'), fx = !reduced && !!charts.map, cs = getComputedStyle(a);
    const C0 = card.getBoundingClientRect(), g0 = fx && geoRect();
    /* место в странице держит заглушка той же высоты, чтобы разделы ниже не прыгали */
    const ph = document.createElement('div'); ph.className = 'atlas-ph';
    ph.style.cssText = `height:${a.offsetHeight}px;margin:${cs.marginTop} 0 ${cs.marginBottom}`; a.after(ph);
    a.classList.remove('is-closing'); if (fx) a.classList.add('is-fx', 'is-zoom');
    a.classList.add('is-full');
    document.documentElement.classList.add('atlas-on');
    a.scrollTop = 0;
    renderDossier(true);
    fitMap();
    if (fx) { st.atlasFx = { C0, g0, w: innerWidth, h: innerHeight }; zoomAtlas(a, C0, g0, geoRect(), true, afterOpen); }
    else { st.atlasFx = null; afterOpen(); }
    setTimeout(() => $('#atlasClose').focus({ preventScroll: true }), 60);
  }
  function closeAtlas() {
    if (st.zoom) { if (st.zoom.open) flipZoom(false, closeDone); return; }
    if (!isFull()) return;
    const a = $('#atlas'), F = st.atlasFx;
    if (!reduced && F && charts.map && F.w === innerWidth && F.h === innerHeight) return zoomAtlas(a, F.C0, F.g0, geoRect(), false, closeDone);
    if (reduced) return closeDone();
    a.classList.remove('is-fx'); a.classList.add('is-closing'); setTimeout(closeDone, 280);
  }
  function bindAtlas() {
    $('#atlasOpen').addEventListener('click', openAtlas);
    $('#atlasClose').addEventListener('click', closeAtlas);
    $('#atlasDown').addEventListener('click', () => { const sc = $('#atlas'); sc.scrollTo({ top: $('#atlasSide').getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - 12, behavior: reduced ? 'auto' : 'smooth' }); });
    addEventListener('keydown', e => { if (e.key === 'Escape') closeAtlas(); });
  }
  function selectRegion(code, scroll, keep) {
    const opened = code && !isFull();
    if (opened) { openAtlas(); keep = true; }
    st.region = code && (keep || st.region !== code) ? code : null; st.pinned = !!st.region;
    paintRegions(); renderDossier(true);
    $$('#rpick .rp').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.code || null) === st.region)));
    centerPick(true);
    $('#tableWrap').classList.toggle('is-gone', !!st.region);
    $$('#branchTable tbody tr').forEach(tr => tr.classList.toggle('is-active', tr.dataset.code === st.region));
    if (scroll && st.region && isFull()) {   // подъехать к досье внутри окна — когда карта уже увеличилась
      const go = () => {
        if (!isFull() || !st.region) return;
        const sc = $('#atlas'), bar = getComputedStyle($('.atlas__top')).position === 'sticky' ? $('.atlas__top').offsetHeight : 0;
        const top = $('#dossier').getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - bar - 16;
        if (Math.abs(top - sc.scrollTop) > 40) sc.scrollTo({ top: Math.max(0, top), behavior: reduced ? 'auto' : 'smooth' });
      };
      opened && st.zoom ? setTimeout(go, ZOOM + 250) : go();
    }
  }

  function renderTable() {
    const cols = [
      ['branch', t('col_branch')], ['appointments', t('col_appointments')], ['growth', t('col_growth')], ['refusals', t('col_refusals')],
      ['refusal_rate', t('col_rate')], ['returns', t('col_returns')], ['dyn', t('col_dyn')]
    ];
    const key = {
      branch: b => regionName(b.code), appointments: b => b.app, growth: b => b.app / b.appPrev, refusals: b => b.ref,
      refusal_rate: b => b.rate, returns: b => b.ret, dyn: b => b.ret - b.retPrev
    };
    const s = st.sort, k = key[s.key];
    const rows = [...B].sort((a, b) => {
      const x = k(a), y = k(b);
      const r = typeof x === 'string' ? x.localeCompare(y, st.lang) : x - y;
      return s.dir === 'asc' ? r : -r;
    });
    const maxApp = Math.max(...B.map(b => b.app));
    const tot = B.reduce((a, b) => ({ app: a.app + b.app, ref: a.ref + b.ref, ret: a.ret + b.ret, retPrev: a.retPrev + b.retPrev }), { app: 0, ref: 0, ret: 0, retPrev: 0 });
    const grw = (a, p) => { const v = (a / p - 1) * 100; return `<span style="color:${v > 0 ? '#4fd19a' : v < 0 ? COL.coral : COL.soft}">${sgn(v)}</span>`; };
    const dyn = v => `<span style="color:${v > 0 ? COL.coral : v < 0 ? '#4fd19a' : COL.soft}">${v > 0 ? '+' : ''}${v}</span>`;
    $('#branchTable').innerHTML = `
      <thead><tr>${cols.map(([c, txt]) => `<th scope="col"><button type="button" data-key="${c}"${s.key === c ? ` data-dir="${s.dir}"` : ''}>${esc(txt)}</button></th>`).join('')}</tr></thead>
      <tbody>${rows.map(b => `
        <tr data-code="${b.code}" tabindex="0" class="${st.region === b.code ? 'is-active' : ''}">
          <td>${esc(regionName(b.code))}</td>
          <td><span class="mini"><i style="transform:scaleX(${b.app / maxApp})"></i></span>${n(b.app)}</td>
          <td>${grw(b.app, b.appPrev)}</td><td>${n(b.ref)}</td><td>${pct(b.rate)}</td><td>${n(b.ret)}</td><td>${dyn(b.ret - b.retPrev)}</td>
        </tr>`).join('')}</tbody>
      <tfoot><tr><td>${t('total')}</td><td>${n(tot.app)}</td><td>${grw(tot.app, B.reduce((a, b) => a + b.appPrev, 0))}</td><td>${n(tot.ref)}</td><td>${pct(tot.ref / tot.app * 100)}</td><td>${n(tot.ret)}</td><td>${dyn(tot.ret - tot.retPrev)}</td></tr></tfoot>`;
  }
  function bindTable() {
    const tbl = $('#branchTable');
    tbl.addEventListener('click', e => {
      const h = e.target.closest('thead button');
      if (h) {
        const k = h.dataset.key;
        st.sort = st.sort.key === k ? { key: k, dir: st.sort.dir === 'desc' ? 'asc' : 'desc' } : { key: k, dir: k === 'branch' ? 'asc' : 'desc' };
        renderTable(); $(`thead button[data-key="${k}"]`, tbl).focus(); return;
      }
      const tr = e.target.closest('tbody tr');
      if (tr) { if (st.region === tr.dataset.code) selectRegion(null); else selectRegion(tr.dataset.code, false), smoothScrollTo($('#dossier').getBoundingClientRect().top + scrollY - $('#bar').offsetHeight - 16, 1000); }
    });
    tbl.addEventListener('keydown', e => {
      const tr = e.target.closest('tbody tr');
      if (tr && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); selectRegion(tr.dataset.code, false); }
    });
  }

  /* ---------- 5. Качество ---------- */
  function renderQuality() {
    const back = D.reasons.back.reduce((s, r) => s + r[1], 0), front = D.reasons.front.reduce((s, r) => s + r[1], 0);
    const ret = back + front, retPrev = B.reduce((s, b) => s + b.retPrev, 0);
    $('#qLead').textContent = t('q_lead', { r: pct(ret / D.appointments * 100, 2) });
    $('#qSum').innerHTML = `
      <div class="qzero"><b>${D.refusalsByGK}</b><span>${t('kpi_gk')}</span></div>
      <div class="qline">
        <b>${num(ret)}</b> ${delta(ret, retPrev, false)}
        <span class="qcap">${t('q_returns')} · ${pct(ret / D.appointments * 100, 2)}</span>
        <div class="qsplit"><i style="flex:${back};background:${COL.violet}"></i><i style="flex:${front};background:${COL.sky}"></i></div>
        <div class="qkeys"><span>${t('back')} <b>${back}</b></span><span>${t('front')} <b>${front}</b></span></div>
      </div>`;
    armCounters($('#qSum'));
    seg($('#reasonTabs'), [['front', `${t('q_front_tab')} · ${front}`], ['back', `${t('q_back_tab')} · ${back}`]], st.reason, id => { st.reason = id; renderReasons(true); });
    renderReasons(false);

    const f = [
      [`${num(D.recalcMillions, { dec: 1 })} ${t('mln')}`, t('m_recalc'), ''],
      [num(D.opvReturn.opv + D.opvReturn.so), t('m_opv'), t('m_opv_split', { a: n(D.opvReturn.opv), b: n(D.opvReturn.so) })],
      [num(D.letters.in + D.letters.out), t('m_letters'), t('m_letters_split', { a: n(D.letters.in), b: n(D.letters.out) })],
      [num(D.eotinish), t('m_eotinish'), '']
    ];
    $('#facts').innerHTML = f.map(([v, l, s], i) => `<div class="fact" style="--i:${i}"><b>${v}</b><span>${l}</span>${s ? `<small>${s}</small>` : ''}</div>`).join('');
    armCounters($('#facts'));
  }
  function renderReasons(animate) {
    const list = $('#reasonList');
    list.classList.remove('is-in');
    list.innerHTML = barsHTML(D.reasons[st.reason], REASONS, st.reason === 'back' ? COL.violet : COL.sky);
    if (list.closest('.is-in') || animate) requestAnimationFrame(() => requestAnimationFrame(() => list.classList.add('is-in')));
  }

  /* ---------- 6. ОСМС ---------- */
  const OSMS_GROUPS = [
    ['fam', COL.accent, ['children', 'childcare', 'maternity', 'pregnant', 'mnogodet', 'childcare_disab']],
    ['old', COL.sky, ['pensioners', 'lsi', 'care_lsi1']],
    ['work', COL.gold, ['students', 'unemployed', 'kandas']],
    ['oth', COL.violet, ['convicts', 'sizo']]
  ];
  function renderOsms() {
    const r = D.recipients;
    $('#recips').innerHTML = `<div class="recip" style="--i:0"><b>${num(r.total)}</b><span>${t('r_total')}</span></div>` +
      [['pensioners', r.pensioners], ['social', r.social], ['gsp', r.gsp]].map(([k, v], i) =>
        `<div class="recip" style="--i:${i + 1}"><b>${num(v)}</b><span>${t('r_' + k)}</span>
          <span class="recip__bar"><i style="--w:${v / r.total}"></i></span><small>${t('rc_share', { p: pct(v / r.total * 100) })}</small></div>`).join('');
    armCounters($('#recips'));
    $('#osmsPeriod').textContent = t('osms_explain', { p: D.osmsPeriod });
    const val = Object.fromEntries(D.osms), max = Math.max(...D.osms.map(x => x[1]));
    $('#osmsList').innerHTML = OSMS_GROUPS.map(([g, c, ids]) => `<div class="ogroup" style="--c:${c}">
        <h4>${t('og_' + g)}</h4>
        <ol class="bars">${ids.filter(id => id in val).sort((a, b) => val[b] - val[a]).map((id, i) =>
          `<li class="bar-row" style="--i:${i};--c:${c}"><span class="bar-row__name">${t('o_' + id)}</span><span class="bar-row__v">${n(val[id])}</span><span class="bar-row__track"><i style="--w:${Math.max(val[id] / max, .008)}"></i></span></li>`).join('')}</ol>
      </div>`).join('');
  }


  /* ---------- 0. Получатели пенсий и пособий (отчёт за 1 полугодие 2026, data-recip.js) ---------- */
  const PP_KINDS = ['pens', 'gsp', 'sgp', 'force'];
  function renderPeople() {
    const R = window.RECIP; if (!R || !has('#ppAll')) return;
    const PPC = { pens: COL.accent, gsp: COL.sky, sgp: COL.violet, force: COL.gold };
    const all = PP_KINDS.reduce((s, k) => s + R[k].n, 0), ppl = v => n(v) + ' ' + t('pp_ppl_s');
    $('#ppAll').innerHTML = `<span>${t('pp_all')}</span><b>${num(all)}</b><small>${t('pp_all_note')}</small>
      <span class="pp__stack" aria-hidden="true">${PP_KINDS.map(k => `<i style="--w:${R[k].n / all};--c:${PPC[k]}"></i>`).join('')}</span>`;
    $('#ppKinds').innerHTML = PP_KINDS.map(k => `<div class="ppk" style="--c:${PPC[k]}">
        <span class="ppk__name">${t('pp_k_' + k)}</span><b>${num(R[k].n)}</b>
        <span class="ppk__avg">${t('pp_avg', { v: n(R[k].avg) })}</span>
        <small>${t('pp_share', { p: pct(R[k].n / all * 100) })}${R[k].new ? '<br>' + t('pp_new', { v: n(R[k].new[0]) }) : ''}</small></div>`).join('');
    const P = R.pens, G = R.gsp, S = R.sgp;
    $('#ppFacts').innerHTML = [
      [num(Math.round(P.women / P.n * 100), { suf: '%' }), 'pp_f_women', ppl(P.women)],
      [num(Math.round(P.rural / P.n * 100), { suf: '%' }), 'pp_f_rural', ppl(P.rural)],
      [num(P.mnogo[0]), 'pp_f_mnogo', t('pp_f_mnogo_n', { a: n(P.mnogo[1]), k: n(P.mnogo[2]) })],
      [num(S.vov[0]), 'pp_f_vov', t('pp_f_vov_n', { v: n(S.vov[1]) })]
    ].map(([b, k, sm], i) => `<div class="fact" style="--i:${i}"><b>${b}</b><span>${t(k)}</span><small>${sm}</small></div>`).join('');
    armCounters($('#ppAll')); armCounters($('#ppKinds')); armCounters($('#ppFacts'));
    const bars = (rows, c) => `<ol class="bars">${rows.map(([name, v, sub, w], i) =>
      `<li class="bar-row" style="--i:${i};--c:${c}"><span class="bar-row__name">${name}</span><span class="bar-row__v">${sub ? `<small>${sub}</small>` : ''}${v}</span><span class="bar-row__track"><i style="--w:${Math.max(w, .012)}"></i></span></li>`).join('')}</ol>`;
    const head = (k, note) => `<div class="panel__head"><h3>${t(k)}</h3><span>${t(note)}</span></div>`;
    const mx = (a, i) => Math.max(...a.map(x => x[i]));
    $('#ppStazh').innerHTML = head('pp_st_title', 'pp_st_note') +
      bars(P.stazh.map(([id, c, a]) => [t('pp_st_' + id), n(a) + ' ₸', ppl(c), a / mx(P.stazh, 2)]), PPC.pens);
    $('#ppDis').innerHTML = head('pp_dis_title', 'pp_dis_note') +
      bars(G.groups.map(([id, c]) => [t('pp_g_' + id), n(c), pct(c / G.dis * 100), c / mx(G.groups, 1)]), PPC.gsp);
    $('#ppLoss').innerHTML = head('pp_loss_title', 'pp_loss_note') +
      bars(G.deps.map(([k, c, a]) => [t('pp_dep' + k), n(a) + ' ₸', ppl(c), a / mx(G.deps, 2)]), PPC.gsp);
    $('#ppSp').innerHTML = head('pp_sp_title', 'pp_sp_note') +
      bars(S.cats.map(([id, c]) => [t('pp_sp_' + id), n(c), '', c / mx(S.cats, 1)]), PPC.sgp);
  }

  /* ---------- 1б. Выплаты филиала (данные портала ЦФ) ---------- */
  const PD = window.PAYD, ACC_IDS = Object.keys(PD.acc), LASTM = PD.months - 1;
  const ACC_COL = { rb: COL.accent, enpf: COL.sky, gfss: COL.violet, asp: COL.coral, esobes: COL.gold, ssv: '#5fd4c4', uip: '#93aba1' };
  const RIDX = Object.fromEntries(Object.keys(window.BRANCH).map((c, i) => [c, i]));   // порядок регионов как в данных
  const mon = (m, form = 'full') => t('mon_' + form).split(',')[m];
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const accOk = (k, m) => !!PD.acc[k].reg[m];
  const accSum = (k, m, met = 1) => accOk(k, m) ? PD.acc[k].reg[m].reduce((s, r) => s + r[met], 0) : 0;
  const allSum = (m, met = 1) => ACC_IDS.reduce((s, k) => s + accSum(k, m, met), 0);
  const regPay = (i, m, met = 1) => ACC_IDS.reduce((s, k) => s + (accOk(k, m) ? PD.acc[k].reg[m][i][met] : 0), 0);
  const ytdSum = (k, upto) => { let s = 0; for (let m = 0; m <= upto; m++) s += k === 'all' ? allSum(m) : accSum(k, m); return s; };
  const PAY_RANGE = (() => { const v = []; for (let m = 0; m < PD.months; m++) for (let i = 0; i < 20; i++) v.push(regPay(i, m)); return [Math.min(...v), Math.max(...v)]; })();
  /* тенге → число и единица: 500 000 000 000 → 500,0 млрд ₸ */
  const tg = v => {
    const a = Math.abs(v);
    if (a >= 1e12) return { v: v / 1e12, dec: 2, u: t('trln'), k: 1e12 };
    if (a >= 1e9) return { v: v / 1e9, dec: a < 1e10 ? 2 : 1, u: t('bln'), k: 1e9 };
    if (a >= 1e6) return { v: v / 1e6, dec: 1, u: t('mlnT'), k: 1e6 };
    if (a >= 1e3) return { v: v / 1e3, dec: 1, u: t('thT'), k: 1e3 };
    return { v, dec: 0, u: '₸', k: 1 };
  };
  const tgs = v => { const m = tg(v); return fx(m.v, m.dec) + ' ' + m.u; };
  const cnts = v => v >= 1e6 ? fx(v / 1e6, 2) + ' ' + t('mln') : n(v);
  const typeName = s => st.lang === 'kk' ? (window.TYPES[s] || s) : s;
  const bankName = s => lbl(window.BANKS, s);

  /* Числа, которые при смене месяца плавно перетекают от старого значения к новому */
  const kv = {};
  function cval(key, raw, kind = 'tg') {
    const m = kind === 'cnt' ? (raw >= 1e6 ? { v: raw / 1e6, dec: 2, u: t('mln'), k: 1e6 } : { v: raw, dec: 0, u: '', k: 1 }) : tg(raw);
    const from = kv[key] !== undefined ? kv[key] / m.k : 0; kv[key] = raw;
    return `<span data-count="${m.v}" data-from="${from}"${m.dec ? ` data-dec="${m.dec}"` : ''}>${m.dec ? fx(m.v, m.dec) : n(m.v)}</span>${m.u ? `<small>${m.u}</small>` : ''}`;
  }
  function runCounters(host, animate) {
    if (host.closest('.is-in')) $$('[data-count]', host).forEach(el => { counted.delete(el); setCount(el, animate); });
    else armCounters(host);
  }
  const prevW = {};   // прошлая ширина полосок, чтобы они тянулись, а не прыгали
  function growBars(host) {
    requestAnimationFrame(() => requestAnimationFrame(() => $$('[data-w]', host).forEach(i => { i.style.transform = `scaleX(${i.dataset.w})`; prevW[i.dataset.key] = i.dataset.w; })));
  }
  const wbar = (key, w) => `<i data-key="${key}" data-w="${w}" style="transform:scaleX(${prevW[key] ?? 0})"></i>`;

  function renderMonths() {
    $$('[data-months]').forEach(host => {
      host.setAttribute('aria-label', t('months_label'));
      host.innerHTML = `<span class="months__y">2026</span>` + Array.from({ length: PD.months }, (_, m) =>
        `<button type="button" role="tab" data-m="${m}" aria-selected="${m === st.pm}">${mon(m, 'short')}</button>`).join('');
      host.onclick = e => { const b = e.target.closest('button[data-m]'); if (b) { st.payFocus = true; setMonth(+b.dataset.m, true); } };
    });
    centerMonths(false);
  }
  function centerMonths(smooth) {
    $$('[data-months]').forEach(host => {
      const b = $('button[aria-selected="true"]', host); if (!b || host.scrollWidth <= host.clientWidth) return;
      host.scrollTo({ left: b.offsetLeft - host.clientWidth / 2 + b.offsetWidth / 2, behavior: smooth && !reduced ? 'smooth' : 'auto' });
    });
  }
  /* Клик по столбцу: подсветить только его; повторный клик по нему же — сброс */
  function pickMonth(m) {
    if (st.payFocus && m === st.pm) { st.payFocus = false; setMonth(LASTM, true); }
    else { st.payFocus = true; setMonth(m, true); }
  }
  function setMonth(m, force) {
    if (m === st.pm) { if (force) { if (charts.pay) charts.pay.setOption(payOption()); if (charts.acc) charts.acc.setOption(accOption()); } return; }
    st.pm = m;
    $$('[data-months] button[data-m]').forEach(b => b.setAttribute('aria-selected', String(+b.dataset.m === m)));
    centerMonths(true);
    renderPayKpis(true); renderAccList(); renderAccDetail(); renderRisks(true);
    if (charts.pay) charts.pay.setOption(payOption());
    if (charts.acc) charts.acc.setOption(accOption());
    renderMix(true);
    if (!tlOn) { st.mapM = m; if (st.metric === 'pay') updateMap(true); tlRender(); renderDossier(false); }
  }

  function renderPayKpis(animate) {
    const m = st.pm, sum = allSum(m), cnt = allSum(m, 0), prev = m > 0 ? allSum(m - 1) : 0;
    $('#payKpis').innerHTML = `
      <div class="kpi kpi--accent" style="--i:0"><div class="kpi__v">${cval('k_ytd', ytdSum('all', m))}</div><div class="kpi__l">${t('pay_ytd')}</div><div class="kpi__n">${m ? t('pay_ytd_note', { m: mon(m) }) : cap(mon(0)) + ' 2026'}</div></div>
      <div class="kpi" style="--i:1"><div class="kpi__v">${cval('k_sum', sum)}</div><div class="kpi__l">${t('pay_month', { m: mon(m) })}</div><div class="kpi__n">${prev ? delta(sum, prev) + ' ' + t('pay_vs_prev') : ''}</div></div>
      <div class="kpi" style="--i:2"><div class="kpi__v">${cval('k_cnt', cnt, 'cnt')}</div><div class="kpi__l">${t('pay_cnt')}</div><div class="kpi__n">${t('pay_cnt_note')}</div></div>
      <div class="kpi" style="--i:3"><div class="kpi__v">${cval('k_avg', cnt ? sum / cnt : 0)}</div><div class="kpi__l">${t('pay_avg')}</div></div>`;
    runCounters($('#payKpis'), animate);
  }

  function renderAccList() {
    const m = st.pm, tot = allSum(m) || 1, host = $('#accList');
    host.innerHTML = `<h3 class="acclist__h">${t('pay_accounts')}</h3>` + ACC_IDS.map((k, i) => {
      const ok = accOk(k, m), s = accSum(k, m), p = m > 0 && accOk(k, m - 1) ? accSum(k, m - 1) : 0;
      return `<button type="button" class="acc" role="tab" data-k="${k}" aria-selected="${k === st.acc}" style="--c:${ACC_COL[k]};--i:${i}">
        <span class="acc__dot"></span>
        <span class="acc__name"><b>${esc(lbl(window.ACC, k + '_s'))}</b><small>${esc(lbl(window.ACC, k))}</small></span>
        <span class="acc__v">${ok ? tgs(s) : '—'}</span>
        <span class="acc__d">${ok && p ? delta(s, p) : `<span class="delta delta--flat">${ok ? '—' : t('pay_nodata')}</span>`}</span>
        <span class="acc__bar">${wbar('acc_' + k, ok ? Math.max(s / tot, .006) : 0)}</span>
      </button>`;
    }).join('');
    host.onclick = e => {
      const b = e.target.closest('.acc'); if (!b || b.dataset.k === st.acc) return;
      st.acc = b.dataset.k; st.typesAll = false; st.typeOpen = null; st.regAll = false;
      $$('.acc', host).forEach(x => x.setAttribute('aria-selected', String(x === b)));
      renderAccDetail(true);
      if (charts.acc) charts.acc.setOption(accOption(), { replaceMerge: ['series'] });
    };
    if (host.closest('.is-in')) growBars(host);
  }

  function renderAccDetail(swap) {
    const k = st.acc, m = st.pm, A = PD.acc[k], ok = accOk(k, m);
    const s = accSum(k, m), c = accSum(k, m, 0), ret = A.ret[m], p = m > 0 && accOk(k, m - 1) ? accSum(k, m - 1) : 0;
    const box = $('#accDetail'); box.style.setProperty('--c', ACC_COL[k]);
    $('#accHead').innerHTML = `<span class="acc__dot"></span><h3>${esc(lbl(window.ACC, k + '_f'))}</h3>
      <span class="accd__share">${ok ? `<b>${pct(s / allSum(m) * 100)}</b> ${t('pay_share_month')}` : t('pay_nodata')}</span>`;
    $('#accStats').innerHTML = ok ? [
      [cval('a_sum', s), t('acc_sum', { m: mon(m) }), p ? delta(s, p) : ''],
      [cval('a_cnt', c, 'cnt'), t('acc_cnt'), ''],
      [cval('a_avg', c ? s / c : 0), t('pay_avg'), ''],
      [cval('a_ytd', ytdSum(k, m)), t('acc_ytd'), ''],
      [ret ? cval('a_ret', ret[1]) : '—', t('acc_ret'), ret ? `<small>${t('acc_ret_note', { c: n(ret[0]), p: pct(ret[1] / s * 100, 3) })}</small>` : '']
    ].map(([v, l, x]) => `<div class="astat"><b>${v}</b><span>${l}</span>${x}</div>`).join('') : `<p class="accd__none">${t('pay_nodata')}</p>`;
    runCounters($('#accStats'), true);

    const banks = A.banks.map(([nm, arr]) => [nm, arr[m] || 0]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
    const bt = banks.reduce((a, x) => a + x[1], 0) || 1, bmax = banks.length ? banks[0][1] : 1;
    $('#accBanksNote').textContent = t('acc_banks_note', { m: mon(m) });
    const bl = $('#accBanks'); bl.classList.remove('is-in'); $('#accBankStrip').classList.remove('is-in');
    $('#accBankStrip').innerHTML = banks.map(([nm, v]) => `<i style="flex-grow:${v / bt};--c:${bankCol(nm)}" title="${esc(bankName(nm))} · ${pct(v / bt * 100)}"></i>`).join('');
    bl.innerHTML = banks.map(([nm, v], i) => `<li class="bar-row bar-row--dot" style="--i:${i};--c:${bankCol(nm)}">
        <span class="bar-row__name">${esc(bankName(nm))}</span><span class="bar-row__v">${pct(v / bt * 100)}</span>
        <span class="bar-row__track"><i style="--w:${Math.max(v / bmax, .01)}"></i></span></li>`).join('') || `<li class="accd__none">${t('pay_nodata')}</li>`;
    requestAnimationFrame(() => requestAnimationFrame(() => { bl.classList.add('is-in'); $('#accBankStrip').classList.add('is-in'); }));

    renderTypes();
    if (swap) { box.classList.remove('is-swap'); void box.offsetWidth; box.classList.add('is-swap'); }
  }
  const BANK_COL = {
    'Halyk Bank': '#3cc47e', 'Kaspi Bank': '#f2574a', 'Казпочта': '#4b8ff0', 'Банк ЦентрКредит': '#55c6dc',
    'ForteBank': '#c962dc', 'Home Credit Bank': '#f28f6b', 'Freedom Bank': '#9bd86b', 'Jysan Bank': '#f5a33c',
    'Bank RBK': '#7083f2', 'Bereke Bank': '#2fb8a4', 'Alatau City Bank': '#e6c45a', 'Евразийский банк': '#d9506e',
    'Kassa Nova': '#a490f6', __other: '#6f8a7e', __hold: '#4a5b54'
  };
  const bankCol = nm => BANK_COL[nm] || '#6f8a7e';
  /* Виды выплат по регионам лежат в отдельном файле: он нужен, только когда вид раскрыли */
  let typesPromise;
  const loadTypes = () => typesPromise || (typesPromise = loadScript('data-types.js?v=2'));
  const CODES = Object.keys(window.BRANCH);

  function regBars(rows, color, max) {
    const top = max || Math.max(...rows.map(r => r.s), 1);
    return rows.map((r, i) => `<li class="bar-row" style="--i:${i};--c:${color}">
      <span class="bar-row__name">${esc(regionName(CODES[r.i]))}</span>
      <span class="bar-row__v"><small>${n(r.c)}</small>${tgs(r.s)}</span>
      <span class="bar-row__track"><i style="--w:${Math.max(r.s / top, .01)}"></i></span></li>`).join('');
  }
  const showBars = host => requestAnimationFrame(() => requestAnimationFrame(() => $$('.bars, .mcols', host).forEach(x => x.classList.add('is-in'))));

  function renderTypes() {
    const k = st.acc, host = $('#accTypes'), A = PD.acc[k], has = A.types.length > 0;
    if (!accOk(k, st.pm)) { host.innerHTML = ''; return; }
    const view = has ? st.accView : 'regs';
    host.innerHTML = `<div class="panel__head tview"><h4>${t(view === 'types' ? 'acc_types' : 'acc_regs')}</h4>
      ${has ? '<div class="seg seg--sm" role="tablist" id="accViewTabs"></div>' : `<span>${t('acc_regs_note', { m: mon(st.pm) })}</span>`}</div><div id="accBody"></div>`;
    if (has) seg($('#accViewTabs'), [['types', t('acc_types')], ['regs', t('acc_regs')]], view, id => { if (id !== st.accView) { st.accView = id; renderTypes(); } });
    (view === 'types' ? renderTypeList : renderRegList)(k, $('#accBody'));
  }
  function renderRegList(k, host) {
    const rows = PD.acc[k].reg[st.pm].map(([c, s], i) => ({ i, c, s })).sort((a, b) => b.s - a.s);
    host.innerHTML = `<ol class="bars bars--2">${regBars(rows, ACC_COL[k])}</ol>`;
    showBars(host);
  }
  function renderTypeList(k, host) {
    const m = st.pm, A = PD.acc[k], LIMIT = 8;
    const rows = A.types.map(([nm, , cnt, sum]) => ({ nm, c: cnt[m] || 0, s: sum[m] || 0 })).filter(r => r.s > 0).sort((a, b) => b.s - a.s);
    const tot = rows.reduce((a, r) => a + r.s, 0) || 1;
    if (st.typeOpen && rows.findIndex(r => r.nm === st.typeOpen) >= LIMIT) st.typesAll = true;
    const list = st.typesAll ? rows : rows.slice(0, LIMIT);
    host.innerHTML = `
      <p class="thint">${t('types_hint', { m: mon(m), c: rows.length })}</p>
      <div class="trow__b trow__b--head" aria-hidden="true"><span>${t('col_type')}</span><span></span><span>${t('col_cnt')}</span><span>${t('col_avg')}</span><span>${t('col_sum')}</span><span></span></div>
      <div class="tlist">${list.map((r, i) => `<div class="trow${i >= LIMIT ? ' trow--new' : ''}" data-nm="${esc(r.nm)}" style="--i:${i >= LIMIT ? i - LIMIT : i}">
        <button type="button" class="trow__b" aria-expanded="false">
          <span class="trow__n">${esc(typeName(r.nm))}</span>
          <span class="trow__bar"><i>${wbar('ty_' + k + r.nm, Math.max(r.s / rows[0].s, .006))}</i><em>${pct(r.s / tot * 100)}</em></span>
          <span class="trow__c">${n(r.c)}<small> ${t('ppl')}</small></span>
          <span class="trow__a"><small>${t('col_avg')} </small>${r.c ? tgs(r.s / r.c) : '—'}</span>
          <span class="trow__s">${tgs(r.s)}</span>
          <span class="trow__x" aria-hidden="true"></span>
        </button></div>`).join('')}</div>
      ${rows.length > LIMIT ? `<button type="button" class="more" id="typesMore">${st.typesAll ? t('collapse') : t('show_all', { n: rows.length })}</button>` : ''}
      ${k === 'rb' ? `<p class="thint thint--foot">${t('types_foot')}</p>` : ''}`;
    growBars(host);
    const more = $('#typesMore');
    if (more) more.onclick = () => { st.typesAll = !st.typesAll; if (!st.typesAll) st.typeOpen = null; renderTypeList(k, host); };
    $('.tlist', host).onclick = e => {
      const b = e.target.closest('.trow__b'); if (!b) return;
      const row = b.parentElement, y = b.getBoundingClientRect().top, open = st.typeOpen !== row.dataset.nm;
      $$('.tdet', host).forEach(x => x.remove()); $$('.trow__b[aria-expanded="true"]', host).forEach(x => x.setAttribute('aria-expanded', 'false'));
      st.typeOpen = open ? row.dataset.nm : null; st.regAll = false;
      if (open) openType(k, row, true);
      const d = b.getBoundingClientRect().top - y; if (d) scrollBy(0, d);   // строка под пальцем остаётся на месте
    };
    const cur = st.typeOpen && $$('.trow', host).find(x => x.dataset.nm === st.typeOpen);
    if (cur) openType(k, cur, false);
  }
  /* Раскрытый вид: помесячно, состав (у соцпомощи) и регионы */
  function openType(k, row, fresh) {
    const nm = row.dataset.nm, m = st.pm, A = PD.acc[k], [, , cnt, sum] = A.types.find(x => x[0] === nm), col = ACC_COL[k];
    $('.trow__b', row).setAttribute('aria-expanded', 'true');
    const max = Math.max(...sum), kinds = ((A.kinds || {})[nm] || []).map(([kn, c, s]) => ({ kn, c: c[m], s: s[m] })).filter(x => x.s > 0 && x.kn !== '16 декабря').sort((a, b) => b.s - a.s);
    const ytd = sum.slice(0, m + 1).reduce((a, x) => a + x, 0);
    const d = document.createElement('div'); d.className = 'tdet' + (fresh ? ' is-fresh' : '');
    d.innerHTML = `
      <div class="tdet__l">
        <div class="tdet__h"><h5>${t('td_months')}</h5><span>${t('acc_ytd')}: <b>${tgs(ytd)}</b></span></div>
        <div class="mcols">${sum.map((v, i) => `<button type="button" data-m="${i}" aria-pressed="${i === m}" aria-label="${esc(cap(mon(i)))}: ${v ? tgs(v) + ', ' + n(cnt[i]) + ' ' + t('acc_cnt') : t('pay_nodata')}" style="--h:${v ? Math.max(v / max, .02) : 0};--i:${i}"><b>${v && i === m ? tgs(v) : ''}</b><i></i><span>${mon(i, 'short')}</span></button>`).join('')}</div>
        ${kinds.length ? `<h5>${t('td_kinds')}</h5><ol class="bars">${kinds.map((x, i) => `<li class="bar-row" style="--i:${i};--c:${col}"><span class="bar-row__name">${esc(kindName(x.kn))}</span><span class="bar-row__v"><small>${n(x.c)}</small>${tgs(x.s)}</span><span class="bar-row__track"><i style="--w:${Math.max(x.s / kinds[0].s, .01)}"></i></span></li>`).join('')}</ol>` : ''}
      </div>
      <div class="tdet__r" data-regs></div>`;
    row.appendChild(d);
    $('.mcols', d).onclick = e => { const b = e.target.closest('button'); if (b && sum[+b.dataset.m]) { st.payFocus = true; setMonth(+b.dataset.m, true); } };
    if (fresh) showBars(d); else $$('.bars, .mcols', d).forEach(x => x.classList.add('is-in'));
    const fill = () => { if (d.isConnected) typeRegs($('[data-regs]', d), k, nm, col); };
    if (window.PAYT) fill(); else { $('[data-regs]', d).innerHTML = `<h5>${t('acc_regs')}</h5><p class="thint">${t('loading')}</p>`; loadTypes().then(fill, () => { typesPromise = null; $('[data-regs]', d).innerHTML = `<p class="thint">${t('load_err')}</p>`; }); }
  }
  function typeRegs(host, k, nm, col) {
    const T = window.PAYT[k][nm], head = `<div class="tdet__h"><h5>${t('acc_regs')}</h5><span>${mon(st.pm)}</span></div>`;
    if (!T) { host.innerHTML = head + `<p class="thint">${t('regs_few')}</p>`; return; }
    const C = T[0][st.pm] || [], S = T[1][st.pm] || [], TOP = 7;
    const rows = C.map((c, i) => ({ i, c, s: S[i] * 1000 })).filter(r => r.c > 0).sort((a, b) => b.s - a.s), hid = C.filter(c => c < 0).length;
    const draw = () => {
      host.innerHTML = head + (rows.length ? `<ol class="bars">${regBars(st.regAll ? rows : rows.slice(0, TOP), col, rows[0].s)}</ol>` : '') +
        (hid && (st.regAll || rows.length <= TOP) ? `<p class="thint">${t('regs_hidden', { n: hid })}</p>` : '') +
        (rows.length > TOP ? `<button type="button" class="more more--sm">${st.regAll ? t('collapse') : t('regs_all', { n: rows.length })}</button>` : '');
      const b = $('.more', host); if (b) b.onclick = () => { st.regAll = !st.regAll; draw(); };
      showBars(host);
    };
    draw();
  }

  /* ---------- Помощь к памятным датам (соцпомощь) ---------- */
  const kindName = s => window.HOLS[s] ? `${window.HOLS[s].d[st.lang]} · ${window.HOLS[s].n[st.lang]}` : typeName(s);
  const HOL = Object.keys(window.HOLS).map(id => {
    const x = PD.acc.esobes.kinds['Памятные и праздничные даты'].find(r => r[0] === id);
    return { id, cnt: x[1], sum: x[2], c: x[1].reduce((a, v) => a + v, 0), s: x[2].reduce((a, v) => a + v, 0) };
  });
  const narrow = matchMedia('(max-width: 860px)');
  /* На телефоне карточка раскрывается прямо под нажатой датой, на компьютере — под графиком */
  // 16.12.2026 блоки «Памятные даты», «Доходы за услуги», «Выплаты МИО» и «Выгода от объединения» убраны с сайта;
  // код оставлен: если вернуть их разметку (socblock-removed/blocks.html), они снова заработают и попадут в Excel
  const has = sel => !!document.querySelector(sel);
  function placeHolCard() {
    if (!has('.hol')) return;
    const card = $('#holCard'), cur = $('.hcol[aria-selected="true"]', $('#holCols'));
    if (narrow.matches && cur) cur.after(card); else $('.hol').appendChild(card);
  }
  narrow.addEventListener('change', placeHolCard);
  function renderHol(animate) {
    if (!has('.hol')) return;
    $('.hol').appendChild($('#holCard'));
    const tot = HOL.reduce((a, x) => a + x.s, 0), cnt = HOL.reduce((a, x) => a + x.c, 0), max = Math.max(...HOL.map(x => x.s)), m = tg(tot);
    $('#holTot').innerHTML = `${num(m.v, { dec: m.dec })}<small>${m.u}</small>`;
    $('#holCnt').textContent = t('hol_cnt', { n: n(cnt), p: pct(tot / ytdSum('esobes', LASTM) * 100, 0) });
    $('#holCols').innerHTML = HOL.map((x, i) => `<button type="button" role="tab" class="hcol" data-id="${esc(x.id)}" aria-selected="${x.id === st.hol}" style="--h:${Math.max(x.s / max, .02)};--i:${i}">
      <span class="hcol__v"><b>${fx(tg(x.s).v, tg(x.s).dec)}</b> <span>${tg(x.s).u}</span></span><span class="hcol__bar"><i></i></span><span class="hcol__d">${esc(window.HOLS[x.id].d[st.lang]).replace(/ (?=[^ ]+$)/, ' <br>')}</span></button>`).join('');
    $('#holCols').onclick = e => { const b = e.target.closest('.hcol'); if (!b || b.dataset.id === st.hol) return; st.hol = b.dataset.id; $$('.hcol', $('#holCols')).forEach(x => x.setAttribute('aria-selected', String(x === b))); const y = b.getBoundingClientRect().top; renderHolCard(true); placeHolCard(); const d = b.getBoundingClientRect().top - y; if (d) scrollBy(0, d); };
    renderHolCard(animate); placeHolCard();
    armCounters($('.hol'));
  }
  function renderHolCard(swap) {
    const x = HOL.find(h => h.id === st.hol), box = $('#holCard');
    const when = x.sum.map((v, i) => [i, v]).filter(r => r[1] >= x.s * .01).map(([i, v]) => `${mon(i)} <b>${tgs(v)}</b>`).join('&nbsp;· ');
    box.innerHTML = `<div class="hol__name"><span>${esc(window.HOLS[x.id].d[st.lang])}</span><h4>${esc(window.HOLS[x.id].n[st.lang])}</h4></div>
      <dl><div><dt>${t('hol_sum')}</dt><dd>${tgs(x.s)}</dd></div><div><dt>${t('hol_pays')}</dt><dd>${n(x.c)}</dd></div><div><dt>${t('pay_avg')}</dt><dd>${tgs(x.s / x.c)}</dd></div></dl>
      <p>${t('hol_when')}: ${when}</p>`;
    if (swap) { box.classList.remove('is-swap'); void box.offsetWidth; box.classList.add('is-swap'); }
  }

  function payOption() {
    const xs = Array.from({ length: PD.months }, (_, m) => mon(m, 'short')), last = ACC_IDS.length - 1;
    return {
      textStyle: baseText, animationDuration: 2000, animationEasing: 'cubicInOut', animationDurationUpdate: 500,
      grid: { left: 4, right: 14, top: 18, bottom: 4, containLabel: true },
      tooltip: { ...tooltipBase, trigger: 'axis', axisPointer: ptr,
        formatter: ps => `<b>${cap(mon(ps[0].dataIndex))} 2026</b> · ${tgs(allSum(ps[0].dataIndex))}<br>` +
          ps.filter(p => p.seriesType === 'line' && p.value).reverse().map(p => `${p.marker}${esc(p.seriesName)}: ${tgs(accSum(ACC_IDS[p.seriesIndex], p.dataIndex))}`).join('<br>') },
      xAxis: axisX(xs), yAxis: axisY(),
      series: ACC_IDS.map((k, j) => ({
        name: lbl(window.ACC, k + '_s'), type: 'line', stack: 'all', smooth: .35, symbol: 'none', z: 2 + j,
        lineStyle: j === 0 || j === last ? glow(ACC_COL[k], 2) : { width: 1.2, color: ACC_COL[k] },
        itemStyle: { color: ACC_COL[k] }, areaStyle: { color: vgrad(ACC_COL[k], .55, .06) },
        data: xs.map((_, m) => accOk(k, m) ? +(accSum(k, m) / 1e9).toFixed(2) : 0),
        markLine: j === last ? { silent: true, symbol: 'none', label: { show: false }, lineStyle: { color: COL.accent2, type: [4, 4], width: 1.2 }, data: st.payFocus ? [{ xAxis: st.pm }] : [] } : undefined
      })).concat([{ type: 'effectScatter', z: 20, symbolSize: 11, rippleEffect: { scale: 3, brushType: 'stroke', period: 2.6 },
        itemStyle: { color: COL.accent2, shadowBlur: 12, shadowColor: hexA(COL.accent2, .8) }, tooltip: { show: false },
        data: [[st.pm, +(allSum(st.pm) / 1e9).toFixed(2)]], animationDelay: 1800 }])
    };
  }
  function accOption() {
    const k = st.acc, xs = Array.from({ length: PD.months }, (_, m) => mon(m, 'short')), c = ACC_COL[k];
    const max = Math.max(...xs.map((_, m) => accSum(k, m))), div = max >= 1e9 ? 1e9 : 1e6;
    const sum = xs.map((_, m) => accOk(k, m) ? +(accSum(k, m) / div).toFixed(2) : null);
    return {
      textStyle: baseText, animationDuration: 1600, animationEasing: 'cubicInOut', animationDurationUpdate: 600,
      grid: { left: 4, right: 14, top: 26, bottom: 4, containLabel: true },
      tooltip: { ...tooltipBase, trigger: 'axis', axisPointer: ptr, formatter: ps => `<b>${cap(mon(ps[0].dataIndex))} 2026</b><br>` +
        (accOk(k, ps[0].dataIndex) ? `${t('legend_sum')}: ${tgs(accSum(k, ps[0].dataIndex))}<br>${t('legend_cnt')}: ${n(accSum(k, ps[0].dataIndex, 0))}` : t('pay_nodata')) },
      xAxis: axisX(xs),
      yAxis: { ...axisY(v => fx(v, 0)), name: div === 1e9 ? t('bln') : t('mlnT'), nameTextStyle: { color: COL.faint, align: 'left' } },
      series: [
        { name: t('legend_sum'), type: 'line', smooth: .35, symbol: 'circle', symbolSize: 6, showSymbol: false, connectNulls: false,
          lineStyle: glow(c, 3), itemStyle: { color: c }, areaStyle: { color: vgrad(c, .45, 0) }, data: sum },
        { type: 'effectScatter', z: 20, symbolSize: 11, rippleEffect: { scale: 3, brushType: 'stroke', period: 2.6 }, tooltip: { show: false },
          itemStyle: { color: c, borderColor: '#08130f', borderWidth: 2, shadowBlur: 12, shadowColor: hexA(c, .8) },
          data: sum[st.pm] == null ? [] : [[st.pm, sum[st.pm]]], animationDelay: 1400 }
      ]
    };
  }

  function renderSaving() {
    if (!has('.saving')) return;
    const save = PD.econ.reduce((a, r) => a + r[1], 0), m = tg(save), [out, pay] = window.FEES.merge;
    $('#saveTot').innerHTML = `${num(m.v, { dec: m.dec })}<small>${m.u}</small>`;
    const bar = (cls, v, l) => `<div class="mg mg--${cls}" style="--w:${v / out}"><span>${l}</span><b>${num(v / 1e6, { dec: 1 })}<small>${t('mln')}</small></b><i></i></div>`;
    $('#merge').innerHTML = bar('out', out, t('mg_out')) + bar('pay', pay, t('mg_pay'));
    const avg = tg(save / PD.econ.length);
    const row = (cls, v, l) => `<div class="sv sv--${cls}"><b>${v}</b><span>${l}</span></div>`;
    $('#saveRows').innerHTML = row('less', `${num((out - pay) / 1e6, { dec: 1 })}<small>${t('mln')}</small>`, t('mg_less')) +
      row('per', num(out / pay, { dec: 1 }), t('mg_per')) + row('save', `${num(avg.v, { dec: 0 })}<small>${avg.u}</small>`, t('mg_avg'));
    armCounters($('.saving'));
  }

  /* ---------- Комиссии банкам: январь–октябрь ---------- */
  const WAY_COL = { card: COL.accent, acc: COL.sky, vil: COL.gold, home: COL.coral };
  function renderFees() {
    const F = window.FEES, m = tg(F.sum), free = F.banks.filter(b => !b[2]), fc = free.reduce((a, b) => a + b[1], 0);
    $('#feeTot').innerHTML = `${num(m.v, { dec: m.dec })}<small>${m.u}</small>`;
    $('#feeLead').textContent = t('fee_lead', { n: fx(F.cnt / 1e6, 1) });
    $('#feeFree').innerHTML = t('fee_free', { n: fx(fc / 1e6, 1), p: pct(fc / F.cnt * 100, 0), b: free.map(b => esc(bankName(b[0]))).join(', ') });
    const LIMIT = 6, list = st.feeAll ? F.banks : F.banks.slice(0, LIMIT);
    $('#feeBanks').innerHTML = list.map(([nm, c, s], i) => `<li class="bar-row bar-row--dot${i >= LIMIT ? ' trow--new' : ''}" style="--i:${i >= LIMIT ? i - LIMIT : i};--c:${bankCol(nm)}">
      <span class="bar-row__name">${esc(bankName(nm))}</span><span class="bar-row__v"><small>${cnts(c)}</small>${s ? tgs(s) : `<em class="free">${t('fee_zero')}</em>`}</span>
      <span class="bar-row__track"><i style="--w:${Math.max(c / F.banks[0][1], .004)}"></i></span></li>`).join('');
    $('#feeMore').innerHTML = `<button type="button" class="more more--sm">${st.feeAll ? t('collapse') : t('fee_all', { n: F.banks.length })}</button>`;
    $('#feeMore .more').onclick = () => { st.feeAll = !st.feeAll; renderFees(); };
    const top = F.ways[0][1];
    $('#feeWays').innerHTML = F.ways.map(([id, c, tr], i) => `<li class="bar-row bar-row--dot" style="--i:${i};--c:${WAY_COL[id]}">
      <span class="bar-row__name">${t('way_' + id)}</span><span class="bar-row__v"><small>${fx(tr, tr % 1 ? 2 : 0)} ₸</small>${cnts(c)}</span>
      <span class="bar-row__track"><i style="--w:${Math.max(c / top, .004)}"></i></span></li>`).join('');
    const hs = F.home.reduce((a, h) => a + h[1], 0);
    $('#feeHome').innerHTML = `<h5>${t('home_title', { n: n(hs) })}</h5><div class="fhome__bar" aria-hidden="true">${F.home.map(([, c], i) => `<i style="flex-grow:${c / hs};opacity:${[1, .6, .32][i]}"></i>`).join('')}</div>
      <dl>${F.home.map(([id, c], i) => `<div><dt><i style="opacity:${[1, .6, .32][i]}"></i>${t('home_' + id)}</dt><dd>${pct(c / hs * 100, 0)}</dd></div>`).join('')}</dl>`;
    armCounters($('.fees'));
  }

  /* ---------- Доходы и план: январь–ноябрь ---------- */
  function renderIncome() {
    if (!has('.income')) return;
    const I = window.INCOME, m = tg(I.fact), p = I.fact / I.plan;
    $('#incTot').innerHTML = `${num(m.v, { dec: m.dec })}<small>${m.u}</small>`;
    $('#incLeft').innerHTML = t('inc_left', { a: tgs(I.plan - I.fact), b: tgs(I.fact / I.months) });
    $('#incAll').innerHTML = `<b>${num(p * 100, { dec: 1 })}<small>%</small></b><span>${t('inc_of', { p: tgs(I.plan) })}</span><i class="inc__bar"><i style="--w:${p}"></i></i>`;
    $('#incSrc').innerHTML = I.src.map(([id, v, pl], i) => `<li style="--i:${i}"><span>${t('inc_' + id)}</span><b>${pct(v / pl * 100)}</b>
      <i class="inc__bar"><i style="--w:${v / pl}"></i></i><em>${t('inc_row', { a: `<strong>${tgs(v)}</strong>`, b: tgs(pl) })}</em></li>`).join('');
    armCounters($('.income'));
  }


  /* ---------- 1в. Социальные риски → выплаты ---------- */
  const RISKS = [
    ['old', COL.accent, { rb: ['Солидарные пенсии', 'Базовая пенсия', 'ГСП по возрасту'], all: ['enpf'] },
      '<path d="M3 22h18M6 18v-7M10 18v-7M14 18v-7M18 18v-7"/><path d="M11.1 2.2a2 2 0 0 1 1.8 0l7.9 3.8c.5.3.3 1-.2 1H3.5c-.5 0-.7-.7-.2-1z"/>'],
    ['dis', COL.violet, { rb: ['ГСП по инвалидности', 'Лица с инвалидностью 1–2 гр. (спец.)', 'Лица с инвалидностью 3 гр. (спец.)', 'Уход за лицом с инвалидностью 1 гр.', 'Матери ребёнка с инвалидностью', 'Дети с инвалидностью до 7 лет'], gfss: ['Утрата трудоспособности'] },
      '<circle cx="11" cy="4" r="2"/><path d="M11 7.5V13h5l2 6"/><path d="M8 10.5a6 6 0 1 0 7.5 8"/>'],
    ['loss', COL.sky, { rb: ['ГСП по потере кормильца', 'Семьи погибших военнослужащих'], gfss: ['Потеря кормильца'] },
      '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 11h-6"/>'],
    ['mat', '#f29cc0', { rb: ['Многодетным матерям (4+ детей)', 'Многодетные матери с «Алтын алқа» и «Күміс алқа»', 'Уход за ребёнком до 1,5 лет', 'Единовременное при рождении'], gfss: ['Уход за ребёнком до 1,5 лет', 'Беременность и роды, усыновление'] },
      '<path d="M20 13c0 5-3.5 7.5-7.7 9a1 1 0 0 1-.6 0C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.2-2.7a1.2 1.2 0 0 1 1.6 0C14.5 3.8 17 5 19 5a1 1 0 0 1 1 1z"/><path d="M9 12h6M12 9v6"/>'],
    ['job', COL.gold, { gfss: ['Потеря работы'] },
      '<rect x="3" y="7.5" width="18" height="12.5" rx="2.5"/><path d="M9 7.5V5.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 13h18"/>'],
    ['inc', COL.coral, { all: ['asp', 'esobes'] },
      '<path d="M4 7.5h14.5A1.5 1.5 0 0 1 20 9v9.5a1.5 1.5 0 0 1-1.5 1.5H4z"/><path d="M4 7.5 15 4.5v3M14.5 14h3"/>'],
    ['work', '#5fd4c4', { rb: ['Спецгоспособие: особо вредные условия', 'Спецгоспособие: вредные условия (2)'], all: ['ssv'] },
      '<path d="M3 18.5h18M5 18.5V16a7 7 0 0 1 14 0v2.5M10 9V6.5h4V9"/>']
  ];
  const typeSum = (k, name, m) => { const ty = PD.acc[k].types.find(x => x[0] === name); return ty ? ty[3][m] || 0 : 0; };
  const riskSum = (def, m) => Object.entries(def).reduce((s, [k, list]) =>
    s + (k === 'all' ? list.reduce((a, x) => a + accSum(x, m), 0) : list.reduce((a, nm) => a + typeSum(k, nm, m), 0)), 0);
  const riskIncl = def => Object.entries(def).flatMap(([k, list]) => k === 'all' ? list.map(x => lbl(window.ACC, x + '_f')) : list.map(typeName));
  /* Из каждых 100 тенге: 100 клеток, цвет — жизненная ситуация */
  const OTHER_IC = '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01"/>';
  function riskRows(m) {
    const rows = RISKS.map(([id, col, def, icon]) => ({ id, col, def, icon, v: riskSum(def, m) }));
    const all = allSum(m) || 1, other = all - rows.reduce((a, r) => a + r.v, 0);
    if (other / all > .002) rows.push({ id: 'other', col: '#6d8a7d', def: null, icon: OTHER_IC, v: other });
    const tot = rows.reduce((a, r) => a + r.v, 0) || 1, raw = rows.map(r => r.v / tot * 100), fl = raw.map(Math.floor);
    let left = 100 - fl.reduce((a, b) => a + b, 0);
    raw.map((x, k) => [x - fl[k], k]).sort((a, b) => b[0] - a[0]).forEach(([, k]) => { if (left > 0) { fl[k]++; left--; } });
    rows.forEach((r, k) => { r.cells = fl[k]; r.p = raw[k]; });
    return { rows, tot: all };
  }
  const svgIc = ic => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ic}</svg>`;
  function renderRisks(animate) {
    const m = st.pm, { rows, tot } = riskRows(m), wf = $('#waffle');
    if (!rows.some(r => r.id === st.risk)) st.risk = rows[0].id;
    if (wf.children.length !== 100) wf.innerHTML = Array.from({ length: 100 }, (_, k) => `<i style="--k:${(k % 10) + Math.floor(k / 10)}"></i>`).join('');
    let k = 0; const cells = wf.children;
    rows.forEach(r => { for (let q = 0; q < r.cells; q++, k++) { cells[k].style.setProperty('--c', r.col); cells[k].dataset.r = r.id; } });
    const tm = tg(tot);
    $('#storyTot').innerHTML = `<b>${cval('st_tot', tot)}</b><span>${t('story_tot', { m: mon(m) })}</span>`;
    $('#riskGrid').innerHTML = rows.map((r, i) => `<button type="button" class="rbtn" role="tab" data-r="${r.id}" aria-selected="${r.id === st.risk}" style="--c:${r.col};--i:${i}">
        <span class="rbtn__ic">${svgIc(r.icon)}</span>
        <span class="rbtn__n">${t('r_' + r.id)}<small>${tgs(r.v)}</small></span>
        <span class="rbtn__p"><b>${r.cells || '&lt;1'}</b><small>${t('story_per')}</small></span>
      </button>`).join('');
    runCounters($('#storyTot'), animate);
    paintWaffle(); renderRiskDet(m, rows, tot, false);
  }
  function paintWaffle(hover) {
    const sel = hover || st.risk;
    $$('#waffle i').forEach(c => c.classList.toggle('is-on', c.dataset.r === sel));
    $$('#riskGrid .rbtn').forEach(b => b.classList.toggle('is-hot', b.dataset.r === hover));
  }
  function riskKids(def, m) {
    return Object.entries(def).flatMap(([k, list]) => k === 'all'
      ? list.map(a => ({ nm: lbl(window.ACC, a + '_f'), s: accSum(a, m), c: accSum(a, m, 0) }))
      : list.map(nm => { const ty = PD.acc[k].types.find(x => x[0] === nm); return { nm: typeName(nm) + (k === 'gfss' ? ' · ' + lbl(window.ACC, 'gfss_s') : ''), s: ty ? ty[3][m] || 0 : 0, c: ty ? ty[2][m] || 0 : 0 }; }))
      .filter(x => x.s > 0).sort((a, b) => b.s - a.s);
  }
  function renderRiskDet(m, rows, tot, swap) {
    const r = rows.find(x => x.id === st.risk), el = $('#riskDet'), kids = r.def ? riskKids(r.def, m) : [], kt = kids.reduce((a, x) => a + x.s, 0) || 1;
    el.style.setProperty('--c', r.col);
    el.innerHTML = `<div class="rdet__h"><span class="rbtn__ic">${svgIc(r.icon)}</span><div><h3>${t('r_' + r.id)}</h3><p>${t('rd_share', { p: pct(r.v / tot * 100), m: mon(m) })}</p></div>
        <b class="rdet__v">${cval('rd_v', r.v)}</b></div>
      ${kids.length ? `<h4 class="rdet__t">${t('rd_types')}</h4><ol class="bars">${kids.map((x, i) => `<li class="bar-row" style="--i:${i};--c:${r.col}"><span class="bar-row__name">${esc(x.nm)}<small class="rdet__c">${x.c ? cnts(x.c) + ' ' + t('ppl') + ' · ' + t('avg_s') + ' ' + tgs(x.s / x.c) : ''}</small></span><span class="bar-row__v"><small>${tgs(x.s)}</small>${pct(x.s / kt * 100)}</span><span class="bar-row__track"><i style="--w:${Math.max(x.s / kids[0].s, .01)}"></i></span></li>`).join('')}</ol>`
        : `<p class="thint">${t('rd_other')}</p>`}`;
    runCounters(el, true);
    if (el.classList.contains('is-in')) showBars(el);
    if (swap) { el.classList.remove('is-swap'); void el.offsetWidth; el.classList.add('is-swap'); }
  }
  function bindRisks() {
    const pick = id => { if (!id || id === st.risk) return; st.risk = id; const m = st.pm, R = riskRows(m);
      $$('#riskGrid .rbtn').forEach(b => b.setAttribute('aria-selected', String(b.dataset.r === id))); paintWaffle(); renderRiskDet(m, R.rows, R.tot, true); };
    $('#riskGrid').addEventListener('click', e => { const b = e.target.closest('.rbtn'); if (b) pick(b.dataset.r); });
    $('#waffle').addEventListener('click', e => { const c = e.target.closest('i[data-r]'); if (c) pick(c.dataset.r); });
    if (matchMedia('(hover: hover)').matches) {
      $('#waffle').addEventListener('mouseover', e => { const c = e.target.closest('i[data-r]'); if (c) paintWaffle(c.dataset.r); });
      $('#waffle').addEventListener('mouseleave', () => paintWaffle());
      $('#riskGrid').addEventListener('mouseover', e => { const b = e.target.closest('.rbtn'); if (b) paintWaffle(b.dataset.r); });
      $('#riskGrid').addEventListener('mouseleave', () => paintWaffle());
    }
  }

  function renderMix(animate) {
    const m = st.pm, tot = allSum(m) || 1, host = $('#topTypes');
    $('#topNote').textContent = cap(mon(m)) + ' 2026';
    const rows = ACC_IDS.flatMap(k => !accOk(k, m) ? [] : PD.acc[k].types.length
      ? PD.acc[k].types.map(([nm, , c, v]) => ({ k, nm: typeName(nm), c: c[m] || 0, s: v[m] || 0 }))
      : [{ k, nm: lbl(window.ACC, k + '_f'), c: accSum(k, m, 0), s: accSum(k, m) }]).filter(r => r.s > 0).sort((a, b) => b.s - a.s).slice(0, 8);
    host.innerHTML = rows.map((r, i) => `<li style="--i:${i};--c:${ACC_COL[r.k]}"><span class="tops__r">${i + 1}</span>
      <span class="tops__n">${esc(r.nm)}<small>${esc(lbl(window.ACC, r.k + '_s'))} · ${cnts(r.c)} ${t('ppl')} · ${t('avg_s')} ${r.c ? tgs(r.s / r.c) : '—'}</small></span>
      <span class="tops__v"><b>${tgs(r.s)}</b><em>${pct(r.s / tot * 100)}</em></span><span class="tops__bar">${wbar('top_' + i, Math.max(r.s / rows[0].s, .01))}</span></li>`).join('');
    if (host.closest('.is-in')) growBars(host);
  }

  /* ---------- Финансы: доходы, расходы, чистый доход, комиссии МИО ---------- */
  const FIN = window.FIN;
  const SRC_COL = { msp: COL.accent, moh: COL.sky, mio: COL.gold, enpf: COL.violet };
  const big = v => { const q = tg(v); return `${num(q.v, { dec: q.dec })}<small>${q.u}</small>`; };
  const planV = (pl, fa, up) => `<span class="cmp__v"><b>${tgs(fa)}</b><small>${t('plan_of', { v: tgs(pl) })}</small><span class="delta delta--${up && fa >= pl ? 'up' : fa >= pl ? 'flat' : 'flat'}">${pct(fa / pl * 100, 0)}</span></span>`;
  const planRow = (i, name, pl, fa, c, up) => cmpRow(i, name, pl, fa, Math.max(pl, fa) || 1, planV(pl, fa, up)).replace('<li style="', `<li style="--c:${c};`);
  function renderFin() {
    const F = FIN, S = (a, i) => a.reduce((q, x) => q + x[i], 0);
    const gP = S(F.gross, 1), gF = S(F.gross, 2), cP = S(F.cost, 1), cF = S(F.cost, 2), nP = S(F.net, 1), nF = S(F.net, 2);
    const ofPlan = (f, p) => `<span class="kpi__plan"><i style="--w:${Math.min(f / p, 1)}"></i></span>${t('of_plan', { p: pct(f / p * 100) })}`;
    $('#finKpis').innerHTML = `
      <div class="kpi kpi--accent" style="--i:0"><div class="kpi__v">${big(gF)}</div><div class="kpi__l">${t('fin_gross')}</div><div class="kpi__n">${ofPlan(gF, gP)}</div></div>
      <div class="kpi" style="--i:1"><div class="kpi__v">${big(cF)}</div><div class="kpi__l">${t('fin_cost')}</div><div class="kpi__n">${ofPlan(cF, cP)}</div></div>
      <div class="kpi" style="--i:2"><div class="kpi__v">${big(nF)}</div><div class="kpi__l">${t('fin_net')}</div><div class="kpi__n">${ofPlan(nF, nP)}</div></div>
      <div class="kpi" style="--i:3"><div class="kpi__v">${num(nF / gF * 100, { dec: 1, suf: '%' })}</div><div class="kpi__l">${t('fin_margin')}</div><div class="kpi__n">${t('fin_margin_n', { p: pct(cF / gF * 100) })}</div></div>`;
    armCounters($('#finKpis'));
    const CC = { fee_rb: COL.coral, fee_enpf: COL.violet, fee_mio: COL.gold, kc_pay: COL.sky, kc_pay2: COL.sky, sobs: COL.sky, fasti: COL.sky, gate: COL.sky };
    $('#costList').innerHTML = F.cost.map(([k, pl, fa], i) => planRow(i, t('cost_' + k), pl, fa, CC[k])).join('') +
      `<li class="cmp__tot"><span class="cmp__n">${t('total')}</span>${planV(cP, cF)}</li>`;
    $('#netList').innerHTML = F.net.map(([k, pl, fa], i) => planRow(i, t('inc_' + k), pl, fa, SRC_COL[k], true)).join('') +
      `<li class="cmp__tot"><span class="cmp__n">${t('total')}</span>${planV(nP, nF, true)}</li>`;
    // выплаты МИО
    if (has('.mio')) {
    const M = F.mio, bc = M.banks.filter(b => b[1] > 0), cnt = S(bc, 1), sum = S(M.kinds, 2), fee = S(bc, 3), con = S(bc, 4);
    $('#mioTot').innerHTML = big(sum);
    $('#mioLead').innerHTML = t('mio_lead', { c: `<b>${cnts(cnt)}</b>`, f: `<b>${tgs(fee)}</b>`, p: pct(fee / sum * 100, 2) });
    const KC = { asp: COL.coral, sp: COL.gold, uip: '#5fd4c4' };
    $('#mioKinds').innerHTML = `<div class="mio__strip">${M.kinds.map(([k, , v]) => `<i style="flex-grow:${v};--c:${KC[k]}"></i>`).join('')}</div>
      <dl>${M.kinds.map(([k, c, v]) => `<div style="--c:${KC[k]}"><dt>${t('mk_' + k)}</dt><dd><b>${pct(v / sum * 100)}</b> · ${tgs(v)}<small>${cnts(c)} ${t('mio_pay')}</small></dd></div>`).join('')}</dl>`;
    const wt = S(M.ways, 1);
    $('#mioWays').innerHTML = `<h5>${t('mio_ways')}</h5><ul>${M.ways.map(([k, c]) => `<li><b>${pct(c / wt * 100, 0)}</b><span>${t('mw_' + k)}</span></li>`).join('')}</ul>`;
    const big4 = bc.filter(b => b[1] / cnt >= .01), rest = bc.filter(b => b[1] / cnt < .01), mx = bc[0][1];
    const bRow = ([nm, c, , f, k], q) => `<li class="bk__r" style="--i:${q};--w:${Math.max(c / mx, .004)};--c:${bankCol(nm)}">
        <span class="bk__n"><span class="dot" style="--c:${bankCol(nm)}"></span>${esc(bankName(nm))}</span><span class="bk__p">${pct(c / cnt * 100)}</span>
        <span class="bk__bar"><i></i></span>
        <span class="bk__x">${cnts(c)} ${t('mio_pay')}${f ? ` · ${t('bk_fee')} <b>${tgs(f)}</b>` : ''}${k ? ` <em class="bk__k${f > k ? ' is-over' : ''}">${t('bk_con', { v: tgs(k), p: pct(f / k * 100, 0) })}</em>` : ''}</span></li>`;
    const rc = rest.reduce((a, b) => a + b[1], 0);
    $('#mioBanks').innerHTML = big4.map(bRow).join('') +
      (rest.length ? `<li class="bk__more"><button type="button" class="more more--sm" aria-expanded="false">${t('bk_more', { n: rest.length, p: pct(rc / cnt * 100) })}</button><ol class="bk bk--rest" hidden>${rest.map((b, q) => bRow(b, q)).join('')}</ol></li>` : '') +
      `<li class="bk__tot"><span>${t('total')}</span><span>${cnts(cnt)} ${t('mio_pay')} · ${t('bk_fee')} <b>${tgs(fee)}</b> · ${t('bk_con_tot', { v: tgs(con) })}</span></li>`;
    const mb = $('#mioBanks .bk__more button');
    if (mb) mb.onclick = () => { const o = mb.nextElementSibling, open = o.hidden; o.hidden = !open; mb.setAttribute('aria-expanded', String(open));
      mb.textContent = open ? t('collapse') : t('bk_more', { n: rest.length, p: pct(rc / cnt * 100) }); if (open) requestAnimationFrame(() => o.classList.add('is-in')); };
    requestAnimationFrame(() => $('#mioBanks').classList.add('is-in'));
    armCounters($('.mio'));
    }
    if (charts.wf) charts.wf.setOption(wfOption());
    if (charts.incm) charts.incm.setOption(incmOption());
  }
  function wfOption() {
    const F = FIN, c = Object.fromEntries(F.cost.map(x => [x[0], x[2]])), gF = F.gross.reduce((a, x) => a + x[2], 0);
    const pay = ['kc_pay', 'kc_pay2', 'sobs', 'fasti', 'gate'].reduce((a, k) => a + c[k], 0), net = F.net.reduce((a, x) => a + x[2], 0);
    const G = t('wf_gross_s'), outs = [['wf_rb', c.fee_rb, COL.coral], ['wf_enpf', c.fee_enpf, COL.violet], ['wf_pay', pay, COL.sky], ['wf_net', net, COL.accent2]];
    const B = v => +(v / 1e9).toFixed(3), narrow = ($('#wfChart').clientWidth || 600) < 460;
    const nm = k => t(k + '_s').replace(/\n/g, ' ');
    const nodes = [...F.gross.map(([k]) => ({ name: t('inc_' + k), itemStyle: { color: SRC_COL[k] }, depth: 0, label: { width: narrow ? 140 : 250, overflow: 'truncate' } })),
      { name: G, itemStyle: { color: COL.accent }, depth: 1, label: { position: 'top', distance: 6, formatter: q => `${q.name}  {v|${fx(q.value, 1)}}` } },
      ...outs.map(([k, , col]) => ({ name: nm(k), itemStyle: { color: col }, depth: 2, label: { position: 'left' } }))];
    const links = [...F.gross.map(([k, , f]) => ({ source: t('inc_' + k), target: G, value: B(f) })), ...outs.map(([k, v]) => ({ source: G, target: nm(k), value: B(v) }))];
    return {
      textStyle: baseText, animationDuration: 1600, animationEasing: 'cubicOut',
      tooltip: { ...tooltipBase, trigger: 'item', formatter: p => p.dataType === 'edge'
        ? `${esc(p.data.source)} → <b>${esc(p.data.target)}</b><br>${tgs(p.value * 1e9)} · ${pct(p.value * 1e9 / gF * 100)} ${t('wf_of')}`
        : `<b>${esc(p.name)}</b><br>${tgs(p.value * 1e9)} · ${pct(p.value * 1e9 / gF * 100)} ${t('wf_of')}` },
      series: [{
        type: 'sankey', left: 4, right: 4, top: 30, bottom: 10, nodeWidth: narrow ? 12 : 16, nodeGap: narrow ? 14 : 22, nodeAlign: 'justify', draggable: false,
        layoutIterations: 0, emphasis: { focus: 'adjacency' },
        itemStyle: { borderWidth: 0, borderRadius: 4 },
        lineStyle: { color: 'gradient', opacity: .55, curveness: .5 },
        label: { color: COL.ink, fontSize: narrow ? 10.5 : 12, fontWeight: 500, lineHeight: narrow ? 13 : 15,
          formatter: p => p.value < 1.5 ? `${p.name}  {v|${fx(p.value, 2)}}` : `${p.name}\n{v|${fx(p.value, 1)}}`, rich: { v: { color: COL.soft, fontSize: narrow ? 10.5 : 12, fontWeight: 600 } } },
        data: nodes, links
      }]
    };
  }
  function incmOption() {
    const F = FIN, xs = Array.from({ length: F.months }, (_, q) => mon(q, 'short'));
    const src = { msp: F.inc.msp, moh: F.inc.moh, mio: F.inc.asp.map((v, q) => v + F.inc.sp[q] + F.inc.uip[q]), enpf: F.inc.enpf };
    const tot = xs.map((_, q) => Object.values(src).reduce((a, v) => a + v[q], 0)), keys = Object.keys(src);
    return {
      textStyle: baseText, animationDuration: 1800, animationEasing: 'cubicInOut',
      grid: { left: 4, right: 14, top: 34, bottom: 4, containLabel: true },
      legend: { top: 0, left: 0, itemWidth: 14, itemHeight: 4, textStyle: { color: COL.soft, fontSize: 12 } },
      tooltip: { ...tooltipBase, trigger: 'axis', axisPointer: ptr,
        formatter: ps => `<b>${cap(mon(ps[0].dataIndex))} 2026</b> · ${tgs(tot[ps[0].dataIndex])}<br>` + ps.slice().reverse().map(p => `${p.marker}${esc(p.seriesName)}: ${tgs(src[keys[p.seriesIndex]][p.dataIndex])} · ${pct(src[keys[p.seriesIndex]][p.dataIndex] / tot[p.dataIndex] * 100)}`).join('<br>') },
      xAxis: axisX(xs), yAxis: axisY(v => fx(v, 1)),
      series: Object.entries(src).map(([k, v], j) => ({ name: t('inc_' + k), type: 'line', stack: 'i', smooth: .4, symbol: 'none',
        lineStyle: j === keys.length - 1 ? glow(SRC_COL[k], 2) : { width: 1.2, color: SRC_COL[k] }, itemStyle: { color: SRC_COL[k] },
        areaStyle: { color: vgrad(SRC_COL[k], .6, .1) }, data: v.map(x => +(x / 1e9).toFixed(3)) }))
    };
  }

  /* ---------- Структура филиала ---------- */
  function renderStaff() {
    const S = FIN.staff, GC = [COL.accent, COL.sky, COL.gold, COL.violet], GK = ['org_g0', 'org_g1', 'org_g2', 'org_g2'], max = Math.max(...S.deps.map(d => d[1]));
    const groups = [0, 1, 2, 3].map(g => { const ds = S.deps.filter(d => d[2] === g); return { g, ds, sum: ds.reduce((a, d) => a + d[1], 0) }; });
    $('#org').innerHTML = `<div class="org__top">
        <div class="org__total"><b>${num(S.total)}</b><span>${t('org_units')}</span></div>
        <div class="org__dir"><span>${t('org_dir')}</span><small>${t('org_lead', { n: S.lead })}</small></div>
        <div class="org__mix"><div class="org__strip">${groups.map(x => `<i style="flex-grow:${x.sum};--c:${GC[x.g]}" title="${pct(x.sum / S.total * 100)}"></i>`).join('')}</div>
          <p>${t('org_mix', { p: pct(S.lead / S.total * 100) })}</p></div>
      </div>
      <div class="org__cols">${groups.map((x, i) => `<div class="org__col" style="--c:${GC[x.g]};--i:${i}">
        <div class="org__lead"><span>${t(GK[x.g])}</span><b>${x.sum}<small> ${t('org_u')}</small></b><em>${pct(x.sum / S.total * 100)} ${t('org_of')}</em></div>
        <ul>${x.ds.sort((a, b) => b[1] - a[1]).map(([k, v], j) => `<li style="--j:${j}"><span>${t('dp_' + k)}</span><b>${v}</b><i style="--w:${v / max}"></i></li>`).join('')}</ul></div>`).join('')}</div>`;
    armCounters($('#org'));
  }

  /* ---------- Назначения по видам: январь–ноябрь ---------- */
  const NZ = window.NAZ.types.map(([id, src, v, regs]) => ({ id, src, v, regs }));
  /* Этапы жизни: что назначают человеку от рождения до старости. «Особые случаи» — вне пути */
  const LIFE = [
    ['mat', '#f29cc0', ['so_mat'], '<path d="M20 13c0 5-3.5 7.5-7.7 9a1 1 0 0 1-.6 0C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.2-2.7a1.2 1.2 0 0 1 1.6 0C14.5 3.8 17 5 19 5a1 1 0 0 1 1 1z"/><path d="M9 12h6M12 9v6"/>'],
    ['birth', '#f78d80', ['birth'], '<path d="M14.5 2.5H6.5a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7.5z"/><path d="M14 2.5v5h5.5"/><circle cx="12" cy="13" r="2.6"/><path d="m10.4 15.2-.9 3.8 2.5-1.3 2.5 1.3-.9-3.8"/>'],
    ['care', '#f9a862', ['care1', 'care15', 'so_care'], '<path d="M11 15h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 17"/><path d="m7 21 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.9l-4.2 3.9"/><path d="m2 16 6 6"/><circle cx="16" cy="9" r="2.9"/><circle cx="6" cy="5" r="3"/>'],
    ['fam', '#f3d05e', ['mnogo_mat', 'mnogo_fam'], '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .7-1.5l7-6a2 2 0 0 1 2.6 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'],
    ['job', '#4cd49c', ['so_job'], '<rect x="3" y="7.5" width="18" height="12.5" rx="2.5"/><path d="M9 7.5V5.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 13h18"/>'],
    ['health', '#55c6dc', ['gsp_dis', 'disab_child', 'care_dis', 'so_dis'], '<path d="M22 12h-2.5a2 2 0 0 0-1.9 1.5l-2.4 8.3a.25.25 0 0 1-.5 0L9.2 2.2a.25.25 0 0 0-.5 0l-2.3 8.3A2 2 0 0 1 4.5 12H2"/>'],
    ['old', '#7fa8f8', ['pens', 'base', 'gg'], '<path d="M3 22h18M6 18v-7M10 18v-7M14 18v-7M18 18v-7"/><path d="M11.1 2.2a2 2 0 0 1 1.8 0l7.9 3.8c.5.3.3 1-.2 1H3.5c-.5 0-.7-.7-.2-1z"/>'],
    ['loss', '#b39cf8', ['funeral', 'gsp_loss', 'so_loss'], '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 11h-6"/>'],
    ['spec', '#8fe0bd', ['sgp', 'siyap', 'edk', 'regress'], '']
  ];
  const nzName = id => lbl(window.NZT, id);
  const nzTot = NZ.reduce((a, x) => a + x.v, 0);
  const nzStages = () => LIFE.map(([id, c, ids, ic]) => {
    const kids = NZ.filter(x => ids.includes(x.id) && (st.nzSrc === 'all' || x.src === st.nzSrc)).sort((a, b) => b.v - a.v);
    return { id, c, ic, kids, v: kids.reduce((a, x) => a + x.v, 0) };
  }).filter(x => x.v);
  function renderNz(animate) {
    const rb = NZ.filter(x => x.src === 'rb').reduce((a, x) => a + x.v, 0), gf = nzTot - rb;
    $('#nzSum').innerHTML = `<div class="nz__tot"><b>${num(nzTot)}</b><span>${t('nz_total')}</span></div>
      <div class="nz__split"><i style="--f:${rb};--c:${COL.accent}"></i><i style="--f:${gf};--c:${COL.sky}"></i></div>
      <div class="nz__half" style="--c:${COL.accent}"><b>${num(rb)}</b><em>${pct(rb / nzTot * 100)}</em><span>${t('nz_rb_l')}</span></div>
      <div class="nz__half" style="--c:${COL.sky}"><b>${num(gf)}</b><em>${pct(gf / nzTot * 100)}</em><span>${t('nz_gfss_l')}</span></div>`;
    armCounters($('#nzSum'));
    seg($('#nzTabs'), [['all', t('nz_all')], ['rb', t('nz_rb')], ['gfss', t('nz_gfss')]], st.nzSrc, id => {
      if (id === st.nzSrc) return;
      st.nzSrc = id;
      const l = nzStages(); st.nzT = ''; st.nzAll = false;
      if (!l.some(x => x.id === st.nz)) st.nz = l.slice().sort((a, b) => b.v - a.v)[0].id;
      renderLife(true); renderNzCard(true);
    });
    $('#nzChart').setAttribute('aria-label', t('nz_aria'));
    renderLife(false); renderNzCard(animate);
  }
  function pickNz(id) {
    if (id === st.nz) return;
    st.nz = id; st.nzT = ''; st.nzAll = false;
    $$('#nzChart button, #nzChips button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.id === id)));
    renderNzCard(true);
  }
  function renderNzCard(swap) {
    const x = nzStages().find(r => r.id === st.nz), el = $('#nzCard'), one = x.kids.length === 1, cur = x.kids.find(k => k.id === st.nzT);
    const use = cur ? [cur] : x.kids, v = x.v, nmT = k => esc(nzName(k.id).replace(/ \((бюджет|ГФСС|МӘСҚ)\)$/, '')), TOP = 8, small = innerWidth <= 900;
    const rows = CODES.map((c, i) => [regionName(c), use.reduce((a, k) => a + Math.max(k.regs[i], 0), 0)]).filter(r => r[1]).sort((a, b) => b[1] - a[1]);
    const hid = use.some(k => k.regs.some(r => r < 0)), list = small && !st.nzAll ? rows.slice(0, TOP) : rows;
    el.style.setProperty('--c', x.c);
    el.innerHTML = `<div class="nz__side"><h3>${t('lf_' + x.id)}</h3>
        <div class="nz__num"><b>${n(v)}</b><span>${t('nz_share', { p: pct(v / nzTot * 100, v / nzTot < .01 ? 2 : 1) })}</span></div>
        <div class="nz__types">${x.kids.map(k => `<${one ? 'div' : 'button type="button"'} class="nz__type"${one ? '' : ` data-t="${k.id}" aria-pressed="${k.id === st.nzT}"`}><span>${nmT(k)}<small>${t(k.src === 'rb' ? 'nz_from_rb' : 'nz_from_gfss')}</small></span><b>${n(k.v)}</b></${one ? 'div' : 'button'}>`).join('')}</div>
        ${one ? '' : `<p class="thint">${t('lf_hint')}</p>`}</div>
      <div class="nz__regs"><h4>${t('nz_regs')}${cur ? `<span>${nmT(cur)}</span>` : ''}</h4>
        <ol class="bars" style="--rows:${Math.ceil(list.length / 2)}">${list.map(([nm, q], i) => `<li class="bar-row" style="--i:${i};--c:${x.c}"><span class="bar-row__name">${esc(nm)}</span><span class="bar-row__v">${n(q)}</span><span class="bar-row__track"><i style="--w:${Math.max(q / rows[0][1], .01)}"></i></span></li>`).join('')}</ol>
        ${hid ? `<p class="thint thint--foot">${t('lf_hidden')}</p>` : ''}
        ${small && rows.length > TOP ? `<button type="button" class="more more--sm">${st.nzAll ? t('collapse') : t('regs_all', { n: rows.length })}</button>` : ''}</div>`;
    const b = $('.more', el); if (b) b.onclick = () => { st.nzAll = !st.nzAll; renderNzCard(false); };
    $$('button.nz__type', el).forEach(q => q.onclick = () => {
      st.nzT = st.nzT === q.dataset.t ? '' : q.dataset.t; renderNzCard(false);
      const f = $(`button[data-t="${q.dataset.t}"]`, el); if (f) f.focus({ preventScroll: true });
    });
    if (el.classList.contains('is-in')) showBars(el);
    if (swap) { el.classList.remove('is-swap'); void el.offsetWidth; el.classList.add('is-swap'); }
  }
  /* Путь человека: этапы жизни по порядку, высота столбца = число назначений (на телефоне — список с полосами) */
  let nzW = 0;
  function renderLife(animate) {
    const host = $('#nzChart'), W = host.clientWidth; if (!W) return;
    nzW = W;
    const L = nzStages().filter(x => x.id !== 'spec'), mx = Math.max(...L.map(x => x.v));
    host.style.height = ''; host.style.setProperty('--n', L.length);
    host.innerHTML = L.map((s, i) => { const nm = t('lf_' + s.id), val = n(s.v);
      return `<button type="button" class="lf" data-id="${s.id}" aria-pressed="${s.id === st.nz}" aria-label="${esc(nm)}: ${val}" style="--c:${s.c};--i:${i};--h:${Math.max(s.v / mx, .02).toFixed(4)}">
        <span class="lf__t"><b>${val}</b><span>${nm}</span><em>${pct(s.v / nzTot * 100)}</em></span>
        <span class="lf__bar"><i></i></span>
        <span class="lf__ax"><span class="lf__ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${s.ic}</svg></span><span class="lf__k">${String(i + 1).padStart(2, '0')}</span></span>
      </button>`; }).join('');
    const sp = nzStages().find(x => x.id === 'spec');
    $('#nzChips').innerHTML = sp ? `<button type="button" class="chip" data-id="spec" aria-pressed="${st.nz === 'spec'}" style="--c:${sp.c}">${t('lf_spec')} <b>${n(sp.v)}</b></button>` : '';
    host.classList.toggle('is-new', !!animate);
  }
  let nzSmall = innerWidth <= 900;
  function bindNz() {
    ['#nzChart', '#nzChips'].forEach(x => $(x).addEventListener('click', e => { const b = e.target.closest('button[data-id]'); if (b) pickNz(b.dataset.id); }));
    new ResizeObserver(() => {
      if (Math.abs($('#nzChart').clientWidth - nzW) > 1) renderLife(false);
      if (nzSmall !== innerWidth <= 900) { nzSmall = !nzSmall; renderNzCard(false); }
    }).observe($('#nzChart'));
  }

  /* ---------- Филиал ВКО: первое полугодие 2026 к 2025 ---------- */
  const EA = window.EAST;
  const EMI = { app: 1, ref: 3, gg: 5 };
  function cmpRow(i, name, a, b, max, right) {
    return `<li style="--i:${i};--a:${Math.max(a / max, .008)};--b:${Math.max(b / max, .008)}"><span class="cmp__n">${esc(name)}</span>${right}<span class="cmp__t"><i></i><i></i></span></li>`;
  }
  function renderEast() {
    const per = Math.round(EA.pens / EA.pop * 100);
    $('#eaPop').innerHTML = `<div class="dots" aria-hidden="true">${Array.from({ length: 100 }, (_, i) => `<i${i < per ? ' class="is-on"' : ''} style="--i:${i}"></i>`).join('')}</div>
      <p>${t('ea_pop', { n: per })}</p><ul><li><b>${num(EA.pop)}</b><span>${t('ea_pop_n')}</span></li><li><b>${num(EA.pens)}</b><span>${t('ea_pens')}</span></li><li><b>${num(EA.ben)}</b><span>${t('ea_ben')}</span></li></ul>`;
    $('#eaFacts').innerHTML = [[EA.staff, 'ea_staff'], [EA.depts, 'ea_depts'], [EA.rural, 'ea_rural'], [EA.villages, 'ea_vill']].map(([v, k], i) => `<div class="fact" style="--i:${i}"><b>${num(v)}</b><span>${t(k)}</span></div>`).join('');
    const sa = EA.src.reduce((a, x) => a + x[1], 0), sb = EA.src.reduce((a, x) => a + x[2], 0), mx = Math.max(...EA.src.map(x => Math.max(x[1] / sa, x[2] / sb)));
    $('#eaSrc').innerHTML = EA.src.map(([id, a, b], i) => {
      const d = b / sb * 100 - a / sa * 100;
      return cmpRow(i, t('es_' + id), a / sa, b / sb, mx, `<span class="cmp__v"><b>${pct(b / sb * 100)}</b><span class="delta delta--${d > 0 ? 'up' : d < 0 ? 'down' : 'flat'}">${d > 0 ? '+' : d < 0 ? '−' : ''}${d1(Math.abs(d))} ${t('pp')}</span></span>`);
    }).join('');
    $('#eaSrcNote').textContent = t('ea_src_note', { a: n(sa), b: n(sb) });
    seg($('#eaTabs'), Object.keys(EMI).map(k => [k, t('em_' + k)]), st.eaM, id => { if (id !== st.eaM) { st.eaM = id; renderEastDep(true); } });
    renderEastDep(false);
    const S = i => EA.dep.reduce((a, d) => a + d[i], 0);
    $('#eaYear').innerHTML = [['ey_ref', S(3), S(4), COL.accent, false, COL.coral], ['ey_gg', S(5), S(6), COL.sky, false, COL.violet], ['ey_train', ...EA.train, COL.gold, true, COL.sky], ['ey_exec', ...EA.exec, COL.violet, null, '#f29cc0']].map(([k, a, b, c, good, c0], i) =>
      `<div class="yc" style="--i:${i};--c:${c};--c0:${c0};--a:${a / Math.max(a, b)};--b:${b / Math.max(a, b)}"><div class="yc__t"><b>${num(b)}</b>${delta(b, a, good)}<span>${t(k)}</span></div>
        <div class="yc__v" aria-hidden="true"><span><em>${n(a)}</em><i></i><small>2025</small></span><span><em>${n(b)}</em><i></i><small>2026</small></span></div></div>`).join('');
    const p = EA.over.back / EA.over.sum, R = 70, Lc = 2 * Math.PI * R;
    $('#eaOver').innerHTML = `<div class="ring"><svg viewBox="0 0 160 160" aria-hidden="true"><circle cx="80" cy="80" r="${R}"/><circle class="ring__p" cx="80" cy="80" r="${R}" style="--l:${Lc};--o:${Lc * (1 - p)}"/></svg><b>${num(p * 100, { dec: 1, suf: '%' })}</b></div>
      <div class="ea__ot"><h3>${t('ov_title')}</h3><p>${t('ov_of', { s: `<b>${tgs(EA.over.sum)}</b>` })}</p>
        <dl><div><dt>${t('ov_back')}</dt><dd>${tgs(EA.over.back)}</dd></div><div><dt>${t('ov_left')}</dt><dd>${tgs(EA.over.sum - EA.over.back)}</dd></div></dl></div>
      <div class="ea__fl"><h3>${t('fl_title')}</h3><p>${t('fl_text')}</p><dl><div><dd>${n(EA.files[0])}</dd><dt>${t('fl_25')}</dt></div><div><dd>${n(EA.files[1])}</dd><dt>${t('fl_26')}</dt></div></dl></div>`;
    ['#eaPop', '#eaFacts', '#eaYear', '#eaOver'].forEach(x => armCounters($(x)));
  }
  function renderEastDep(animate) {
    const i = EMI[st.eaM], host = $('#eaDep'), rows = EA.dep.slice().sort((a, b) => b[i + 1] - a[i + 1]), max = Math.max(...rows.map(d => Math.max(d[i], d[i + 1])));
    host.classList.remove('is-in');
    host.innerHTML = rows.map((d, k) => cmpRow(k, lbl(window.DEPT, d[0]), d[i], d[i + 1], max, `<span class="cmp__v"><small>${n(d[i])}</small><b>${n(d[i + 1])}</b>${delta(d[i + 1], d[i], st.eaM === 'app' ? true : false)}</span>`)).join('');
    if (animate || host.closest('.is-in')) requestAnimationFrame(() => requestAnimationFrame(() => host.classList.add('is-in')));
  }

  /* ---------- Каждый филиал вблизи: любой из 20, 2026 к 2025. У ВКО — ещё блоки по презентации филиала ---------- */
  const RG_DETAIL = 'KZ63', RG_MET = ['appointments', 'growth', 'refusal_rate', 'returns'];
  st.rg = byCode[localStorage.getItem('sb_reg')] ? localStorage.getItem('sb_reg') : RG_DETAIL; st.rgM = 'appointments'; st.rgMon = LASTM;
  const rgLabel = c => fullName(c).replace(/^Г\. /, 'г. ');
  const rgKey = c => regionName(c).replace(/^г\.\s*/, '');
  const rgOrder = () => [...CODES].sort((a, b) => rgKey(a).localeCompare(rgKey(b), st.lang));
  const monSpan = last => `${mon(0, 'short')}–${mon(last, 'short')} 2026`;
  const dpp = (v, a) => { const d = v - a; return `<span class="delta delta--${d > 0 ? 'down' : d < 0 ? 'up' : 'flat'}">${d > 0 ? '↑' : d < 0 ? '↓' : '→'} ${d1(Math.abs(d))} ${t('pp')}</span>`; };
  function renderRegion() {
    if (!has('#rgBody')) return;
    const c = st.rg, b = byCode[c], i = RIDX[c], all = dsData(null), body = $('#rgBody');
    const live = body.classList.contains('is-in') && !EXPORT;
    if (live) body.classList.remove('is-in');
    $('#rgName').textContent = rgLabel(c);
    $('#rgBtn').setAttribute('aria-label', t('rg_pick') + ': ' + rgLabel(c));
    $$('#rgBar .ds__arr').forEach(x => x.setAttribute('aria-label', t(x.dataset.d < 0 ? 'ds_prev' : 'ds_next')));
    $('#rgList').innerHTML = rgOrder().map(k => `<button type="button" class="rg__opt" data-code="${k}" aria-pressed="${k === c}">${esc(rgLabel(k))}</button>`).join('');
    const rank = [...B].sort((x, y) => y.app - x.app).findIndex(x => x.code === c) + 1;
    $('#rgChips').innerHTML = $('#rgChips2').innerHTML = `<span class="ds__chip">${t('ds_rank', { r: rank, n: B.length })}</span><span class="ds__chip">${t('ds_share', { p: pct(b.app / all.app * 100) })}</span>`;
    // 9 месяцев: 2026 к 2025
    const Y = [['m_appointments', b.appPrev, b.app, COL.accent, true, n], ['m_refusals', b.refPrev, b.ref, COL.gold, false, n],
      ['m_refusal_rate', b.refPrev / b.appPrev * 100, b.rate, COL.coral, 'pp', v => pct(v)], ['m_returns', b.retPrev, b.ret, COL.violet, false, n]];
    $('#rgYear').innerHTML = Y.map(([k, a, v, col, good, f], q) => { const mx = Math.max(a, v) || 1;
      return `<div class="yc" style="--i:${q};--c:${col};--c0:var(--y25);--a:${Math.max(a / mx, .02)};--b:${Math.max(v / mx, .02)}"><div class="yc__t"><b>${f(v)}</b>${good === 'pp' ? dpp(v, a) : delta(v, a, good)}<span>${t(k)}</span></div>
        <div class="yc__v" aria-hidden="true"><span><em>${f(a)}</em><i></i><small>2025</small></span><span><em>${f(v)}</em><i></i><small>2026</small></span></div></div>`; }).join('');
    // выплаты по месяцам
    const ms = Array.from({ length: PD.months }, (_, m) => regPay(i, m)), mm = Math.max(...ms) || 1, tot = ms.reduce((s, v) => s + v, 0);
    let totAll = 0; for (let m = 0; m < PD.months; m++) CODES.forEach((_, j) => { totAll += regPay(j, m); });
    $('#rgPay').innerHTML = `<div class="panel__head"><h3>${t('rg_pay')}</h3><span>${t('rg_pay_note', { per: monSpan(LASTM), s: tgs(tot), p: pct(tot / totAll * 100) })}</span></div>
      <p class="rg__read" id="rgRead" aria-live="polite"></p>
      <div class="rg__cols" id="rgCols" role="group" aria-label="${t('rg_pay')}">${ms.map((v, m) => `<button type="button" data-m="${m}" aria-pressed="${m === st.rgMon}" style="--h:${Math.max(v / mm, .02)};--i:${m}" aria-label="${cap(mon(m))}: ${tgs(v)}"><span class="rg__col"><i></i></span><span class="rg__cm">${mon(m, 'short')}</span></button>`).join('')}</div>`;
    rgRead(st.rgMon);
    // новые назначения по этапам жизни
    const nz = LIFE.map(([id, col, ids]) => [id, col, NZ.filter(x => ids.includes(x.id)).reduce((s, x) => s + Math.max(x.regs[i], 0), 0)]).filter(x => x[2] > 0).sort((x, y) => y[2] - x[2]);
    const nt = nz.reduce((s, x) => s + x[2], 0) || 1;
    $('#rgNz').innerHTML = `<div class="panel__head"><h3>${t('rg_nz')}</h3><span>${t('rg_nz_note', { per: monSpan(window.NAZ.months - 1), n: n(nt) })}</span></div>
      <ol class="bars">${nz.map(([id, col, v], q) => `<li class="bar-row bar-row--dot" style="--i:${q};--c:${col}"><span class="bar-row__name">${t('lf_' + id)}</span><span class="bar-row__v"><small>${n(v)}</small>${pct(v / nt * 100)}</span><span class="bar-row__track"><i style="--w:${Math.max(v / nz[0][2], .012)}"></i></span></li>`).join('')}</ol>`;
    // по счетам за год
    const acc = ACC_IDS.map(k => { let v = 0; for (let m = 0; m < PD.months; m++) v += regAcc([i], k, m); return [k, v]; }).filter(x => x[1] > 0).sort((x, y) => y[1] - x[1]);
    $('#rgAcc').innerHTML = `<div class="panel__head"><h3>${t('rg_acc')}</h3><span>${monSpan(LASTM)}</span></div>
      <ol class="bars">${acc.map(([k, v], q) => `<li class="bar-row bar-row--dot" style="--i:${q};--c:${ACC_COL[k]}"><span class="bar-row__name">${esc(lbl(window.ACC, k + '_s'))}</span><span class="bar-row__v"><small>${tgs(v)}</small>${pct(v / (tot || 1) * 100)}</span><span class="bar-row__track"><i style="--w:${Math.max(v / acc[0][1], .012)}"></i></span></li>`).join('')}</ol>`;
    renderRank();
    $('#rgMore').hidden = c !== RG_DETAIL;
    $('#rgNone').hidden = c === RG_DETAIL;
    $('#rgNone').innerHTML = `<p>${t('rg_none')}</p><button type="button" class="more more--sm" data-code="${RG_DETAIL}">${t('rg_none_btn')}</button>`;
    if (live) requestAnimationFrame(() => requestAnimationFrame(() => body.classList.add('is-in')));
  }
  function renderRank() {
    const M = METRICS[st.rgM], rows = [...B].sort((x, y) => M.val(y) - M.val(x)), mx = Math.max(...B.map(x => Math.abs(M.val(x)))) || 1;
    $('#rgRank').innerHTML = `<div class="panel__head"><h3>${t('rg_rank')}</h3><span>${t('rg_rank_note')}</span></div>
      <div class="seg seg--sm" role="tablist" id="rgTabs"></div>
      <ol class="rg__rows">${rows.map((x, q) => { const v = M.val(x); return `<li style="--i:${q}"><button type="button" class="rg__row${v < 0 ? ' is-neg' : ''}" data-code="${x.code}" aria-pressed="${x.code === st.rg}" style="--w:${Math.max(Math.abs(v) / mx, .012)}"><span class="rg__pos">${q + 1}</span><span class="rg__rn">${esc(regionName(x.code))}</span><span class="rg__rv">${M.fmt(v)}</span><span class="rg__rt"><i></i></span></button></li>`; }).join('')}</ol>`;
    seg($('#rgTabs'), RG_MET.map(k => [k, t('m_' + k)]), st.rgM, id => { if (id !== st.rgM) { st.rgM = id; renderRank(); } });
  }
  function rgRead(m) {
    const i = RIDX[st.rg];
    $('#rgRead').innerHTML = `<b>${tgs(regPay(i, m))}</b><span>${cap(mon(m))} 2026 · ${t('rg_cnt', { v: cnts(regPay(i, m, 0)) })}</span>`;
  }
  function rgSelect(code) {
    if (!byCode[code] || code === st.rg) return;
    st.rg = code; localStorage.setItem('sb_reg', code);
    renderRegion();
  }
  function rgList(open) {
    const list = $('#rgList'), btn = $('#rgBtn');
    if (open === !list.hidden) return;
    btn.setAttribute('aria-expanded', String(open));
    if (open) { list.hidden = false; requestAnimationFrame(() => list.classList.add('is-open')); const cur = $('[aria-pressed="true"]', list); if (cur) cur.focus({ preventScroll: true }); }
    else { list.classList.remove('is-open'); list.hidden = true; }
  }
  function bindRegion() {
    if (!has('#rgBody')) return;
    $('#rgBtn').addEventListener('click', () => rgList($('#rgList').hidden));
    $('#rgList').addEventListener('click', e => { const o = e.target.closest('.rg__opt'); if (!o) return; rgList(false); $('#rgBtn').focus({ preventScroll: true }); rgSelect(o.dataset.code); });
    $('#rgBar').addEventListener('click', e => { const a = e.target.closest('.ds__arr'); if (!a) return; const o = rgOrder(), k = o.indexOf(st.rg); rgSelect(o[(k + +a.dataset.d + o.length) % o.length]); });
    $('#rgSel').addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#rgList').hidden) { rgList(false); $('#rgBtn').focus(); } });
    document.addEventListener('click', e => { if (!e.target.closest('#rgSel')) rgList(false); });
    $('#rgRank').addEventListener('click', e => { const r = e.target.closest('.rg__row'); if (r) rgSelect(r.dataset.code); });
    $('#rgNone').addEventListener('click', e => { const b = e.target.closest('[data-code]'); if (b) rgSelect(b.dataset.code); });
    const cols = $('#rgPay');
    cols.addEventListener('click', e => { const b = e.target.closest('.rg__cols button'); if (!b) return; st.rgMon = +b.dataset.m; $$('.rg__cols button', cols).forEach(x => x.setAttribute('aria-pressed', String(x === b))); rgRead(st.rgMon); });
    cols.addEventListener('pointerover', e => { const b = e.target.closest('.rg__cols button'); if (b && e.pointerType === 'mouse') rgRead(+b.dataset.m); });
    cols.addEventListener('pointerleave', () => rgRead(st.rgMon));
  }
  const QS_IC = ['<rect x="5" y="4.5" width="14" height="16" rx="2.5"/><path d="M9 4.5V3h6v1.5M8.5 11l1.6 1.6L13 9.8M8.5 16.5h7"/>', '<path d="M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6"/>', '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.3-4.3M11 8v3.5M11 14h.01"/>', '<path d="M12 3 5 6v5.5c0 4.4 2.9 7.8 7 9.5 4.1-1.7 7-5.1 7-9.5V6z"/><path d="m9 12 2.2 2.2L15.2 10"/>'];
  function renderSteps() {
    $('#qStepList').innerHTML = QS_IC.map((ic, i) => `<li style="--i:${i}"><span class="steps__ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ic}</svg></span><h4>${t('qs_' + (i + 1))}</h4><p>${t('qs_' + (i + 1) + 't')}</p></li>`).join('');
  }

  /* ---------- Таймлапс на карте: январь → ноябрь ---------- */
  let tlOn = false, tlTimer = 0;
  function tlRender() {
    $('#tlMonth').textContent = cap(mon(st.mapM)) + ' 2026';
    $('#tlBtn').textContent = tlOn ? t('tl_stop') : t('tl_play');
    $('#tlBtn').setAttribute('aria-pressed', String(tlOn));
  }
  function tlStop() { tlOn = false; clearTimeout(tlTimer); tlRender(); }
  function tlStep() {
    tlRender(); updateMap(true);
    renderDossier(false);
    if (tlOn && st.mapM < LASTM) tlTimer = setTimeout(() => { st.mapM++; tlStep(); }, 1000);
    else tlStop();
  }
  function bindTimelapse() {
    $('#tlBtn').addEventListener('click', () => {
      if (tlOn) { tlStop(); return; }
      tlOn = true; st.mapM = 0; tlStep();
    });
  }

  /* ---------- Графики: создать, когда раздел виден ---------- */
  let libPromise;
  const loadScript = src => new Promise((ok, fail) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = fail; document.head.appendChild(s); });
  const loadLib = () => libPromise || (libPromise = loadScript('vendor/echarts.min.js').then(() => loadScript('vendor/kz-map.js')));
  function makeChart(id, optFn, after) {
    const el = document.getElementById(id);
    if (echarts.getInstanceByDom(el)) return echarts.getInstanceByDom(el);   // уже создан
    const c = echarts.init(el, null, { renderer: 'canvas' });
    c.setOption(EXPORT ? { ...optFn(), animation: false } : optFn());
    new ResizeObserver(() => { if (c.getWidth() !== el.clientWidth || c.getHeight() !== el.clientHeight) c.resize(); }).observe(el);   // размер не менялся — не перерисовывать
    after && after(c);
    return c;
  }
  const chartInits = {
    growthChart: () => { charts.growth = makeChart('growthChart', growthOption); },
    payChart: () => { charts.pay = makeChart('payChart', payOption, c => monthClick(c, pickMonth)); },
    dsChart: () => { charts.ds = makeChart('dsChart', dsOption, c => c.on('click', p => { st.payFocus = true; setMonth(p.dataIndex, true); })); },
    wfChart: () => { charts.wf = makeChart('wfChart', wfOption); },
    incmChart: () => { charts.incm = makeChart('incmChart', incmOption); },
    accChart: () => { charts.acc = makeChart('accChart', accOption, c => monthClick(c, pickMonth)); },
    mapChart: () => {
      echarts.registerMap('kz', window.KZ_GEO);
      charts.map = makeChart('mapChart', mapOption, c => {
        c.on('click', p => { if (byCode[p.name]) selectRegion(p.name, true); });
        mapWH = el2key(); let raf = 0; new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(fitMap); }).observe($('#mapChart'));
      });
      tweenMap();
    }
  };


  /* ---------- Режим снимка (рамка для PDF): всё в конечном виде ---------- */
  // html2canvas плохо рисует внутренние тени-полоски (inset 3px 0 0 цвет): превращаем их в фон-полоску
  function exportStripes() {
    const split = v => { const out = []; let d = 0, cur = ''; for (const ch of v) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && !d) { out.push(cur.trim()); cur = ''; } else cur += ch; } if (cur.trim()) out.push(cur.trim()); return out; };
    document.querySelectorAll('main *').forEach(el => {
      const cs = getComputedStyle(el), bs = cs.boxShadow;
      if (!bs || bs === 'none' || bs.indexOf('inset') < 0) return;
      const keep = [], imgs = [], sizes = [], pos = [];
      for (const part of split(bs)) {
        if (!/\binset\b/.test(part)) { keep.push(part); continue; }
        const col = (part.match(/rgba?\([^)]*\)/) || [''])[0];
        const n = part.replace(col, '').replace('inset', '').trim().split(/\s+/).map(parseFloat);
        const [x, y, blur] = n;
        if (!col || blur || (!x === !y)) continue;       // тонкие блики просто убираем
        imgs.push(`linear-gradient(${col}, ${col})`);
        if (x) { sizes.push(`${Math.abs(x)}px 100%`); pos.push(x > 0 ? 'left top' : 'right top'); }
        else { sizes.push(`100% ${Math.abs(y)}px`); pos.push(y > 0 ? 'left top' : 'left bottom'); }
      }
      el.style.boxShadow = keep.length ? keep.join(', ') : 'none';
      if (imgs.length && cs.backgroundImage === 'none') {
        el.style.backgroundImage = imgs.join(', '); el.style.backgroundSize = sizes.join(', ');
        el.style.backgroundPosition = pos.join(', '); el.style.backgroundRepeat = 'no-repeat';
      }
    });
  }
  function exportPrep() {
    $$('.reveal, .kpis, .recips, .facts, .qsum, .risks, .ea__facts, .ea__year, .rg__body').forEach(el => {
      el.classList.add('is-in');
      $$('.frows, .bars, .cmp, .mcols', el).forEach(x => x.classList.add('is-in'));
      if (el.matches('.risks, .acclist')) growBars(el);
      $$('.tops, .acclist', el).forEach(growBars);
    });
    $$('[data-count]').forEach(c => { pending.delete(c); counted.delete(c); setCount(c, false); });
    window.SB_READY = Promise.all([loadLib(), document.fonts ? document.fonts.ready : null]).then(() => {
      ['payChart', 'accChart', 'growthChart', 'mapChart', 'wfChart', 'incmChart'].forEach(id => chartInits[id]());
      return new Promise(r => setTimeout(r, 700));
    }).then(() => {
      // html2canvas рисует SVG отдельной картинкой без стилей страницы — переносим стили прямо в SVG
      const P = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'stroke-dashoffset', 'opacity', 'fill-opacity', 'stroke-opacity', 'transform', 'transform-origin', 'transform-box'];
      $$('svg').forEach(svg => [svg, ...svg.querySelectorAll('*')].forEach(n => {
        const cs = getComputedStyle(n); P.forEach(k => { const v = cs.getPropertyValue(k); if (v) n.style.setProperty(k, v); });
      }));
      $$('[data-count]').forEach(c => setCount(c, false));
      exportStripes();
    });
  }

  /* ---------- Появление при прокрутке ---------- */
  function observe() {
    if (EXPORT) { exportPrep(); return; }
    const io = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const el = e.target;
        io.unobserve(el);
        el.classList.add('is-in');
        $$('.frows, .bars, .cmp', el).forEach(x => x.classList.add('is-in'));
        if (el.matches('.risks, .acclist')) growBars(el);
        $$('.tops', el).forEach(growBars);
        $$('[data-count]', el).forEach(c => { if (pending.has(c)) { pending.delete(c); setCount(c, true); } });
        if (el.matches('.bars')) el.classList.add('is-in');
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    $$('.reveal, .kpis, .recips, .facts, .qsum, .risks, .ea__facts, .ea__year, .rg__body').forEach(el => io.observe(el));

    const cio = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        cio.unobserve(e.target);
        const go = () => chartInits[e.target.id] && chartInits[e.target.id]();
        Promise.all([loadLib(), document.fonts ? document.fonts.ready : null]).then(go);
      }
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.2 });
    ['payChart', 'accChart', 'growthChart', 'mapChart', 'dsChart', 'wfChart', 'incmChart'].forEach(id => cio.observe(document.getElementById(id)));
  }

  /* ---------- Плавная прокрутка (свои 0,9–2 с) ---------- */
  let scrollAnim = 0;
  function smoothScrollTo(y, dur, done) {
    cancelAnimationFrame(scrollAnim);
    // y может быть функцией: блоки ниже подгружаются и растут, пока едем, — цель уточняется на ходу
    const goal = () => Math.max(0, Math.min(typeof y === 'function' ? y() : y, document.documentElement.scrollHeight - innerHeight));
    const start = scrollY, dist = goal() - start;
    if (reduced) { scrollTo(0, start + dist); if (done) done(); return; }
    const time = dur || Math.min(2000, Math.max(900, Math.abs(dist) * 0.5));
    const t0 = performance.now();
    const ease = p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
    const step = now => {
      const p = Math.min(1, (now - t0) / time);
      scrollTo(0, start + (goal() - start) * ease(p));
      if (p < 1) scrollAnim = requestAnimationFrame(step); else if (done) done();
    };
    scrollAnim = requestAnimationFrame(step);
  }
  ['wheel', 'touchstart', 'keydown'].forEach(ev => addEventListener(ev, e => {
    if (ev === 'keydown' && ['PageDown', 'PageUp'].includes(e.key)) return;
    cancelAnimationFrame(scrollAnim); navUnlock();
  }, { passive: true }));

  /* Активный пункт меню. Пока едем к выбранному разделу, подсвечен он, а не все по пути */
  let navCur = 'overview', navGoal = null;
  function navPaint(center) {
    const id = navGoal || navCur, nav = $('.nav');
    $$('a', nav).forEach(l => {
      const on = l.getAttribute('href') === '#' + id, was = l.classList.contains('is-active');
      l.classList.toggle('is-active', on);
      if (on) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current');
      if (on && (!was || center) && nav.scrollWidth > nav.clientWidth)
        nav.scrollTo({ left: l.offsetLeft - nav.offsetLeft - nav.clientWidth / 2 + l.offsetWidth / 2, behavior: reduced || center ? 'auto' : 'smooth' });
    });
  }
  function navUnlock() { if (navGoal) { navGoal = null; navPaint(); } }

  const sections = () => $$('main > section');
  const secTop = el => el.id === 'overview' ? 0 : el.getBoundingClientRect().top + scrollY - $('#bar').offsetHeight + 1;
  function bindNav() {
    $$('[data-nav]').forEach(a => a.addEventListener('click', e => {
      e.preventDefault();
      const target = document.getElementById(a.getAttribute('href').slice(1));
      if (!target) return;
      navGoal = target.id; navPaint();
      // Приехали: если блоки выше успели дорасти, мягко доводим до начала раздела (касание всё отменяет)
      const settle = left => setTimeout(() => {
        if (navGoal !== target.id) return;
        if (left && Math.abs(secTop(target) - scrollY) > 3) smoothScrollTo(() => secTop(target), 350, () => settle(left - 1));
        else navUnlock();
      }, 400);
      smoothScrollTo(() => secTop(target), 0, () => settle(2));
    }));
    // Пульт презентации / клавиши PageDown, PageUp — к следующему разделу
    addEventListener('keydown', e => {
      if (!['PageDown', 'PageUp'].includes(e.key) || e.target.closest('input, textarea') || isFull()) return;
      e.preventDefault();
      const tops = sections().map(secTop), y = scrollY + 4;
      const next = e.key === 'PageDown' ? tops.find(v => v > y) : [...tops].reverse().find(v => v < y - 8);
      if (next !== undefined) smoothScrollTo(next, 1200);
    });
    const sio = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) { navCur = e.target.id; navPaint(); }
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections().forEach(s => sio.observe(s));
    const bar = $('#bar');
    const onScroll = () => bar.classList.toggle('is-solid', scrollY > 8);
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
  }


  /* ---------- Таблицы для Excel: лист на каждый раздел сайта ---------- */
  function buildSheets() {
    const M = PD.months, MS = Array.from({ length: M }, (_, m) => cap(mon(m)));
    const plain = k => t(k).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const note = `${t('brand')} · ${D.period[st.lang]}` + (window.DEMO ? ' · ' + t('demo_note') : '');
    const FMT = { t: 12, i: 3, d: 4, d2: 11, p: 5 }, TOT = { t: 8, i: 9, d: 13, d2: 13, p: 10 };
    const cell = (v, f, tot) => v && typeof v === 'object' ? v : { v, s: tot ? TOT[f] : typeof v === 'string' && f !== 't' ? 12 : FMT[f] };
    const sheet = (name, title, blocks, widths) => {
      const rows = [[{ v: title, s: 1 }], [{ v: note, s: 7 }], []];
      rows[0].ht = 26;
      for (const b of blocks) {
        if (b.title) rows.push([{ v: b.title, s: 6 }]);
        if (b.note) rows.push([{ v: b.note, s: 7 }]);
        const hr = b.head.map((h, i) => ({ v: h, s: b.fmt[i] === 't' ? 2 : 14 })); hr.ht = 34; rows.push(hr);
        b.rows.forEach(r => rows.push(r.map((v, i) => cell(v, b.fmt[i]))));
        if (b.total) rows.push(b.total.map((v, i) => i === 0 ? { v, s: 8 } : cell(v, b.fmt[i], true)));
        rows.push([], []);
      }
      return { name, rows, widths };
    };
    const sum = a => a.reduce((x, v) => x + (typeof v === 'number' ? v : 0), 0);
    const colTot = rows => rows[0].map((_, i) => i === 0 ? t('total') : sum(rows.map(r => r[i])));
    const share = (a, b) => b ? a / b : '';
    const out = [];

    // 1. Обзор
    const types = D.paymentTypes;
    out.push(sheet(t('nav_overview'), plain('hero_title'), [{
      title: t('xl_main'), head: [t('xl_ind'), t('xl_val')], fmt: ['t', 'i'],
      rows: [
        [cap(t('kpi_services')), D.services], [cap(t('kpi_appointments')), D.appointments], [t('xl_app_prev'), D.appointmentsPrev],
        [cap(t('kpi_types')), types[types.length - 1][1]], [t('xl_ref_all'), D.refusals], [t('xl_ref_prev'), D.refusalsPrev],
        [cap(t('kpi_gk')), D.refusalsByGK], [cap(t('r_total')), D.recipients.total]
      ]
    }], [60, 18]));

    // 1а. Получатели пенсий и пособий
    if (window.RECIP && has('#ppAll')) {
      const R = window.RECIP, P = R.pens, G = R.gsp, S = R.sgp, all = PP_KINDS.reduce((s, k) => s + R[k].n, 0);
      out.push(sheet(t('xl_sh_people'), plain('pp_title'), [
        { title: t('pp_xl_all'), note: t('pp_all_note'), head: [t('xl_cat'), t('xl_ppl'), t('pp_xl_avg'), t('col_share'), t('pp_xl_new')], fmt: ['t', 'i', 'i', 'p', 'i'],
          rows: PP_KINDS.map(k => [t('pp_k_' + k), R[k].n, R[k].avg, share(R[k].n, all), R[k].new ? R[k].new[0] : '']), total: [t('total'), all, '', '', ''] },
        { title: t('pp_st_title'), head: [t('pp_xl_stazh'), t('xl_ppl'), t('pp_xl_avg')], fmt: ['t', 'i', 'i'], rows: P.stazh.map(([id, c, a]) => [cap(t('pp_st_' + id)), c, a]) },
        { title: t('pp_dis_title'), head: [t('xl_cat'), t('xl_ppl'), t('col_share')], fmt: ['t', 'i', 'p'], rows: G.groups.map(([id, c]) => [cap(t('pp_g_' + id)), c, share(c, G.dis)]), total: [t('total'), G.dis, ''] },
        { title: t('pp_loss_title'), head: [t('pp_xl_deps'), t('xl_ppl'), t('pp_xl_avg')], fmt: ['t', 'i', 'i'], rows: G.deps.map(([k, c, a]) => [t('pp_dep' + k), c, a]) },
        { title: t('pp_sp_title'), head: [t('xl_cat'), t('xl_ppl')], fmt: ['t', 'i'], rows: S.cats.map(([id, c]) => [t('pp_sp_' + id), c]), total: [t('total'), S.n] },
        { title: t('pp_xl_more'), head: [t('xl_ind'), t('xl_val')], fmt: ['t', 'i'], rows: [
          [t('pp_xl_women'), P.women], [t('pp_xl_rural'), P.rural], [t('pp_xl_min'), P.min], [t('pp_xl_lgot'), P.lgot],
          [t('pp_xl_mnogo'), P.mnogo[0]], [t('pp_xl_altyn'), P.mnogo[1]], [t('pp_xl_kumis'), P.mnogo[2]],
          [t('pp_xl_vov'), S.vov[0]], [t('pp_xl_vovdis'), S.vov[1]]] }
      ], [58, 18, 18, 14, 22]));
    }

    // 2. Выплаты по месяцам
    const AS = k => lbl(window.ACC, k + '_s');
    const accHead = [t('xl_month'), ...ACC_IDS.map(AS), t('total')], accFmt = ['t', ...ACC_IDS.map(() => 'i'), 'i'];
    const byMonth = met => MS.map((nm, m) => [nm, ...ACC_IDS.map(k => accOk(k, m) ? accSum(k, m, met) : '—'), allSum(m, met)]);
    const retRow = m => ACC_IDS.map(k => PD.acc[k].ret[m] ? PD.acc[k].ret[m][1] : '—');
    const sumR = byMonth(1), cntR = byMonth(0), retR = MS.map((nm, m) => [nm, ...retRow(m), sum(retRow(m))]);
    const RK = riskRows(LASTM);
    out.push(sheet(t('nav_pay'), plain('pay_title'), [
      { title: t('xl_pay_sum'), head: accHead, fmt: accFmt, rows: sumR, total: colTot(sumR) },
      { title: t('xl_pay_cnt'), head: accHead, fmt: accFmt, rows: cntR },
      { title: t('xl_pay_ret'), head: accHead, fmt: accFmt, rows: retR, total: colTot(retR) },
      { title: `${t('story_h')} · ${cap(mon(LASTM))} 2026`, head: [t('xl_risk'), t('xl_sum_t'), t('col_share')], fmt: ['t', 'i', 'p'],
        rows: RK.rows.map(r => [t('r_' + r.id), r.v, share(r.v, RK.tot)]), total: [t('total'), RK.tot, 1] },
      { title: t('xl_accs'), head: [t('xl_code'), t('xl_acc'), t('xl_desc')], fmt: ['t', 't', 't'],
        rows: ACC_IDS.map(k => [AS(k), lbl(window.ACC, k), lbl(window.ACC, k + '_f')]) }
    ], [34, ...ACC_IDS.map(() => 21), 23]));

    // 3. Виды выплат
    const tyRows = idx => ACC_IDS.flatMap(k => (PD.acc[k].types.length
      ? PD.acc[k].types.map(ty => [AS(k), typeName(ty[0]), ...MS.map((_, m) => ty[idx][m] || 0)])
      : [[AS(k), lbl(window.ACC, k + '_f'), ...MS.map((_, m) => accOk(k, m) ? accSum(k, m, idx === 3 ? 1 : 0) : 0)]]))
      .filter(r => sum(r.slice(2)) > 0);
    const tyS = tyRows(3).map(r => [...r, sum(r.slice(2))]).sort((a, b) => a[0] === b[0] ? b[b.length - 1] - a[a.length - 1] : 0);
    const tyC = tyRows(2);
    out.push(sheet(t('xl_sh_types'), t('xl_sh_types'), [
      { title: t('xl_types_sum'), head: [t('xl_acc'), t('col_type'), ...MS, t('total')], fmt: ['t', 't', ...MS.map(() => 'i'), 'i'], rows: tyS,
        total: [t('total'), '', ...MS.map((_, m) => sum(tyS.map(r => r[m + 2]))), sum(tyS.map(r => r[r.length - 1]))] },
      { title: t('xl_types_cnt'), head: [t('xl_acc'), t('col_type'), ...MS], fmt: ['t', 't', ...MS.map(() => 'i')], rows: tyC }
    ], [10, 52, ...MS.map(() => 20), 23]));

    // 4. Выплаты по регионам
    const regOrder = CODES.map((c, i) => [regionName(c), i]).sort((a, b) => a[0].localeCompare(b[0], st.lang));
    const regR = met => regOrder.map(([nm, i]) => [nm, ...MS.map((_, m) => regPay(i, m, met))]);
    const rS = regR(1).map(r => [...r, sum(r.slice(1))]), rC = regR(0);
    out.push(sheet(t('xl_sh_regpay'), t('xl_sh_regpay'), [
      { title: t('xl_reg_sum'), head: [t('xl_region'), ...MS, t('total')], fmt: ['t', ...MS.map(() => 'i'), 'i'], rows: rS, total: colTot(rS) },
      { title: t('xl_reg_cnt'), head: [t('xl_region'), ...MS], fmt: ['t', ...MS.map(() => 'i')], rows: rC, total: colTot(rC) }
    ], [30, ...MS.map(() => 20), 23]));

    // 5. Банки и памятные даты
    const bkR = ACC_IDS.flatMap(k => PD.acc[k].banks.map(([nm, arr]) => [AS(k), bankName(nm), ...MS.map((_, m) => arr[m] || 0)]))
      .filter(r => sum(r.slice(2)) > 0).map(r => [...r, sum(r.slice(2))]);
    const shB = has('.hol') ? t('xl_sh_banks') : t('xl_sh_banks_only');
    out.push(sheet(shB, shB, [
      { title: t('xl_banks'), head: [t('xl_acc'), t('col_bank'), ...MS, t('total')], fmt: ['t', 't', ...MS.map(() => 'i'), 'i'], rows: bkR },
      has('.hol') && { title: t('hol_title'), head: [t('xl_date'), t('xl_event'), t('xl_pays'), t('xl_sum_t'), ...MS], fmt: ['t', 't', 'i', 'i', ...MS.map(() => 'i')],
        rows: HOL.map(x => [window.HOLS[x.id].d[st.lang], window.HOLS[x.id].n[st.lang], x.c, x.s, ...MS.map((_, m) => x.sum[m] || 0)]),
        total: [t('total'), '', sum(HOL.map(x => x.c)), sum(HOL.map(x => x.s)), ...MS.map((_, m) => sum(HOL.map(x => x.sum[m])))] }
    ].filter(Boolean), [16, 44, ...MS.map(() => 20), 23]));

    // 6. Потоки
    out.push(sheet(t('nav_flows'), plain('flows_title'), [
      ...D.flows.map(f => ({ title: t('flow_' + f.id), head: [t('xl_dir'), t('xl_sum_bln'), t('xl_people_th'), t('xl_who'), t('col_share')], fmt: ['t', 'd', 'd', 't', 'p'],
        rows: f.items.map(it => [t('f_' + it.id), it.sum, it.people, t('u_' + it.unit), share(it.sum, f.total)]),
        total: [t('total'), f.total, f.people, '', 1] })),
      { title: t('xl_types_years'), head: [t('xl_year'), t('xl_types_n')], fmt: ['t', 'i'], rows: types.map(([y, v]) => [String(y), v]) }
    ], [44, 18, 18, 34, 12]));

    // 7. Филиалы
    const brR = [...B].sort((a, b) => regionName(a.code).localeCompare(regionName(b.code), st.lang)).map(b =>
      [regionName(b.code), b.app, b.appPrev, b.app / b.appPrev - 1, b.ref, b.refPrev, b.ref / b.app, b.back, b.front, b.ret, b.retPrev]);
    const bt = colTot(brR); bt[3] = sum(B.map(b => b.app)) / sum(B.map(b => b.appPrev)) - 1; bt[6] = bt[4] / bt[1];
    out.push(sheet(t('nav_regions'), plain('reg_title'), [{
      title: `${t('col_branch')} · ${D.period[st.lang]}`,
      head: [t('col_branch'), `${t('col_appointments')} 2026`, `${t('col_appointments')} 2025`, t('col_growth'), `${t('col_refusals')} 2026`, `${t('col_refusals')} 2025`, t('col_rate'),
        `${t('col_returns')}: ${t('back')}`, `${t('col_returns')}: ${t('front')}`, `${t('col_returns')} 2026`, `${t('col_returns')} 2025`],
      fmt: ['t', 'i', 'i', 'p', 'i', 'i', 'p', 'i', 'i', 'i', 'i'], rows: brR, total: bt
    }], [26, 16, 16, 12, 14, 14, 12, 16, 16, 16, 16]));

    // 8. Финансы
    const F = FIN, plR = (a, key) => a.map(([k, pl, fa]) => [t(key + k), pl, fa, share(fa, pl)]);
    const plT = a => [t('total'), sum(a.map(x => x[1])), sum(a.map(x => x[2])), share(sum(a.map(x => x[2])), sum(a.map(x => x[1])))];
    const planHead = [t('xl_src'), t('xl_plan_t'), t('xl_fact_t'), t('xl_exec')];
    const src = { msp: F.inc.msp, moh: F.inc.moh, mio: F.inc.asp.map((v, q) => v + F.inc.sp[q] + F.inc.uip[q]), enpf: F.inc.enpf };
    const incR = Array.from({ length: F.months }, (_, m) => [MS[m] || cap(mon(m)), ...Object.values(src).map(v => v[m]), sum(Object.values(src).map(v => v[m]))]);
    const mb = F.mio.banks.filter(b => b[1] > 0);
    out.push(sheet(t('nav_fin'), plain('fin_title'), [
      { title: cap(t('fin_gross')), head: planHead, fmt: ['t', 'i', 'i', 'p'], rows: plR(F.gross, 'inc_'), total: plT(F.gross) },
      { title: t('cost_title'), head: [t('xl_item'), t('xl_plan_t'), t('xl_fact_t'), t('xl_exec')], fmt: ['t', 'i', 'i', 'p'], rows: plR(F.cost, 'cost_'), total: plT(F.cost) },
      { title: t('net_title'), head: planHead, fmt: ['t', 'i', 'i', 'p'], rows: plR(F.net, 'inc_'), total: plT(F.net) },
      { title: t('incm_title') + ', ₸', head: [t('xl_month'), ...Object.keys(src).map(k => t('inc_' + k)), t('total')], fmt: ['t', 'i', 'i', 'i', 'i', 'i'], rows: incR, total: colTot(incR) },
      ...(has('.mio') ? [{ title: t('mio_title'), head: [t('xl_kind'), t('xl_pays'), t('xl_sum_t'), t('col_share')], fmt: ['t', 'i', 'i', 'p'],
        rows: F.mio.kinds.map(([k, c, v]) => [t('mk_' + k), c, v, share(v, sum(F.mio.kinds.map(x => x[2])))]),
        total: [t('total'), sum(F.mio.kinds.map(x => x[1])), sum(F.mio.kinds.map(x => x[2])), 1] },
      { title: `${t('mio_title')}: ${t('xl_by_banks')}`, head: [t('col_bank'), t('xl_pays'), t('xl_sum_t'), t('xl_fee_t'), t('xl_con')], fmt: ['t', 'i', 'i', 'i', 'i'],
        rows: mb.map(([nm, c, v, f, k]) => [bankName(nm), c, v, f, k || '—']), total: [t('total'), sum(mb.map(b => b[1])), sum(mb.map(b => b[2])), sum(mb.map(b => b[3])), sum(mb.map(b => b[4]))] },
      { title: t('mio_ways'), head: [t('xl_way'), t('xl_pays'), t('col_share')], fmt: ['t', 'i', 'p'],
        rows: F.mio.ways.map(([k, c]) => [t('mw_' + k), c, share(c, sum(F.mio.ways.map(x => x[1])))]), total: [t('total'), sum(F.mio.ways.map(x => x[1])), 1] }] : [])
    ], [46, 20, 20, 20, 20, 20]));

    // 9. Комиссии банкам, экономия, доходы за услуги
    const FE = window.FEES, I = window.INCOME, hs = sum(FE.home.map(h => h[1]));
    const svR = PD.econ.map((r, m) => [cap(mon(m)), r[1]]);
    const shF = has('.saving') || has('.income') ? t('xl_sh_fees') : t('fee_title');
    out.push(sheet(shF, t('fee_title'), [
      { title: t('fee_title'), head: [t('col_bank'), t('xl_pays'), t('xl_fee_t')], fmt: ['t', 'i', 'i'],
        rows: FE.banks.map(([nm, c, v]) => [bankName(nm), c, v || 0]), total: [t('total'), FE.cnt, FE.sum] },
      { title: t('fee_ways'), head: [t('xl_way'), t('xl_pays'), t('xl_tariff')], fmt: ['t', 'i', 'd2'], rows: FE.ways.map(([id, c, tr]) => [t('way_' + id), c, tr]) },
      { title: t('home_title', { n: n(hs) }), head: [t('xl_where'), t('xl_pays'), t('col_share')], fmt: ['t', 'i', 'p'],
        rows: FE.home.map(([id, c]) => [t('home_' + id), c, share(c, hs)]), total: [t('total'), hs, 1] },
      ...(has('.saving') ? [{ title: t('save_title'), head: [t('xl_ind'), t('xl_val')], fmt: ['t', 'i'], rows: [[t('mg_out'), FE.merge[0]], [t('mg_pay'), FE.merge[1]]] },
      { title: t('xl_save_m'), head: [t('xl_month'), t('xl_sum_t')], fmt: ['t', 'i'], rows: svR, total: colTot(svR) }] : []),
      has('.income') && { title: t('inc_title'), head: planHead, fmt: ['t', 'i', 'i', 'p'], rows: I.src.map(([id, v, pl]) => [t('inc_' + id), pl, v, share(v, pl)]),
        total: [t('total'), I.plan, I.fact, share(I.fact, I.plan)] }
    ].filter(Boolean), [44, 20, 20, 14]));

    // 10. Назначения
    const hid = t('xl_hidden');
    const nzR = LIFE.flatMap(([id, , ids]) => NZ.filter(x => ids.includes(x.id)).sort((a, b) => b.v - a.v)
      .map(x => [t('lf_' + id), nzName(x.id), t(x.src === 'rb' ? 'nz_rb' : 'nz_gfss'), x.v]));
    const nzRegR = NZ.slice().sort((a, b) => b.v - a.v).map(x => [nzName(x.id), ...regOrder.map(([, i]) => x.regs[i] < 0 ? hid : x.regs[i])]);
    out.push(sheet(t('nav_assign'), plain('nz_title'), [
      { title: `${t('xl_nz_types')} · ${t('xl_nz_period')}`, head: [t('xl_stage'), t('xl_nz_type'), t('xl_src'), t('xl_nz_n')], fmt: ['t', 't', 't', 'i'], rows: nzR,
        total: [t('total'), '', '', nzTot] },
      { title: t('nz_regs'), note: t('lf_hidden'), head: [t('xl_nz_type'), ...regOrder.map(r => r[0])], fmt: ['t', ...regOrder.map(() => 'i')], rows: nzRegR }
    ], [34, 46, ...regOrder.map(() => 15)]));

    // 11. Каналы
    const chT = chTotal();
    out.push(sheet(t('nav_channels'), t('ch_title'), [
      { title: t('ch_title'), head: [t('xl_channel'), t('xl_services'), t('col_share')], fmt: ['t', 'i', 'p'],
        rows: D.channels.map(c => [t('ch_' + c.id), c.value, share(c.value, chT)]), total: [t('total'), chT, 1] },
      { title: t('xl_ch_items'), head: [t('xl_channel'), t('col_type'), t('xl_qty')], fmt: ['t', 't', 'i'],
        rows: D.channels.flatMap(c => c.items.map(([id, v]) => [t('ch_' + c.id), lbl(PAY, id), v])) }
    ], [36, 52, 16]));

    // 12. ВКО
    const S = i => sum(EA.dep.map(d => d[i])), sa = sum(EA.src.map(x => x[1])), sb = sum(EA.src.map(x => x[2]));
    const depR = EA.dep.map(d => [lbl(window.DEPT, d[0]), d[1], d[2], d[3], d[4], d[5], d[6]]);
    out.push(sheet(t('nav_east'), plain('ea_title'), [
      { title: t('xl_main'), head: [t('xl_ind'), t('xl_val')], fmt: ['t', 'i'],
        rows: [['ea_pop_n', EA.pop], ['ea_pens', EA.pens], ['ea_ben', EA.ben], ['ea_staff', EA.staff], ['ea_depts', EA.depts], ['ea_rural', EA.rural], ['ea_vill', EA.villages]].map(([k, v]) => [cap(t(k)), v]) },
      { title: t('ea_src'), head: [t('xl_src'), '2025', '2026', `${t('col_share')} 2025`, `${t('col_share')} 2026`], fmt: ['t', 'i', 'i', 'p', 'p'],
        rows: EA.src.map(([id, a, b]) => [t('es_' + id), a, b, share(a, sa), share(b, sb)]), total: [t('total'), sa, sb, 1, 1] },
      { title: t('ea_dep'), head: [t('xl_dept'), `${t('em_app')} 2025`, `${t('em_app')} 2026`, `${t('em_ref')} 2025`, `${t('em_ref')} 2026`, `${t('em_gg')} 2025`, `${t('em_gg')} 2026`],
        fmt: ['t', 'i', 'i', 'i', 'i', 'i', 'i'], rows: depR, total: colTot(depR) },
      { title: t('xl_year_cmp'), head: [t('xl_ind'), '2025', '2026'], fmt: ['t', 'i', 'i'],
        rows: [[cap(t('ey_ref')), S(3), S(4)], [cap(t('ey_gg')), S(5), S(6)], [cap(t('ey_train')), ...EA.train], [cap(t('ey_exec')), ...EA.exec]] },
      { title: t('ov_title'), head: [t('xl_ind'), t('xl_sum_t')], fmt: ['t', 'i'],
        rows: [[t('xl_over'), EA.over.sum], [t('ov_back'), EA.over.back], [t('ov_left'), EA.over.sum - EA.over.back]] },
      { title: t('fl_title'), head: [t('xl_ind'), t('xl_val')], fmt: ['t', 'i'], rows: [[cap(t('fl_25')), EA.files[0]], [cap(t('fl_26')), EA.files[1]]] }
    ], [46, 18, 18, 18, 18, 18, 18]));

    // 13. Качество
    const rsR = id => D.reasons[id].map(([k, v]) => [lbl(REASONS, k), v]);
    out.push(sheet(t('nav_quality'), t('q_title'), [
      { title: t('q_front_tab'), head: [t('xl_reason'), t('xl_cases')], fmt: ['t', 'i'], rows: rsR('front'), total: colTot(rsR('front')) },
      { title: t('q_back_tab'), head: [t('xl_reason'), t('xl_cases')], fmt: ['t', 'i'], rows: rsR('back'), total: colTot(rsR('back')) },
      { title: t('more_title'), head: [t('xl_ind'), t('xl_val')], fmt: ['t', 'i'], rows: [
        [`${cap(t('m_recalc'))}, ${t('mln')}`, { v: D.recalcMillions, s: 4 }],
        [cap(t('m_opv')), D.opvReturn.opv + D.opvReturn.so], [t('m_opv_split', { a: n(D.opvReturn.opv), b: n(D.opvReturn.so) }), ''],
        [cap(t('m_letters')), D.letters.in + D.letters.out], [t('m_letters_split', { a: n(D.letters.in), b: n(D.letters.out) }), ''],
        [cap(t('m_eotinish')), D.eotinish]] }
    ], [70, 16]));

    // 14. Получатели и ОСМС
    const rc = D.recipients, ov = Object.fromEntries(D.osms);
    const osR = OSMS_GROUPS.flatMap(([g, , ids]) => ids.filter(id => id in ov).map(id => [t('og_' + g), t('o_' + id), ov[id]]));
    out.push(sheet(t('nav_osms'), t('osms_title'), [
      { title: t('rc_title'), head: [t('xl_cat'), t('xl_ppl'), t('col_share')], fmt: ['t', 'i', 'p'],
        rows: [['r_total', rc.total], ['r_pensioners', rc.pensioners], ['r_social', rc.social], ['r_gsp', rc.gsp]].map(([k, v]) => [cap(t(k)), v, share(v, rc.total)]) },
      { title: t('osms_sub'), note: t('osms_explain', { p: D.osmsPeriod }), head: [t('xl_group'), t('xl_cat'), t('xl_ppl')], fmt: ['t', 't', 'i'], rows: osR, total: [t('total'), '', sum(osR.map(r => r[2]))] }
    ], [40, 52, 16]));

    // 15. Штат
    const SF = FIN.staff, GK = ['org_g0', 'org_g1', 'org_g2', 'org_g2'];
    const stR = SF.deps.slice().sort((a, b) => a[2] - b[2] || b[1] - a[1]).map(([k, v, g]) => [t('dp_' + k), t(GK[g]), v]);
    out.push(sheet(t('nav_staff'), plain('staff_title'), [
      { title: cap(t('org_units')), head: [t('xl_unit'), t('xl_sub'), t('xl_units')], fmt: ['t', 't', 'i'],
        rows: [[t('org_dir'), t('org_lead', { n: SF.lead }), SF.lead], ...stR], total: [t('total'), '', SF.total] }
    ], [52, 46, 16]));
    return out;
  }

  /* ---------- Кнопка «Скачать»: меню, PDF-презентация, Excel ---------- */
  let sbxPromise;
  const loadSBX = () => sbxPromise || (sbxPromise = loadScript('export.js?v=5').catch(e => { sbxPromise = null; throw e; }));
  const fileBase = () => `${plainT('dl_file')} · ${D.period[st.lang]}`.replace(/[\\/:*?"<>|]/g, ' ');
  const plainT = k => t(k).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  function saveBlob(blob, name) {
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.parentNode.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 120000);
  }
  let toastT = 0;
  function toast(msg) {
    const el = $('#toast'); el.textContent = msg; el.classList.add('is-on');
    clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('is-on'), 3200);
  }
  function bindDownload() {
    const box = $('#dl'), btn = $('#dlBtn'), menu = $('#dlMenu');
    let open = false;
    const set = v => {
      open = v; btn.setAttribute('aria-expanded', String(v)); box.classList.toggle('is-open', v);
      if (v) { menu.style.top = innerWidth <= 760 ? Math.round(btn.getBoundingClientRect().bottom + 10) + 'px' : ''; menu.hidden = false; loadSBX().catch(() => {}); requestAnimationFrame(() => menu.classList.add('is-in')); }
      else { menu.classList.remove('is-in'); setTimeout(() => { if (!open) menu.hidden = true; }, 200); }
    };
    btn.addEventListener('click', () => { set(!open); if (open) setTimeout(() => $('.dl__item', menu).focus({ preventScroll: true }), 30); });
    document.addEventListener('click', e => { if (open && !e.target.closest('#dl')) set(false); });
    box.addEventListener('keydown', e => {
      const items = $$('.dl__item', menu), i = items.indexOf(document.activeElement);
      if (e.key === 'Escape' && open) { set(false); btn.focus(); }
      else if (open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); items[(i + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length].focus(); }
    });
    $('#dlXlsx').addEventListener('click', async () => {
      set(false);
      try {
        await loadSBX();
        saveBlob(window.SBX.xlsx(buildSheets()), fileBase() + '.xlsx');
        toast(t('dl_xl_done'));
      } catch (e) { toast(t('dl_xl_err')); }
    });
    $('#dlPdf').addEventListener('click', () => { set(false); makeDeck(); });
  }

  let deckBlob = null;
  async function makeDeck() {
    const ov = $('#dlOv'), bar = $('#dlOvBar'), sub = $('#dlOvS'), ttl = $('#dlOvT');
    const ctl = { aborted: false };
    let fr = null;
    const state = s => { ov.dataset.state = s; };
    const prog = p => { bar.style.transform = `scaleX(${Math.max(.02, Math.min(1, p))})`; };
    const close = () => {
      ov.classList.remove('is-on'); document.documentElement.classList.remove('dl-on');
      setTimeout(() => { if (!ov.classList.contains('is-on')) ov.hidden = true; }, 350);
      $('#dlBtn').focus({ preventScroll: true });
    };
    const cleanup = () => { if (fr && fr.parentNode) fr.parentNode.removeChild(fr); fr = null; };
    $('#dlOvX').onclick = () => { if (ov.dataset.state === 'work') { ctl.aborted = true; cleanup(); } close(); };
    $('#dlOvAgain').onclick = () => { if (deckBlob) saveBlob(deckBlob, fileBase() + '.pdf'); };
    ttl.textContent = t('dl_work'); sub.textContent = t('dl_step_load'); state('work'); prog(0);
    $('#dlOvX').textContent = t('dl_cancel');
    ov.hidden = false; document.documentElement.classList.add('dl-on');
    requestAnimationFrame(() => ov.classList.add('is-on'));
    setTimeout(() => $('#dlOvX').focus({ preventScroll: true }), 60);
    try {
      await loadSBX();
      fr = document.createElement('iframe');
      fr.className = 'dl-frame'; fr.setAttribute('aria-hidden', 'true'); fr.tabIndex = -1; fr.title = 'export';
      fr.src = location.pathname + '?export=1';
      const loaded = new Promise((ok, fail) => { fr.onload = ok; fr.onerror = fail; setTimeout(() => fail(new Error('timeout')), 45000); });
      document.body.appendChild(fr);
      await loaded; if (ctl.aborted) return;
      const W = fr.contentWindow;
      await W.SB_READY; if (ctl.aborted) return;
      prog(.08);
      await new Promise((ok, fail) => { const sc = W.document.createElement('script'); sc.src = 'vendor/html2canvas.min.js?v=2'; sc.onload = ok; sc.onerror = fail; W.document.head.appendChild(sc); });
      if (ctl.aborted) return;
      const logo = $('.brand__mark img');
      const title = t('hero_title').split(/<br\s*\/?>/i).map(x => x.replace(/<[^>]+>/g, '').trim());
      // в казахском браузеры часто не знают названий месяцев («2026 M12 15»), поэтому пишем сами
      const now = new Date(), KKM = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'];
      const today = st.lang === 'kk' ? `${now.getFullYear()} жылғы ${now.getDate()} ${KKM[now.getMonth()]}`
        : new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).format(now);
      const secName = sec => sec.id === 'overview' ? t('nav_overview') : ((sec.querySelector('.sec__head h2') || {}).innerText || '').replace(/\s+/g, ' ').trim();
      const navLabel = sec => { const a = $(`.nav a[href="#${sec.id}"]`); return a ? a.textContent.trim() : secName(sec); };
      const blob = await window.SBX.deck({
        win: W, ctl, logo: logo && logo.complete ? logo : null,
        brand: t('brand'), title, kicker: `${t('hero_kicker')} · ${D.period[st.lang]}`, lead: t('hero_lead'),
        made: t('dk_made', { d: today }), demo: window.DEMO ? t('demo_note') : '',
        foot: `${plainT('hero_title')} · ${D.period[st.lang]}`, tocLabel: t('dk_toc'), srcLabel: t('dk_src'),
        sources: [...W.document.querySelectorAll('.foot p')].map(p => p.textContent.trim()).filter(Boolean),
        docTitle: `${plainT('hero_title')} · ${D.period[st.lang]}`,
        secName, secLabel: navLabel,
        onProgress: (i, nAll, name) => { prog(.08 + .88 * i / nAll); sub.textContent = name ? t('dl_step_sec', { i: i + 1, n: nAll, s: name }) : t('dl_step_pdf'); }
      });
      if (ctl.aborted) return;
      deckBlob = blob; prog(1);
      saveBlob(blob, fileBase() + '.pdf');
      ttl.textContent = t('dl_done'); sub.textContent = t('dl_done_s', { s: (blob.size / 1048576).toFixed(1).replace('.', ',') });
      $('#dlOvX').textContent = t('dl_close'); state('done');
    } catch (e) {
      if (ctl.aborted) return;
      ttl.textContent = t('dl_err'); sub.textContent = t('dl_err_s'); $('#dlOvX').textContent = t('dl_close'); state('err');
    } finally { cleanup(); }
  }

  /* ---------- Язык ---------- */
  function renderAll() {
    applyI18n();
    renderKpis(); renderPeople(); renderMonths(); renderPayKpis(false); renderAccList(); renderAccDetail(false); renderHol(false); renderSaving(); renderFees(); renderIncome(); renderRisks(false); tlRender();
    renderFlowTabs(); renderFlows(false); renderGrowthText();
    renderChannels(); renderMetricTabs(); renderTable(); renderPicker(); renderDossier(false); renderMix(false); renderFin(); renderStaff();
    renderQuality(); renderOsms(); renderNz(false); renderEast(); renderRegion(); renderSteps(); mapPeriod();
  }
  function bindLang() {
    $('.lang').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || b.dataset.lang === st.lang) return;
      st.lang = b.dataset.lang; localStorage.setItem('sb_lang', st.lang);
      renderAll(); navPaint(true);
      if (charts.growth) charts.growth.setOption(growthOption());
      if (charts.pay) charts.pay.setOption(payOption());
      if (charts.acc) charts.acc.setOption(accOption());
      if (charts.map) updateMap();
      ['ds', 'wf', 'incm'].forEach(k => charts[k] && charts[k].setOption({ ds: dsOption, wf: wfOption, incm: incmOption }[k](), { replaceMerge: ['series'] }));
    });
  }

  /* ---------- Пометка «условные данные» в начале каждого раздела ---------- */
  if (window.DEMO) {
    $$('.hero__lead, .sec__head h2').forEach(el => {
      const p = document.createElement('span'); p.className = 'demo-note'; p.dataset.i18n = 'demo_note';
      if (el.matches('h2')) { const w = document.createElement('div'); el.replaceWith(w); w.append(p, el); } else el.after(p);
    });
  }

  /* ---------- Старт ---------- */
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  scrollTo(0, 0);
  buildDossier();
  renderAll();
  bindNav(); bindLang(); bindTable(); bindTimelapse(); bindNz(); bindPicker(); bindRegion(); bindRisks(); bindAtlas();
  if (!EXPORT) bindDownload();
  // если стоит экран входа — анимации появления запускаем только после ввода кода
  (window.SB_GATE || Promise.resolve()).then(observe);
  // библиотеку графиков грузим после показа страницы, чтобы первый экран открывался мгновенно
  addEventListener('load', () => (window.requestIdleCallback || setTimeout)(() => loadLib().then(loadTypes).catch(() => {})));
})();
