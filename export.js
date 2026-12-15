/* Выгрузка: таблицы в Excel (.xlsx) и PDF-презентация из разделов сайта.
   Грузится только по кнопке «Скачать». Excel и PDF собираются здесь же, без сторонних библиотек;
   снимки разделов для слайдов делает html2canvas (vendor/, MIT). */
(() => {
  'use strict';
  const enc = new TextEncoder();

  /* ---------- ZIP (без сжатия — Excel читает такие файлы) ---------- */
  const CRC = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(files, type) {
    const parts = [], central = []; let off = 0;
    const d = new Date();
    const tm = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const dt = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    for (const f of files) {
      const name = enc.encode(f[0]), data = typeof f[1] === 'string' ? enc.encode(f[1]) : f[1], crc = crc32(data);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, tm, true); h.setUint16(12, dt, true); h.setUint32(14, crc, true);
      h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      parts.push(new Uint8Array(h.buffer), name, data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
      c.setUint16(12, tm, true); c.setUint16(14, dt, true); c.setUint32(16, crc, true);
      c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true);
      c.setUint32(38, 0, true); c.setUint32(42, off, true);
      central.push(new Uint8Array(c.buffer), name);
      off += 30 + name.length + data.length;
    }
    const size = central.reduce((a, x) => a + x.length, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, size, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...central, new Uint8Array(e.buffer)], { type });
  }

  /* ---------- Excel ---------- */
  const X = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  const col = i => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = (i - 1 - m) / 26; } return s; };
  const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', RNS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  /* Стили ячеек (номер = s):
     0 обычный · 1 название листа · 2 шапка таблицы · 3 целое · 4 дробное 0,0 · 5 процент · 6 название таблицы · 7 пометка
     8 итог: текст · 9 итог: целое · 10 итог: процент · 11 дробное 0,00 · 12 текст в таблице · 13 итог: дробное · 14 шапка, число справа */
  const XF = [
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>',
    '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>',
    '<xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>',
    '<xf numFmtId="3" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>',
    '<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>',
    '<xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>',
    '<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>',
    '<xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1"/>',
    '<xf numFmtId="0" fontId="5" fillId="3" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>',
    '<xf numFmtId="3" fontId="5" fillId="3" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>',
    '<xf numFmtId="165" fontId="5" fillId="3" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>',
    '<xf numFmtId="166" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>',
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>',
    '<xf numFmtId="164" fontId="5" fillId="3" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>',
    '<xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1"/></xf>'
  ];
  const STYLES = HEAD + `<styleSheet xmlns="${NS}">` +
    '<numFmts count="3"><numFmt numFmtId="164" formatCode="#,##0.0"/><numFmt numFmtId="165" formatCode="0.0%"/><numFmt numFmtId="166" formatCode="#,##0.00"/></numFmts>' +
    '<fonts count="6">' +
      '<font><sz val="11"/><color rgb="FF1C2B25"/><name val="Calibri"/><family val="2"/></font>' +
      '<font><b/><sz val="16"/><color rgb="FF0B3B2A"/><name val="Calibri"/><family val="2"/></font>' +
      '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>' +
      '<font><b/><sz val="12"/><color rgb="FF12503B"/><name val="Calibri"/><family val="2"/></font>' +
      '<font><i/><sz val="10"/><color rgb="FF6B7F76"/><name val="Calibri"/><family val="2"/></font>' +
      '<font><b/><sz val="11"/><color rgb="FF0B3B2A"/><name val="Calibri"/><family val="2"/></font>' +
    '</fonts>' +
    '<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
      '<fill><patternFill patternType="solid"><fgColor rgb="FF12503B"/><bgColor indexed="64"/></patternFill></fill>' +
      '<fill><patternFill patternType="solid"><fgColor rgb="FFE3F3EA"/><bgColor indexed="64"/></patternFill></fill></fills>' +
    '<borders count="3"><border><left/><right/><top/><bottom/><diagonal/></border>' +
      '<border><left/><right/><top/><bottom style="thin"><color rgb="FFD7E5DE"/></bottom><diagonal/></border>' +
      '<border><left/><right/><top style="thin"><color rgb="FF12503B"/></top><bottom/><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    `<cellXfs count="${XF.length}">${XF.join('')}</cellXfs>` +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

  function sheetXml(sh) {
    const body = sh.rows.map((r, ri) => {
      if (!r || !r.length) return '';
      const cells = r.map((c, ci) => {
        if (c == null || c === '') return '';
        const o = typeof c === 'object' ? c : { v: c }, ref = col(ci) + (ri + 1);
        if (o.v == null || o.v === '') return o.s ? `<c r="${ref}" s="${o.s}"/>` : '';
        const s = o.s != null ? o.s : typeof o.v === 'number' ? 3 : 0;
        if (typeof o.v === 'number') return isFinite(o.v) ? `<c r="${ref}" s="${s}"><v>${+o.v.toPrecision(15)}</v></c>` : `<c r="${ref}" s="${s}"/>`;
        return `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${X(o.v)}</t></is></c>`;
      }).join('');
      return `<row r="${ri + 1}"${r.ht ? ` ht="${r.ht}" customHeight="1"` : ''}>${cells}</row>`;
    }).join('');
    const cols = (sh.widths || []).map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');
    return HEAD + `<worksheet xmlns="${NS}" xmlns:r="${RNS}"><sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews>` +
      `<sheetFormatPr defaultRowHeight="15"/>${cols ? `<cols>${cols}</cols>` : ''}<sheetData>${body}</sheetData>` +
      '<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup orientation="landscape" fitToHeight="0"/></worksheet>';
  }
  function xlsx(sheets) {
    const used = new Set();
    const names = sheets.map(s => {
      let base = String(s.name).replace(/[:\\/?*[\]]/g, ' ').trim().slice(0, 31) || 'Лист', nm = base, k = 2;
      while (used.has(nm.toLowerCase())) nm = base.slice(0, 28) + ' ' + k++;
      used.add(nm.toLowerCase()); return nm;
    });
    const files = [
      ['[Content_Types].xml', HEAD + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
        sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') + '</Types>'],
      ['_rels/.rels', HEAD + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', HEAD + `<workbook xmlns="${NS}" xmlns:r="${RNS}"><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="28000" windowHeight="16000"/></bookViews><sheets>` +
        names.map((n, i) => `<sheet name="${X(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') + '</sheets></workbook>'],
      ['xl/_rels/workbook.xml.rels', HEAD + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') +
        `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', STYLES],
      ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s)])
    ];
    return zip(files, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  }

  /* ---------- PDF: каждая страница — картинка слайда (JPEG) ---------- */
  const pdfText = s => '<FEFF' + Array.from(String(s), ch => { let h = ''; for (let i = 0; i < ch.length; i++) h += ch.charCodeAt(i).toString(16).padStart(4, '0'); return h; }).join('').toUpperCase() + '>';
  function pdf(pages, title) {
    const chunks = [], offs = []; let len = 0;
    const put = x => { const b = typeof x === 'string' ? enc.encode(x) : x; chunks.push(b); len += b.length; };
    const obj = (id, fn) => { offs[id] = len; put(`${id} 0 obj\n`); fn(); put('\nendobj\n'); };
    const PW = 960, PH = 540, N = pages.length, last = 3 + 3 * N;
    put('%PDF-1.4\n'); put(new Uint8Array([37, 226, 227, 207, 211, 10]));
    obj(1, () => put('<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /DisplayDocTitle true >> >>'));
    obj(2, () => put(`<< /Type /Pages /Count ${N} /Kids [${pages.map((_, i) => `${4 + 3 * i} 0 R`).join(' ')}] >>`));
    const d = new Date(), p2 = v => String(v).padStart(2, '0');
    obj(3, () => put(`<< /Title ${pdfText(title)} /Creator ${pdfText(title)} /CreationDate (D:${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}${p2(d.getHours())}${p2(d.getMinutes())}) >>`));
    pages.forEach((p, i) => {
      const pid = 4 + 3 * i, cs = `q ${PW} 0 0 ${PH} 0 0 cm /Im0 Do Q`;
      obj(pid, () => put(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 ${pid + 2} 0 R >> >> /Contents ${pid + 1} 0 R >>`));
      obj(pid + 1, () => put(`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`));
      obj(pid + 2, () => { put(`<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>\nstream\n`); put(p.bytes); put('\nendstream'); });
    });
    const xref = len;
    put(`xref\n0 ${last + 1}\n0000000000 65535 f \n`);
    for (let i = 1; i <= last; i++) put(String(offs[i]).padStart(10, '0') + ' 00000 n \n');
    put(`trailer\n<< /Size ${last + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(chunks, { type: 'application/pdf' });
  }

  /* ---------- Слайды ---------- */
  const SW = 1920, SH = 1080, PX = 96, TOP = 128, BOT = 92;
  const AW = SW - 2 * PX, AH = SH - TOP - BOT;
  const INK = '#e9f5ef', SOFT = '#9fbcaf', FAINT = '#6f8f81', ACC = '#35c48f', ACC2 = '#7be0b4';
  const FD = "Unbounded, 'Unbounded KZ', 'Golos Text', sans-serif", FT = "'Golos Text', system-ui, sans-serif";
  const tick = () => new Promise(r => setTimeout(r, 0));
  const jpeg = cv => new Promise((ok, fail) => cv.toBlob(b => b ? b.arrayBuffer().then(a => ok(new Uint8Array(a)), fail) : fail(new Error('jpeg')), 'image/jpeg', 0.9));

  function spaced(ctx, s, x, y, ls) {   // текст с разрядкой (не во всех браузерах есть ctx.letterSpacing)
    if ('letterSpacing' in ctx) { ctx.letterSpacing = ls + 'px'; ctx.fillText(s, x, y); ctx.letterSpacing = '0px'; return; }
    let cx = x; for (const ch of s) { ctx.fillText(ch, cx, y); cx += ctx.measureText(ch).width + ls; }
  }
  function textW(ctx, s, ls) { return ctx.measureText(s).width + (ls ? ls * [...s].length : 0); }
  function wrapLines(ctx, text, maxW) {
    const out = []; let line = '';
    for (const w of String(text).split(/\s+/)) { const tr = line ? line + ' ' + w : w; if (ctx.measureText(tr).width > maxW && line) { out.push(line); line = w; } else line = tr; }
    if (line) out.push(line); return out;
  }
  function background(ctx, bg) {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, SW, SH);
    let g = ctx.createRadialGradient(SW * .12, -SH * .1, 0, SW * .12, -SH * .1, SW * .7);
    g.addColorStop(0, 'rgba(53,196,143,.13)'); g.addColorStop(1, 'rgba(53,196,143,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, SW, SH);
    g = ctx.createRadialGradient(SW * 1.02, SH * 1.1, 0, SW * 1.02, SH * 1.1, SW * .55);
    g.addColorStop(0, 'rgba(85,198,220,.06)'); g.addColorStop(1, 'rgba(85,198,220,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, SW, SH);
  }
  function brand(ctx, o, x, y, size) {
    ctx.save();
    ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4;
    ctx.beginPath(); ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (o.logo) { const s = size * .78; ctx.drawImage(o.logo, x + (size - s) / 2, y + (size - s) / 2, s, s); }
    ctx.fillStyle = SOFT; ctx.font = `500 ${Math.round(size * .42)}px ${FT}`; ctx.textBaseline = 'middle';
    ctx.fillText(o.brand, x + size + 16, y + size / 2);
  }
  function chrome(ctx, o, bg, label, page) {
    background(ctx, bg);
    brand(ctx, o, PX, 40, 46);
    ctx.textBaseline = 'middle'; ctx.font = `600 17px ${FT}`; ctx.fillStyle = ACC2;
    const lab = label.toUpperCase(); spaced(ctx, lab, SW - PX - textW(ctx, lab, 2.4), 63, 2.4);
    ctx.fillStyle = 'rgba(214,255,236,.08)'; ctx.fillRect(PX, 106, AW, 1);
    ctx.font = `400 17px ${FT}`; ctx.fillStyle = FAINT; ctx.textBaseline = 'alphabetic';
    ctx.fillText(o.foot, PX, SH - 40);
    const pg = String(page).padStart(2, '0') + ' / ' + String(o.total).padStart(2, '0');
    ctx.font = `500 17px ${FT}`; ctx.fillText(pg, SW - PX - ctx.measureText(pg).width, SH - 40);
  }
  function cover(ctx, o) {
    background(ctx, '#08130f');
    if (o.map) {   // карта Казахстана справа, растворяется к тексту
      const r = o.map.width / o.map.height, h = SH * .84, w = Math.round(h * r), x = SW - w * .9, y = (SH - h) / 2 + 40;
      // карта сама становится прозрачной к тексту (маска), без цветной заливки поверх — иначе виден шов
      const off = document.createElement('canvas'); off.width = w; off.height = Math.round(h);
      const oc = off.getContext('2d'); oc.drawImage(o.map, 0, 0, w, h);
      oc.globalCompositeOperation = 'destination-in';
      const g = oc.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.42, 'rgba(0,0,0,.35)'); g.addColorStop(.75, 'rgba(0,0,0,1)');
      oc.fillStyle = g; oc.fillRect(0, 0, w, h);
      ctx.save(); ctx.globalAlpha = .42; ctx.drawImage(off, x, y); ctx.restore();
    }
    brand(ctx, o, PX, 72, 64);
    ctx.textBaseline = 'alphabetic';
    ctx.font = `500 26px ${FT}`; ctx.fillStyle = ACC2; spaced(ctx, o.kicker.toUpperCase(), PX, 382, 2.6);
    ctx.font = `500 132px ${FD}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '-3px';
    ctx.fillStyle = INK; ctx.fillText(o.title[0], PX - 6, 552);
    ctx.fillStyle = ACC; ctx.fillText(o.title[1], PX - 6, 702);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.font = `400 28px ${FT}`; ctx.fillStyle = SOFT;
    wrapLines(ctx, o.lead, 1040).slice(0, 3).forEach((l, i) => ctx.fillText(l, PX, 790 + i * 42));
    ctx.font = `500 20px ${FT}`; ctx.fillStyle = FAINT; ctx.fillText(o.made, PX, SH - 72);
    if (o.demo) {   // пометка «условные данные» рядом с датой
      const mx = PX + ctx.measureText(o.made).width + 28, y = SH - 72 - 29;
      ctx.font = `600 18px ${FT}`; const w = ctx.measureText(o.demo).width + 44;
      ctx.strokeStyle = 'rgba(242,187,79,.55)'; ctx.lineWidth = 1.5; ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(mx, y, w, 42, 21); else ctx.rect(mx, y, w, 42);
      ctx.stroke();
      ctx.fillStyle = '#f2bb4f'; ctx.textBaseline = 'middle'; ctx.fillText(o.demo, mx + 22, y + 22); ctx.textBaseline = 'alphabetic';
    }
  }
  function contents(ctx, o, items) {
    chrome(ctx, o, '#08130f', o.tocLabel, 2);
    ctx.textBaseline = 'alphabetic'; ctx.font = `500 78px ${FD}`; ctx.fillStyle = INK;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '-2px';
    ctx.fillText(o.tocLabel, PX, 250);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    const colsN = 2, per = Math.ceil(items.length / colsN), cw = (AW - 80) / colsN, rh = Math.min(92, (SH - 330 - BOT) / per);
    items.forEach((it, i) => {
      const c = Math.floor(i / per), r = i % per, x = PX + c * (cw + 80), y = 330 + r * rh;
      ctx.fillStyle = 'rgba(214,255,236,.08)'; ctx.fillRect(x, y + rh - 1, cw, 1);
      ctx.font = `500 22px ${FD}`; ctx.fillStyle = ACC; ctx.fillText(String(i + 1).padStart(2, '0'), x, y + rh / 2 + 10);
      // длинное название: сначала уменьшаем шрифт (до 22 px), и только потом сокращаем
      let nm = it.name, fs = 30; const maxW = cw - 200;
      do { ctx.font = `500 ${fs}px ${FT}`; } while (ctx.measureText(nm).width > maxW && --fs > 22);
      ctx.fillStyle = INK;
      while (ctx.measureText(nm).width > maxW && nm.length > 4) nm = nm.slice(0, -2).trimEnd() + '…';
      ctx.fillText(nm, x + 70, y + rh / 2 + 10);
      ctx.font = `500 22px ${FT}`; ctx.fillStyle = FAINT; const pg = String(it.page).padStart(2, '0');
      ctx.fillText(pg, x + cw - ctx.measureText(pg).width, y + rh / 2 + 10);
    });
  }
  function closing(ctx, o, page) {
    chrome(ctx, o, '#08130f', o.srcLabel, page);
    ctx.textBaseline = 'alphabetic'; ctx.font = `500 64px ${FD}`; ctx.fillStyle = INK;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '-1.5px';
    ctx.fillText(o.srcLabel, PX, 270);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    let y = 360;
    o.sources.forEach((s, i) => {
      ctx.font = `${i ? 400 : 500} ${i ? 24 : 28}px ${FT}`; ctx.fillStyle = i ? SOFT : INK;
      for (const l of wrapLines(ctx, s, 1280)) { ctx.fillText(l, PX, y); y += i ? 38 : 44; }
      y += 26;
    });
  }

  /* Где можно резать раздел на слайды: только между блоками, не через них */
  function planSection(W, sec) {
    const sr = sec.getBoundingClientRect(), k = Math.min(AW / sr.width, 1.4), maxH = AH / k;
    const vis = el => { const cs = W.getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && cs.position !== 'absolute' && cs.position !== 'fixed'; };
    const atoms = [];
    const NOSPLIT = 'canvas, svg, img, table tr, .chart, .map, .lf, .kpi, .fact';
    const walk = (el, depth) => {
      for (const ch of el.children) {
        if (!vis(ch)) continue;
        const r = ch.getBoundingClientRect(); if (r.height < 2 || r.width < 2) continue;
        const kids = [...ch.children].filter(x => vis(x) && x.getBoundingClientRect().height >= 2);
        if (r.height > maxH * .92 && depth < 9 && kids.length && !ch.matches(NOSPLIT)) walk(ch, depth + 1);
        else atoms.push({ top: r.top - sr.top, bottom: r.bottom - sr.top });
      }
    };
    walk(sec.querySelector(':scope > .wrap') || sec, 0);
    if (!atoms.length) return { k, chunks: [] };
    atoms.sort((a, b) => a.top - b.top);
    const end = Math.max(...atoms.map(a => a.bottom));
    const ok = y => !atoms.some(a => a.top < y - 1 && a.bottom > y + 1);
    const cuts0 = [...new Set(atoms.map(a => Math.round(a.top)))].filter(ok).sort((a, b) => a - b);
    // не резать там, где блок вплотную к предыдущему (заголовок и его текст): нужен зазор от 18 px
    const gap = c => c - Math.max(0, ...atoms.filter(a => a.top < c - 1).map(a => a.bottom));
    const good = cuts0.filter(c => gap(c) >= 18);
    const cuts = good.length ? good : cuts0;
    const chunks = []; let y0 = atoms[0].top;
    while (y0 < end - 1) {
      let cut;
      if (end <= y0 + maxH) cut = end;          // остаток целиком влезает
      else {
        const fit = cuts.filter(c => c > y0 + 8 && c <= y0 + maxH);
        cut = fit.length ? fit[fit.length - 1] : (cuts.find(c => c > y0 + 8) ?? end);
        // слишком короткий слайд (один заголовок) — лучше взять следующий блок и чуть уменьшить
        if (cut - y0 < maxH * .5) {
          if (end <= y0 + maxH * 1.35) cut = end;
          else { const f2 = cuts.filter(c => c > cut && c <= y0 + maxH * 1.35); if (f2.length) cut = f2[f2.length - 1]; }
        }
        // «хвост» меньше трети слайда — в этот же слайд
        const rest = end - cut;
        if (rest > 0 && rest < maxH * .3 && end - y0 <= maxH * 1.3) cut = end;
      }
      const bottom = Math.max(...atoms.filter(a => a.top >= y0 - 1 && a.top < cut - 1).map(a => a.bottom), y0 + 1);
      chunks.push([y0, Math.min(bottom, cut === end ? end : bottom)]);
      const next = atoms.find(a => a.top >= cut - 1);
      if (!next) break;
      y0 = next.top;
    }
    return { k, chunks, width: sr.width };
  }

  async function deck(o) {
    const W = o.win, doc = W.document, h2c = W.html2canvas;
    const secs = [...doc.querySelectorAll('main > section')];
    const cv = document.createElement('canvas'); cv.width = SW; cv.height = SH;
    const ctx = cv.getContext('2d'); ctx.imageSmoothingQuality = 'high';
    await Promise.all([`500 132px Unbounded`, `500 30px Unbounded`, `400 24px 'Golos Text'`, `500 24px 'Golos Text'`, `600 18px 'Golos Text'`]
      .map(f => document.fonts ? document.fonts.load(f, 'АәҚқ').catch(() => null) : null));
    const plans = secs.map(sec => ({ sec, ...planSection(W, sec) }));
    let total = 2 + plans.reduce((a, p) => a + p.chunks.length, 0) + 1;
    o.total = total;
    const pages = [], step = () => { if (o.ctl.aborted) throw new Error('abort'); };
    const push = async () => { pages.push({ bytes: await jpeg(cv), w: SW, h: SH }); };

    // обложка и содержание
    const mapCv = doc.querySelector('#mapChart canvas');
    cover(ctx, { ...o, map: mapCv }); await push(); step();
    const toc = []; let page = 3;
    for (const p of plans) { toc.push({ name: o.secName(p.sec), page }); page += p.chunks.length; }
    contents(ctx, o, toc); await push(); step();

    // разделы
    let n = 3;
    for (let i = 0; i < plans.length; i++) {
      const p = plans[i];
      o.onProgress(i, plans.length, o.secName(p.sec));
      await tick(); step();
      if (!p.chunks.length) continue;
      const sr = p.sec.getBoundingClientRect(), s = Math.min(1.6, Math.sqrt(15e6 / (sr.width * sr.height)));
      const snap = await h2c(p.sec, { backgroundColor: null, scale: s, logging: false, useCORS: true, windowWidth: W.innerWidth, windowHeight: W.innerHeight, scrollX: 0, scrollY: 0 });
      step();
      const bg = p.sec.classList.contains('sec--alt') ? '#0c1b15' : '#08130f', label = o.secLabel(p.sec);
      for (const [y0, y1] of p.chunks) {
        chrome(ctx, o, bg, label, n);
        // берём блок с запасом 20 px сверху и снизу, чтобы не обрезать тени
        const top = Math.max(0, y0 - 20), bot = Math.min(sr.height, y1 + 20), h = bot - top, ch = y1 - y0;
        const k = Math.min(p.k, AH / ch), dw = p.width * k, dx = (SW - dw) / 2;
        const dy = TOP + (AH - ch * k) / 2 - (y0 - top) * k, cy = dy + (y0 - top) * k;
        // показываем только сам кусок (±6 px), чтобы не торчали края соседних блоков
        ctx.save(); ctx.beginPath(); ctx.rect(0, Math.max(112, cy - 6 * k), SW, Math.min(SH - 64, cy + (ch + 6) * k) - Math.max(112, cy - 6 * k)); ctx.clip();
        ctx.drawImage(snap, 0, top * s, p.width * s, h * s, dx, dy, dw, h * k);
        ctx.restore();
        await push(); n++; step();
      }
      snap.width = snap.height = 0;   // освободить память (важно для телефонов)
    }
    o.onProgress(plans.length, plans.length, '');
    closing(ctx, o, n); await push(); step();
    return pdf(pages, o.docTitle);
  }

  window.SBX = { xlsx, pdf, deck };
})();
