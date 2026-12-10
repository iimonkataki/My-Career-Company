/* My Career Company - Career Readiness Score(TM) - PDF report builder (v1.0)
 * Draws the student report as a vector PDF with pdf-lib and embedded Montserrat. Runs in the browser and in Node.
 * Input: the report JSON produced by the private scoring service (it contains no answer keys).
 * Usage: const bytes = await buildReportPdf(report, PDFLib, CRS_ASSETS);
 */
export async function buildReportPdf(report, PDFLib, ASSETS, opts = {}) {
  const { PDFDocument, rgb, PDFHexString, LineCapStyle, pushGraphicsState, popGraphicsState, beginText, endText,
    setFontAndSize, moveText, showText, setFillingRgbColor, setCharacterSpacing } = PDFLib;
  const W = 595.28, H = 841.89, MM = 2.8346, L = 15 * MM, R = W - 15 * MM, CW = R - L;
  const hex = (h) => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
  const C = { green: hex('#073D32'), deep: hex('#05261F'), gold: hex('#D4AF7C'), goldd: hex('#A37F4B'), ivory: hex('#F8F6EF'), muted: hex('#6B7A72'),
    track: hex('#E2E5DC'), char: hex('#1F2A26'), body: hex('#2E3A36'), white: hex('#FFFFFF'), line: hex('#E8E3D6'), line2: hex('#DDD6C6'),
    tint: hex('#DCE9E3'), warm: hex('#FCF6EC'), warm2: hex('#FCF3E3'), watch: hex('#6F9A8B'), stakeGrey: hex('#C9D3CC'), selfBar: hex('#9DB5AA'),
    chipMod: hex('#F1DEC3'), bandNW: hex('#E9E2D2'), bandM: hex('#E8D3AE'), bandS: hex('#B9CFC5'), bandP: hex('#8FB3A4'), soft: hex('#EFF3EE'),
    lightTxt: hex('#D2DDD7'), red: hex('#B4533A'), cardLine: hex('#E4DFD2') };
  const M = ASSETS.metrics;
  const doc = await PDFDocument.create();
  const st = report.student || {};
  doc.setTitle('Career Readiness Score Report - ' + (st.name || ''));
  doc.setAuthor('My Career Company'); doc.setSubject('Career Readiness Score(TM) report ' + report.reportId);
  doc.setCreator('My Career Company - Career Readiness Score'); doc.setProducer('My Career Company CRS PDF 1.0');
  if (opts.creationDate) { doc.setCreationDate(opts.creationDate); doc.setModificationDate(opts.creationDate); }

  // ---------------------------------------------------------------- fonts (simple TrueType, WinAnsi + 5 extra glyphs)
  const b64 = (s) => (typeof Buffer !== 'undefined' ? new Uint8Array(Buffer.from(s, 'base64')) : Uint8Array.from(atob(s), (c) => c.charCodeAt(0)));
  const uni2code = {}; Object.keys(M.uni2code).forEach((u) => { uni2code[Number(u)] = M.uni2code[u]; });
  const toUnicodeCMap = (() => {
    const pairs = Object.keys(uni2code).map((u) => [uni2code[u], Number(u)]).sort((a, b) => a[0] - b[0]);
    const h2 = (n) => n.toString(16).toUpperCase().padStart(2, '0'), h4 = (n) => n.toString(16).toUpperCase().padStart(4, '0');
    let body = '';
    for (let i = 0; i < pairs.length; i += 100) {
      const chunk = pairs.slice(i, i + 100);
      body += chunk.length + ' beginbfchar\n' + chunk.map((p) => '<' + h2(p[0]) + '> <' + h4(p[1]) + '>').join('\n') + '\nendbfchar\n';
    }
    return '/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n' +
      '/CMapName /MCC-CRS-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<00> <FF>\nendcodespacerange\n' + body + 'endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend\n';
  })();
  const ctx = doc.context, fontRefs = {};
  const diffs = []; Object.keys(M.extra).map(Number).sort((a, b) => a - b).forEach((c) => { diffs.push(c, M.extra[c]); });
  ['r', 'm', 'sb', 'b', 'xb'].forEach((k, i) => {
    const fm = M.fonts[k], bytes = b64(ASSETS.fonts[k]);
    const fileRef = ctx.register(ctx.flateStream(bytes, { Length1: bytes.length }));
    const fname = 'MCCCR' + 'ABCDE'[i] + '+' + fm.name;
    const descRef = ctx.register(ctx.obj({ Type: 'FontDescriptor', FontName: fname, Flags: 32, FontBBox: fm.bbox, ItalicAngle: 0,
      Ascent: fm.ascent, Descent: fm.descent, CapHeight: fm.capHeight, StemV: 80, FontFile2: fileRef }));
    const enc = ctx.obj({ Type: 'Encoding', BaseEncoding: 'WinAnsiEncoding', Differences: diffs });
    const tuRef = ctx.register(ctx.flateStream(toUnicodeCMap));
    fontRefs[k] = ctx.register(ctx.obj({ Type: 'Font', Subtype: 'TrueType', BaseFont: fname, FirstChar: 32, LastChar: 255,
      Widths: fm.widths, FontDescriptor: descRef, Encoding: enc, ToUnicode: tuRef }));
  });
  const logoFull = await doc.embedPng(b64(ASSETS.logoFull));
  const logoMark = await doc.embedPng(b64(ASSETS.logoMark));

  // ---------------------------------------------------------------- text helpers
  const typo = (s) => String(s === undefined || s === null ? '' : s)
    .replace(/\u00AD/g, '').replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\bRs\.? ?(?=\d)/g, '\u20B9').replace(/ x /g, ' \u00D7 ').replace(/ - /g, ' \u2013 ').replace(/\.\.\./g, '\u2026')
    .replace(/(^|[\s(\[\u2018\u201C])"/g, '$1\u201C').replace(/"/g, '\u201D')
    .replace(/(^|[\s(\[\u201C])'/g, '$1\u2018').replace(/'/g, '\u2019');
  const enc = (s) => { let out = ''; for (const ch of s) { const c = uni2code[ch.codePointAt(0)]; out += (c === undefined ? 63 : c).toString(16).padStart(2, '0'); } return out; };
  const width = (s, k, size, cs = 0) => { let w = 0, n = 0; for (const ch of s) { const c = uni2code[ch.codePointAt(0)]; w += (c === undefined ? M.fonts[k].widths[63 - 32] : (M.fonts[k].widths[c - 32] || 0)); n++; } return w * size / 1000 + cs * Math.max(0, n - 1); };
  const numMinus = (v, d = 0) => { const s = Number(v).toFixed(d); return s.charAt(0) === '-' ? '\u2212' + s.slice(1) : s; };
  const sign = (v) => (v > 0 ? '+' : (v < 0 ? '\u2212' : '')) + Math.abs(v).toFixed(0);
  const one = (v) => (Math.round(Number(v) * 10 + 1e-9) / 10).toFixed(1);

  // ---------------------------------------------------------------- page + drawing primitives (top-left coordinates)
  const pages = [];
  let page = null, inFooter = false;
  const track = (bottom) => { if (!inFooter && page && !page.__cover) page.__maxBottom = Math.max(page.__maxBottom || 0, bottom); };
  function newPage(opts = {}) {
    page = doc.addPage([W, H]);
    page.__keys = {};
    page.__title = opts.title || '';
    page.__cover = !!opts.cover;
    pages.push(page);
    rect(0, 0, W, H, opts.cover ? C.green : C.ivory);
    if (!opts.cover) header(opts.title);
    return page;
  }
  function fontKey(k) {
    if (!page.__keys[k]) page.__keys[k] = page.node.newFontDictionary('F' + k.toUpperCase(), fontRefs[k]);
    return page.__keys[k];
  }
  function text(s, x, top, size, k = 'r', color = C.char, o = {}) {
    s = typo(s); const cs = o.cs || 0;
    let xx = x; const w = width(s, k, size, cs);
    if (o.align === 'center') xx = x - w / 2; else if (o.align === 'right') xx = x - w;
    const base = H - top - size * 0.8; track(top + size);
    page.pushOperators(pushGraphicsState(), beginText(), setFillingRgbColor(color.red, color.green, color.blue), setFontAndSize(fontKey(k), size),
      setCharacterSpacing(cs), moveText(xx, base), showText(PDFHexString.of(enc(s))), endText(), popGraphicsState());
    return w;
  }
  /** Rich paragraph: segments marked **bold**; wraps to width; returns height used. */
  function para(s, x, top, w, size, k = 'r', color = C.body, o = {}) {
    const lh = (o.lh || 1.42) * size, boldK = o.boldK || 'b';
    const tokens = [];
    String(s).split('**').forEach((seg, i) => { typo(seg).split(/(\s+)/).forEach((piece) => { if (piece) tokens.push({ t: piece, k: i % 2 ? boldK : k }); }); });
    const lines = []; let cur = [], cw = 0;
    tokens.forEach((tk) => {
      const isSpace = /^\s+$/.test(tk.t); const tw = isSpace ? width(' ', tk.k, size) : width(tk.t, tk.k, size);
      if (!isSpace && cw + tw > w && cur.length) { lines.push(cur); cur = []; cw = 0; }
      if (isSpace && !cur.length) return;
      cur.push({ t: isSpace ? ' ' : tk.t, k: tk.k, w: tw }); cw += tw;
    });
    if (cur.length) lines.push(cur);
    if (o.measure) return lines.length * lh;
    lines.forEach((ln, li) => {
      while (ln.length && ln[ln.length - 1].t === ' ') ln.pop();
      let xx = x; const lw = ln.reduce((a, p) => a + p.w, 0);
      if (o.align === 'center') xx = x + (w - lw) / 2;
      ln.forEach((p) => { if (p.t !== ' ') textRaw(p.t, xx, top + li * lh, size, p.k, color); xx += p.w; });
    });
    return lines.length * lh;
  }
  function textRaw(s, x, top, size, k, color) {
    const base = H - top - size * 0.8; track(top + size);
    page.pushOperators(pushGraphicsState(), beginText(), setFillingRgbColor(color.red, color.green, color.blue), setFontAndSize(fontKey(k), size),
      setCharacterSpacing(0), moveText(x, base), showText(PDFHexString.of(enc(s))), endText(), popGraphicsState());
  }
  function rrPath(w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    if (!r) return `M0,0 H${w} V${h} H0 Z`;
    return `M${r},0 H${w - r} A${r},${r} 0 0 1 ${w},${r} V${h - r} A${r},${r} 0 0 1 ${w - r},${h} H${r} A${r},${r} 0 0 1 0,${h - r} V${r} A${r},${r} 0 0 1 ${r},0 Z`;
  }
  function rect(x, top, w, h, color, o = {}) {
    if (w <= 0 || h <= 0) return;
    if (!(x === 0 && top === 0 && w === W && h === H)) track(top + h);
    if (o.r) {
      page.drawSvgPath(rrPath(w, h, o.r), { x, y: H - top, color: color || undefined, borderColor: o.stroke, borderWidth: o.sw || (o.stroke ? 0.8 : 0), opacity: o.opacity });
    } else {
      page.drawRectangle({ x, y: H - top - h, width: w, height: h, color: color || undefined, borderColor: o.stroke, borderWidth: o.sw || 0, opacity: o.opacity });
    }
  }
  function hline(x1, x2, top, color = C.line, t = 0.6) { page.drawLine({ start: { x: x1, y: H - top }, end: { x: x2, y: H - top }, thickness: t, color }); }
  function bar(x, top, w, h, frac, color, track = C.track) {
    rect(x, top, w, h, track, { r: h / 2 });
    const fw = Math.max(0, Math.min(1, frac)) * w;
    if (fw > 0.5) rect(x, top, Math.max(fw, h), h, color, { r: h / 2 });
  }
  function chip(label, x, top, kind, size = 6.6) {
    const pal = { cs: [C.green, C.ivory], cd: [C.tint, C.green], cg: [C.gold, C.deep], cm: [C.chipMod, C.deep], rs: [C.gold, C.deep] }[kind] || [C.tint, C.green];
    const w = width(typo(label), 'b', size) + 4.2 * MM / 1.4 * 2;
    rect(x, top, w, size + 5, pal[0], { r: (size + 5) / 2 });
    text(label, x + w / 2, top + 2.6, size, 'b', pal[1], { align: 'center' });
    return w;
  }
  function statusKind(score) { const s = Math.round(score); return s < 60 ? 'cg' : (s >= 75 ? 'cs' : 'cd'); }
  function ring(cx, cy, rOuter, sw, frac, colTrack, colArc, opacityTrack) {
    const rr = rOuter - sw / 2;
    page.drawCircle({ x: cx, y: H - cy, size: rr, borderColor: colTrack, borderWidth: sw, borderOpacity: opacityTrack === undefined ? 1 : opacityTrack });
    const f = Math.max(0.0001, Math.min(0.9999, frac)), a = -Math.PI / 2 + 2 * Math.PI * f;
    const x0 = 0, y0 = -rr, x1 = rr * Math.cos(a), y1 = rr * Math.sin(a), large = f > 0.5 ? 1 : 0;
    page.drawSvgPath(`M${x0},${y0} A${rr},${rr} 0 ${large} 1 ${x1},${y1}`, { x: cx, y: H - cy, borderColor: colArc, borderWidth: sw, borderLineCap: LineCapStyle.Round });
  }
  function header(title) {
    page.drawImage(logoMark, { x: L, y: H - 8 * MM - 13.5, width: 10.6, height: 13.5 });
    text('Career Readiness Score\u2122 Report', L + 15, 8 * MM + 3, 7.2, 'b', C.green);
    let nm = typo(st.name || '');
    while (nm.length > 4 && width(nm + '  |  ' + title, 'r', 7) > CW - 170) nm = nm.slice(0, -2).trimEnd() + '\u2026';
    text(nm.replace(/\u2026\u2026$/, '\u2026') + '  |  ' + title, R, 8 * MM + 3, 7, 'r', C.muted, { align: 'right' });
    hline(L, R, 8 * MM + 17, C.line2, 0.6);
  }
  function footers() {
    inFooter = true;
    pages.forEach((p, i) => {
      if (p.__cover) return;
      page = p;
      const msg = 'Confidential. Readiness on ' + report.dateLabel + '; not a prediction or guarantee of any placement outcome.  Report ' + report.reportId;
      text(msg, L, H - 9 * MM, 6.4, 'r', C.muted);
      text(String(i + 1), R, H - 9 * MM, 7, 'b', C.green, { align: 'right' });
    });
  }
  function h1(s, top) { text(s, L, top, 19, 'xb', C.green); return top + 26; }
  function h2(s, top, x = L) { text(s, x, top, 10.5, 'b', C.green); return top + 16; }
  function sh(s, x, top) { text(s, x, top, 7.4, 'b', C.goldd); return top + 11; }
  function callout(big, msg, top, h = 46) {
    rect(L, top, CW, h, C.green, { r: 7 });
    text(big, L + 16, top + h / 2 - 12, 24, 'xb', C.gold);
    const tw = Math.max(64, width(typo(big), 'xb', 24) + 30);
    para(msg, L + tw, top + 9, CW - tw - 16, 8.6, 'r', C.ivory, { boldK: 'b', lh: 1.4 });
    return top + h;
  }
  const dims = report.dims, byCode = {}; dims.forEach((d) => { byCode[d.code] = d; });

  // ================================================================= PAGE 1: COVER
  newPage({ cover: true });
  for (let i = 9; i >= 1; i--) page.drawCircle({ x: W / 2, y: H * 0.62, size: 60 + i * 34, color: hex('#0A4A3D'), opacity: 0.08 });
  const lw = 46 * MM, lh = lw * ASSETS.logoFullSize[1] / ASSETS.logoFullSize[0];
  page.drawImage(logoFull, { x: W / 2 - lw / 2, y: H - 16 * MM - lh, width: lw, height: lh });
  const pill = 'Personal report \u00B7 confidential';
  const pw = width(pill, 'b', 7) + 18;
  rect(R - pw + 6, 9 * MM, pw, 14, C.gold, { r: 7 });
  text(pill, R - pw / 2 + 6, 9 * MM + 3.6, 7, 'b', C.deep, { align: 'center' });
  text('CAREER READINESS SCORE\u2122', W / 2, 74 * MM, 23, 'xb', C.ivory, { align: 'center', cs: 1.2 });
  text('Student report', W / 2, 74 * MM + 30, 11, 'm', C.gold, { align: 'center' });
  const ccy = 74 * MM + 50 + 95;
  ring(W / 2, ccy, 95, 15, report.crs.display / 100, C.ivory, C.gold, 0.14);
  const bigS = String(report.crs.display), bw = width(bigS, 'xb', 58), sw2 = width('/100', 'sb', 22);
  text(bigS, W / 2 - (bw + sw2) / 2, ccy - 34, 58, 'xb', C.ivory);
  text('/100', W / 2 - (bw + sw2) / 2 + bw + 2, ccy - 2, 22, 'sb', C.ivory);
  text(report.crs.band, W / 2, ccy + 30, 15, 'b', C.gold, { align: 'center', cs: 1.2 });
  const nameTop = ccy + 95 + 26;
  let nsz = 21; while (nsz > 13 && width(typo(st.name), 'b', nsz) > CW - 40) nsz -= 0.5;
  let cy2 = nameTop + para(st.name, L + 20, nameTop, CW - 40, nsz, 'b', C.ivory, { align: 'center', lh: 1.25 }) + 8;
  const metaLine = [st.programme, st.stageShort].filter(Boolean).join(', ') + (st.institute ? ' \u00B7 ' + st.institute : '');
  cy2 += para(metaLine, L + 20, cy2, CW - 40, 9.4, 'r', C.lightTxt, { align: 'center', lh: 1.4 }) + 2;
  para('Target: ' + st.primary.name + ', with ' + st.secondary.name + ' as a second track', L + 20, cy2, CW - 40, 9.4, 'r', C.lightTxt, { align: 'center', lh: 1.4 });
  const bt = H - 30 * MM - 36;
  hline(22 * MM, W - 22 * MM, bt, C.gold, 0.8);
  const cols = [['Assessed', report.dateLabel], ['Report ID', report.reportId], ['Primary role family', st.primary.code + ' \u00B7 ' + st.primary.name],
    ['Industry focus', (st.industries || []).map((x) => x.short).join(', ')]];
  const colW = (W - 44 * MM) / 4;
  cols.forEach((c, i) => {
    const x = 22 * MM + i * colW;
    text(c[0], x, bt + 10, 7, 'sb', C.gold);
    para(c[1], x, bt + 21, colW - 8, 8, 'r', C.lightTxt, { lh: 1.35 });
  });
  text('Know where you stand. Know what to do next.', W / 2, H - 15 * MM - 10, 9, 'm', C.gold, { align: 'center' });

  // ================================================================= PAGE 2: AT A GLANCE
  newPage({ title: 'Your score at a glance' });
  let y = h1('Your score at a glance', 20 * MM);
  const cardTop = y, cardH = 262;
  rect(L, cardTop, CW, cardH, C.white, { r: 11, stroke: C.cardLine, sw: 0.8 });
  text('CAREER READINESS SCORE\u2122', L + 20, cardTop + 17, 13.5, 'xb', C.green, { cs: 0.3 });
  text('7 employability dimensions, quantified into one readiness view.', L + 20, cardTop + 35, 8.6, 'r', C.body);
  const rcx2 = L + 20 + 42, rcy2 = cardTop + 50 + 42;
  ring(rcx2, rcy2, 42, 10, report.crs.display / 100, hex('#E3E6E9'), C.gold);
  const sS = String(report.crs.display), sW = width(sS, 'xb', 21), s100 = width('/100', 'sb', 8.5);
  text(sS, rcx2 - (sW + s100) / 2, rcy2 - 14, 21, 'xb', C.green);
  text('/100', rcx2 - (sW + s100) / 2 + sW + 1, rcy2 - 4, 8.5, 'sb', C.green);
  text(report.crs.band, rcx2, rcy2 + 9, 5.8, 'b', C.goldd, { align: 'center', cs: 0.7 });
  text('Readiness summary', L + 122, cardTop + 62, 10, 'b', C.green);
  para(report.summary, L + 122, cardTop + 77, CW - 142, 8.8, 'r', C.body, { lh: 1.45 });
  hline(L + 20, R - 20, cardTop + 146, hex('#ECE7DB'), 0.8);
  dims.forEach((d, i) => {
    const ry = cardTop + 155 + i * 13.6, gap = d.display < 60;
    text(d.name, L + 20, ry, 8.6, gap ? 'sb' : 'm', gap ? C.goldd : C.green);
    bar(L + 170, ry + 2.2, CW - 230, 6.4, d.score / 100, gap ? C.gold : C.green);
    text(String(d.display), R - 20, ry, 9, 'b', gap ? C.goldd : C.green, { align: 'right' });
  });
  const lgY = cardTop + 155 + 7 * 13.6 + 4;
  page.drawCircle({ x: L + 23, y: H - lgY - 3.5, size: 3, color: C.green });
  text('Strength or developing (60+)', L + 30, lgY, 6.8, 'r', C.muted);
  page.drawCircle({ x: L + 150, y: H - lgY - 3.5, size: 3, color: C.gold });
  text('Priority gap (below 60)', L + 157, lgY, 6.8, 'r', C.muted);
  y = cardTop + cardH + 16;
  text('Where ' + report.crs.display + ' sits', L, y, 9.5, 'b', C.green);
  const sy = y + 22, segs = [[0, 55, 'Needs work', C.bandNW], [55, 75, 'Moderate', C.bandM], [75, 85, 'Strong', C.bandS], [85, 100, 'Placement ready', C.bandP]];
  segs.forEach((s) => { rect(L + CW * s[0] / 100, sy, CW * (s[1] - s[0]) / 100, 18, s[3]); text(s[2], L + CW * (s[0] + s[1]) / 200, sy + 5.5, 6.8, 'sb', C.green, { align: 'center' }); });
  const mx = L + CW * report.crs.display / 100;
  page.drawLine({ start: { x: mx, y: H - sy + 6 }, end: { x: mx, y: H - sy - 24 }, thickness: 1.4, color: C.green });
  rect(mx - 11, sy - 14, 22, 11, C.green, { r: 5.5 }); text(String(report.crs.display), mx, sy - 12, 7.2, 'b', C.ivory, { align: 'center' });
  [0, 55, 75, 85, 100].forEach((t) => text(String(t), L + CW * t / 100, sy + 22, 6.2, 'r', C.muted, { align: t === 0 ? 'left' : (t === 100 ? 'right' : 'center') }));
  y = sy + 34;
  y += para(report.crs.bandLine.replace(report.crs.bandTitle, '**' + report.crs.bandTitle + '**').replace('Strong (75)', '**Strong** (75)'), L, y, CW, 7.6, 'r', C.muted) + 10;
  const triW = (CW - 2 * 11) / 3, triTop = y, triH = 112;
  [0, 1, 2].forEach((i) => {
    const x = L + i * (triW + 11), warm = i === 1;
    rect(x, triTop, triW, triH, warm ? C.warm : C.white, { r: 5 }); rect(x, triTop, 4.5, triH, warm ? C.gold : C.green);
  });
  const tx = (i) => L + i * (triW + 11) + 13;
  text('Build on', tx(0), triTop + 10, 9, 'b', C.green);
  report.strengths.forEach((s, i) => { text(String(s.display), tx(0), triTop + 26 + i * 22, 15, 'xb', C.green); para(s.name, tx(0) + 30, triTop + 30 + i * 22, triW - 50, 8.4, 'sb', C.green); });
  para('Your strongest areas are your anchor. Lead with them in GDs and interviews.', tx(0), triTop + 76, triW - 22, 7.4, 'r', C.muted, { lh: 1.35 });
  text('Fix first', tx(1), triTop + 10, 9, 'b', C.green);
  report.fixFirst.forEach((s, i) => { text(String(s.display), tx(1), triTop + 26 + i * 22, 15, 'xb', C.goldd); para(s.name, tx(1) + 30, triTop + 30 + i * 22, triW - 50, 8.4, 'sb', C.green); });
  const ffW = report.fixFirst.reduce((a, s) => a + s.weight, 0), ffS = report.fixFirst.reduce((a, s) => a + s.stake, 0);
  para('Together they carry ' + ffW + '% of your score and hold ' + one(ffS) + ' of your missing points.', tx(1), triTop + 76, triW - 22, 7.4, 'r', C.muted, { lh: 1.35 });
  text('Your biggest worry', tx(2), triTop + 10, 9, 'b', C.green);
  const qh = para('\u201C' + st.worry + '\u201D', tx(2), triTop + 26, triW - 22, 9.6, 'sb', C.green, { lh: 1.3 });
  para(report.worryLine, tx(2), triTop + 30 + qh, triW - 22, 7.4, 'r', C.muted, { lh: 1.35 });
  y = triTop + triH + 16;
  hline(L, R, y, C.line2, 0.8); y += 10;
  const prof = [['Institute', st.institute || '\u2013'], ['Programme', [st.programme, st.stageShort].filter(Boolean).join(', ')], ['Specialisation', (st.spec || []).join(', ')],
    ['Work experience', st.workex], ['Primary target', st.primary.code + ' \u00B7 ' + st.primary.name], ['Second track', st.secondary.code + ' \u00B7 ' + st.secondary.name],
    ['Target industries', (st.industries || []).map((x) => x.code + ' ' + x.short).join(', ')], ['Time taken', st.minutes ? Math.round(st.minutes) + ' minutes' : '\u2013'], ['Report ID', report.reportId]];
  const pcw = CW / 3;
  for (let r0 = 0; r0 < prof.length; r0 += 3) {
    const row = prof.slice(r0, r0 + 3);
    const rh = Math.max(...row.map((p) => para(p[1], 0, 0, pcw - 10, 7.8, 'r', C.char, { measure: true, lh: 1.3 }))) + 16;
    row.forEach((p, j) => { const x = L + j * pcw; text(p[0], x, y, 6.8, 'b', C.goldd); para(p[1], x, y + 10, pcw - 10, 7.8, 'r', C.char, { lh: 1.3 }); });
    y += rh;
  }

  // ================================================================= PAGE 3: HOW YOUR SCORE IS BUILT
  newPage({ title: 'How your score is built' });
  y = h1('How your score is built', 20 * MM);
  y += para('Every answer was scored automatically. Each dimension is scored out of 100 from its own questions, then weighted by how much it decides placement outcomes. The weighted contributions add up to your score.', L, y, CW * 0.86, 8.8, 'r', C.body) + 8;
  const colX = { name: L + 6, score: L + 170, bar: L + 180, w: L + 360, adds: L + 412, status: L + 432 };
  text('Dimension', colX.name, y, 7.2, 'sb', C.muted); text('Score', colX.score, y, 7.2, 'sb', C.muted, { align: 'right' });
  text('Weight', colX.w, y, 7.2, 'sb', C.muted, { align: 'right' }); text('Adds', colX.adds, y, 7.2, 'sb', C.muted, { align: 'right' }); text('Status', colX.status, y, 7.2, 'sb', C.muted);
  y += 12; hline(L, R, y, C.line2, 0.8);
  dims.forEach((d) => {
    text(d.name, colX.name, y + 7, 8.8, 'sb', C.green);
    text(String(d.display), colX.score, y + 7, 8.8, 'r', C.char, { align: 'right' });
    bar(colX.bar, y + 9.5, 150, 5.5, d.score / 100, d.display < 60 ? C.gold : C.green);
    text(d.weight + '%', colX.w, y + 7, 8.8, 'r', C.char, { align: 'right' });
    text(d.contrib.toFixed(2), colX.adds, y + 7, 8.8, 'b', C.green, { align: 'right' });
    chip(d.status, colX.status, y + 5.5, statusKind(d.score));
    y += 21; hline(L, R, y, C.line, 0.6);
  });
  rect(L, y, CW, 21, C.soft); hline(L, R, y, C.green, 1);
  text('Career Readiness Score\u2122', colX.name, y + 7, 8.8, 'b', C.green); text('100%', colX.w, y + 7, 8.8, 'b', C.green, { align: 'right' });
  text(report.crs.raw.toFixed(2), colX.adds, y + 7, 8.8, 'b', C.green, { align: 'right' });
  chip(report.crs.bandTitle + ' \u00B7 ' + report.crs.display, colX.status, y + 5.5, 'cm');
  y += 34;
  y = h2('Where the missing points are', y);
  y += para('You are ' + one(report.crs.missing) + ' points short of 100. \u2018Points on the table\u2019 is the gap to 100 multiplied by each dimension\u2019s weight: the best guide to where effort moves your score most.', L, y, CW * 0.86, 8.8, 'r', C.body) + 6;
  const stake = dims.slice().sort((a, b) => b.stake - a.stake || 0), smax = stake[0].stake || 1;
  stake.forEach((d, i) => {
    text(d.name, L, y + 3, 8.6, 'sb', C.green);
    const bw2 = (CW - 200) * d.stake / smax;
    if (bw2 > 0.5) rect(L + 160, y + 2, Math.max(bw2, 3), 12, i < 2 ? C.gold : C.stakeGrey, { r: 2 });
    text(one(d.stake), R, y + 3, 8.6, 'b', C.green, { align: 'right' });
    y += 17;
  });
  y += 6;
  y = callout(one(report.anatomy.top2), '**' + report.anatomy.top[0] + ' and ' + report.anatomy.top[1] + ' hold ' + one(report.anatomy.top2) + ' of your ' + one(report.anatomy.missing) + ' missing points (' + report.anatomy.pctOfMissing + '%).** ' + report.anatomy.reason, y, 48) + 14;
  const leftW = CW - 62 * MM - 17;
  text('How much of each score is self-reported', L, y, 10.5, 'b', C.green);
  let ly = y + 16;
  ly += para('Most points come from questions with a right answer. Count bands and checklists (for example, how many GDs you have attended, or what is on your LinkedIn) rely on your honesty.', L, ly, leftW, 7.6, 'r', C.muted, { lh: 1.35 }) + 5;
  dims.forEach((d) => {
    text(d.name, L, ly, 7.6, 'sb', C.green);
    bar(L + 120, ly + 1.5, leftW - 155, 8, d.selfShare / 100, C.selfBar, C.track);
    text(d.selfShare + '%', L + leftW, ly, 7.6, 'b', C.green, { align: 'right' });
    ly += 12.5;
  });
  const rx = L + leftW + 17, rw = CW - leftW - 17, rh = 120;
  rect(rx, y, rw, rh, C.white, { r: 7 }); rect(rx, y, 4.5, rh, C.gold);
  text('Self-report reliability', rx + 13, y + 11, 9, 'b', C.green);
  text(report.reliability.level, rx + 13, y + 25, 18, 'xb', report.reliability.level === 'High' ? C.green : (report.reliability.level === 'Low' ? C.red : C.goldd));
  para(report.reliability.text, rx + 13, y + 52, rw - 24, 7.6, 'r', C.body, { lh: 1.38 });

  // ================================================================= PAGE 4: FUNNEL + SELF VIEW
  newPage({ title: 'Where offers are won and lost' });
  y = h1('Where you would lose an offer today', 20 * MM);
  y += para('Recruiters assess you in stages. Each stage below blends the dimensions that decide it. The weakest stage is where you are most likely to drop out of a process today.', L, y, CW * 0.86, 8.8, 'r', C.body) + 6;
  report.funnel.forEach((f, i) => {
    page.drawCircle({ x: L + 10, y: H - (y + 19), size: 9.5, color: C.green });
    text(String(i + 1), L + 10, y + 15.5, 8, 'b', C.ivory, { align: 'center' });
    text(f.stage, L + 28, y + 2, 9.2, 'b', C.green);
    text(f.sub, L + 28 + width(typo(f.stage), 'b', 9.2) + 6, y + 3.5, 7.4, 'r', C.muted);
    const bw3 = CW - 28 - 80, col = f.status === 'On track' ? C.green : (f.status === 'Watch' ? C.watch : C.gold);
    rect(L + 28, y + 15, bw3, 13, C.track, { r: 2.5 });
    const fw = bw3 * Math.min(1, f.value / 100);
    rect(L + 28, y + 15, fw, 13, col, { r: 2.5 });
    if (fw > 34) text(one(f.value), L + 28 + fw - 5, y + 17.5, 7.6, 'b', C.white, { align: 'right' });
    else text(one(f.value), L + 28 + fw + 5, y + 17.5, 7.6, 'b', C.green);
    text(f.mix, L + 28, y + 32, 6.8, 'r', C.muted);
    const lab = f.status, pal = lab === 'On track' ? [C.green, C.ivory] : (lab === 'Watch' ? [C.tint, C.green] : [C.gold, C.deep]);
    rect(R - 72, y + 13, 72, 16, pal[0], { r: 8 }); text(lab, R - 36, y + 16.5, 8, 'b', pal[1], { align: 'center' });
    y += 43; hline(L, R, y - 2, C.line, 0.6);
  });
  y += 6;
  const weakV = report.funnel.slice().sort((a, b) => a.value - b.value)[0].value;
  y = callout(one(weakV), '**' + report.funnelMsg.lead + '** ' + report.funnelMsg.rest, y, 50) + 16;
  y = h2('How you see yourself vs what we measured', y);
  y += para('Your Part B self-ratings (1 to 5) are converted to a 100-point scale and compared with your measured scores. A gap of more than 15 points either way is worth knowing about.', L, y, CW * 0.86, 8.8, 'r', C.body) + 6;
  const plotX = L + 135, plotW = 250;
  page.drawCircle({ x: plotX + 4, y: H - (y + 3), size: 3, color: C.green }); text('Measured score', plotX + 10, y, 7, 'r', C.muted);
  page.drawCircle({ x: plotX + 90, y: H - (y + 3), size: 3, color: C.white, borderColor: C.goldd, borderWidth: 1.4 }); text('Your self-rating', plotX + 96, y, 7, 'r', C.muted);
  y += 12;
  dims.forEach((d) => {
    const cy = y + 7, m = plotX + plotW * d.score / 100, s = plotX + plotW * d.selfValue / 100;
    text(d.name, L, y + 2, 8.6, 'sb', C.green);
    hline(plotX, plotX + plotW, cy, hex('#E4E1D8'), 0.8);
    [0, 25, 50, 75, 100].forEach((t) => page.drawLine({ start: { x: plotX + plotW * t / 100, y: H - cy + 4 }, end: { x: plotX + plotW * t / 100, y: H - cy - 4 }, thickness: 0.6, color: hex('#E4E1D8') }));
    const cls = d.gapTag;
    page.drawLine({ start: { x: Math.min(m, s), y: H - cy }, end: { x: Math.max(m, s), y: H - cy }, thickness: 2.6, color: cls === 'well calibrated' ? hex('#B8C4BD') : C.gold });
    page.drawCircle({ x: s, y: H - cy, size: 4.2, color: C.white, borderColor: C.goldd, borderWidth: 1.6 });
    page.drawCircle({ x: m, y: H - cy, size: 4.2, color: C.green });
    const gcol = cls === 'blind spot' ? C.goldd : (cls === 'hidden strength' ? C.green : C.muted);
    text(sign(d.gap), plotX + plotW + 32, y + 2, 8.6, 'b', gcol, { align: 'right' });
    text(cls.charAt(0).toUpperCase() + cls.slice(1), plotX + plotW + 38, y + 2.6, 7.4, 'sb', gcol);
    y += 17;
  });
  [0, 25, 50, 75, 100].forEach((t) => text(String(t), plotX + plotW * t / 100, y - 1, 6.4, 'r', C.muted, { align: 'center' }));
  y += 12;
  const cw2 = (CW - 11) / 2, sv = report.selfView;
  const cardText = (c) => '**' + c.name + '**: ' + c.text;
  const h1c = para(cardText(sv.first), 0, 0, cw2 - 26, 8.4, 'r', C.body, { measure: true });
  const h2c = para(cardText(sv.second), 0, 0, cw2 - 26, 8.4, 'r', C.body, { measure: true });
  const ch = Math.max(h1c, h2c) + 30;
  rect(L, y, cw2, ch, C.warm, { r: 5 }); rect(L, y, 4.5, ch, C.gold);
  rect(L + cw2 + 11, y, cw2, ch, C.white, { r: 5 }); rect(L + cw2 + 11, y, 4.5, ch, C.green);
  text(sv.first.title, L + 13, y + 10, 9, 'b', C.green); para(cardText(sv.first), L + 13, y + 25, cw2 - 26, 8.4, 'r', C.body);
  text(sv.second.title, L + cw2 + 24, y + 10, 9, 'b', C.green); para(cardText(sv.second), L + cw2 + 24, y + 25, cw2 - 26, 8.4, 'r', C.body);
  y += ch + 8;
  para('Average distance between self-rating and measured score: ' + sv.avg + ' points. ' + sv.over, L, y, CW, 7.6, 'r', C.muted, { lh: 1.35 });

  // ================================================================= DIMENSION PAGES (dynamic pagination)
  const railW = 34 * MM, bodyX = L + railW + 5 * MM, bodyW = R - bodyX;
  function dimHeight(d) {
    const stand = para(d.stand, 0, 0, bodyW, 8.7, 'r', C.body, { measure: true });
    const colW2 = (bodyW - 14) / 2;
    const ev = 13 + d.groups.reduce((a, g) => a + Math.max(12, para(g.label, 0, 0, colW2 - 70, 7.4, 'r', C.char, { measure: true, lh: 1.25 }) + 3), 0);
    const gh = 13 + d.good.reduce((a, s) => a + para(s, 0, 0, colW2 - 10, 7.8, 'r', C.char, { measure: true, lh: 1.35 }) + 3, 0) + 13 +
      d.hold.reduce((a, s) => a + para(s, 0, 0, colW2 - 10, 7.8, 'r', C.char, { measure: true, lh: 1.35 }) + 3, 0);
    const mvW = (bodyW - 24) / 2 - 12;
    const half = Math.ceil(d.moves.length / 2);
    const mh = (list) => list.reduce((a, s) => a + para(s, 0, 0, mvW, 7.8, 'r', C.char, { measure: true, lh: 1.35 }) + 3, 0);
    const moves = 22 + Math.max(mh(d.moves.slice(0, half)), mh(d.moves.slice(half)));
    const body = 20 + stand + 6 + Math.max(ev, gh) + 8 + moves;
    return Math.max(body, 210) + 14;
  }
  function drawDim(d, top) {
    const gap = d.display < 60, railH = 206;
    rect(L, top, railW, railH, gap ? C.warm2 : C.green, { r: 7, stroke: gap ? C.gold : undefined, sw: gap ? 0.8 : 0 });
    const ink = gap ? C.char : C.ivory, sub = gap ? C.muted : C.lightTxt;
    text(String(d.display), L + 10, top + 10, 32, 'xb', gap ? C.goldd : C.ivory);
    text('out of 100', L + 10, top + 44, 6.8, 'r', sub);
    chip(d.status, L + 10, top + 55, gap ? 'cg' : (d.score >= 75 ? 'rs' : 'cd'));
    const meta = [['Weight', d.weight + '% of score'], ['Adds', d.contrib.toFixed(2) + ' pts'], ['Points on table', one(d.stake)],
      ['You rated', d.selfRating + '/5 \u00B7 ' + d.gapTag], ['Self-reported share', d.selfShare + '%']];
    let my = top + 74;
    meta.forEach((m) => { text(m[0], L + 10, my, 6.2, 'r', sub); text(m[1], L + 10, my + 8.2, 7.2, 'sb', ink); my += 20; });
    hline(L + 10, L + railW - 10, my + 1, gap ? C.gold : hex('#3C6A5C'), 0.6);
    text('To Strength (75)', L + 10, my + 6, 6.2, 'r', gap ? C.muted : C.gold);
    text(d.toStrength, L + 10, my + 15, 10, 'xb', gap ? C.green : C.gold);
    let by = top;
    text(d.name, bodyX, by, 12.5, 'xb', C.green); by += 18;
    by += para(d.stand, bodyX, by, bodyW, 8.7, 'r', C.body) + 6;
    const colW2 = (bodyW - 14) / 2, gx = bodyX + colW2 + 14;
    let ey = sh('What drove this score', bodyX, by);
    d.groups.forEach((g) => {
      const lh2 = para(g.label, bodyX, ey, colW2 - 70, 7.4, 'r', C.char, { lh: 1.25 });
      const frac = g.max ? g.pts / g.max : 0;
      bar(bodyX + colW2 - 66, ey + 2.5, 40, 4.5, frac, frac * 100 < 60 ? C.gold : C.green);
      const ptxt = (Math.round(g.pts * 10) / 10).toString(), mtxt = '/' + (Math.round(g.max * 10) / 10).toString();
      const mw = width(mtxt, 'r', 7.4);
      text(mtxt, bodyX + colW2, ey, 7.4, 'r', C.muted, { align: 'right' });
      text(ptxt, bodyX + colW2 - mw, ey, 7.4, 'b', C.green, { align: 'right' });
      ey += Math.max(12, lh2 + 3);
    });
    let gy = sh('Working for you', gx, by);
    d.good.forEach((s) => { page.drawCircle({ x: gx + 2, y: H - (gy + 4), size: 1.3, color: C.green }); gy += para(s, gx + 8, gy, colW2 - 10, 7.8, 'r', C.char, { lh: 1.35 }) + 3; });
    gy = sh('Holding you back', gx, gy + 2);
    d.hold.forEach((s) => { page.drawCircle({ x: gx + 2, y: H - (gy + 4), size: 1.3, color: C.gold }); gy += para(s, gx + 8, gy, colW2 - 10, 7.8, 'r', C.char, { lh: 1.35 }) + 3; });
    by = Math.max(ey, gy) + 6;
    const mvW = (bodyW - 24) / 2 - 12, half = Math.ceil(d.moves.length / 2);
    const mh = (list) => list.reduce((a, s) => a + para(s, 0, 0, mvW, 7.8, 'r', C.char, { measure: true, lh: 1.35 }) + 3, 0);
    const mH = 22 + Math.max(mh(d.moves.slice(0, half)), mh(d.moves.slice(half)));
    rect(bodyX, by, bodyW, mH, C.white, { r: 5 });
    sh(d.movesTitle, bodyX + 10, by + 6);
    [d.moves.slice(0, half), d.moves.slice(half)].forEach((list, ci) => {
      let yy = by + 19; const x0 = bodyX + 10 + ci * ((bodyW - 24) / 2 + 4);
      list.forEach((s, j) => {
        const n = (ci === 0 ? j : half + j) + 1;
        text(n + '.', x0, yy, 7.8, 'b', C.goldd);
        yy += para(s, x0 + 11, yy, mvW, 7.8, 'r', C.char, { lh: 1.35 }) + 3;
      });
    });
    return Math.max(by + mH, top + railH) + 12;
  }
  const pageBottom = H - 16 * MM - 6;
  let firstDimPage = true;
  newPage({ title: 'Dimension by dimension' });
  y = h1('Dimension by dimension', 20 * MM);
  dims.forEach((d, i) => {
    const h = dimHeight(d);
    if (y + h > pageBottom) { newPage({ title: 'Dimension by dimension' }); y = 20 * MM; firstDimPage = false; }
    else if (i > 0 && y > 20 * MM + 30) { hline(L, R, y - 6, C.line2, 0.8); }
    y = drawDim(d, y + (i > 0 && y > 20 * MM + 30 ? 4 : 0));
  });
  // recruiter lens + profile flags
  const lens = report.lens;
  const lensH = 34 + 14 + lens.rows.length * 24 + 20;
  if (y + lensH + 70 > pageBottom) { newPage({ title: 'Dimension by dimension' }); y = 20 * MM; } else { hline(L, R, y - 4, C.line2, 0.8); y += 6; }
  y = h2(lens.title, y);
  y += para('The six competencies reflect how selection rounds typically run at Indian B-school placements (our assessment, not a recruiter\u2019s published rubric). Each percentage is computed from your own answers in this assessment.', L, y, CW, 7.6, 'r', C.muted, { lh: 1.35 }) + 6;
  const lc = { comp: L + 4, where: L + 112, ev: L + 196, bar: L + 365, pct: L + 425, lab: L + 434 };
  text('Competency', lc.comp, y, 6.8, 'sb', C.muted); text('Where it is tested', lc.where, y, 6.8, 'sb', C.muted); text('Your evidence', lc.ev, y, 6.8, 'sb', C.muted); text('Score', lc.pct, y, 6.8, 'sb', C.muted, { align: 'right' });
  y += 11; hline(L, R, y, C.line2, 0.8);
  lens.rows.forEach((r) => {
    const h3 = Math.max(para(r.comp, 0, 0, 100, 7.6, 'b', C.green, { measure: true, lh: 1.25 }), para(r.where, 0, 0, 80, 7.6, 'r', C.muted, { measure: true, lh: 1.25 }), para(r.evidence, 0, 0, 160, 7.6, 'r', C.char, { measure: true, lh: 1.25 })) + 10;
    para(r.comp, lc.comp, y + 5, 100, 7.6, 'b', C.green, { lh: 1.25 }); para(r.where, lc.where, y + 5, 80, 7.6, 'r', C.muted, { lh: 1.25 }); para(r.evidence, lc.ev, y + 5, 160, 7.6, 'r', C.char, { lh: 1.25 });
    bar(lc.bar, y + h3 / 2 - 2, 52, 4.5, r.pct / 100, r.pct < 60 ? C.gold : C.green);
    text(r.pct + '%', lc.pct, y + h3 / 2 - 4, 7.6, 'b', C.green, { align: 'right' });
    chip(r.label, lc.lab, y + h3 / 2 - 5.5, r.label === 'Strong' ? 'cs' : (r.label === 'Developing' ? 'cd' : 'cg'));
    y += h3; hline(L, R, y, C.line, 0.6);
  });
  y += 6;
  y += para(lens.note, L, y, CW, 7.8, 'sb', C.green) + 10;
  const pfH = para(report.profileFlag, 0, 0, CW - 34, 8, 'r', C.body, { measure: true }) + 30;
  if (y + pfH > pageBottom) { newPage({ title: 'Dimension by dimension' }); y = 20 * MM; }
  rect(L, y, CW, pfH, C.white, { r: 7 });
  sh('Profile flags (not scored)', L + 17, y + 9);
  para(report.profileFlag, L + 17, y + 22, CW - 34, 8, 'r', C.body);

  // ================================================================= FOCUS PAGE
  newPage({ title: 'Where to focus next' });
  y = h1('Where to focus next', 20 * MM);
  y += para('Your focus areas are ordered by how many points each dimension holds. The habits below are a practical routine that moves these scores.', L, y, CW * 0.86, 8.8, 'r', C.body) + 8;
  const leftCol = CW - 74 * MM - 17;
  sh('Focus areas, in order', L, y);
  let fy = y + 13;
  (report.focus.length ? report.focus : []).forEach((f, i) => {
    page.drawCircle({ x: L + 11, y: H - (fy + 13), size: 11, color: C.gold });
    text(String(i + 1), L + 11, fy + 9, 9.5, 'xb', C.deep, { align: 'center' });
    text(f.name, L + 30, fy + 3, 9.6, 'b', C.green);
    text(f.display + ' now \u00B7 ' + one(f.stake) + ' pts on the table', L + 30 + width(typo(f.name), 'b', 9.6) + 7, fy + 4.6, 7.4, 'b', C.goldd);
    fy += 15 + para(f.why, L + 30, fy + 15, leftCol - 30, 8, 'r', C.body) + 8;
    hline(L, L + leftCol, fy, C.line, 0.6); fy += 6;
  });
  if (!report.focus.length) fy += para('Every dimension is at Strength (75+). Keep practising under pressure to hold this level.', L, fy, leftCol, 8.6, 'r', C.body) + 8;
  // radar
  const rcx = R - 37 * MM, rcy = y + 14 + 78, rad = 62, n = dims.length;
  sh('Your profile vs the Strength line (75)', R - 74 * MM, y);
  const pt = (i, v) => { const a = -Math.PI / 2 + 2 * Math.PI * i / n; return [rad * v / 100 * Math.cos(a), rad * v / 100 * Math.sin(a)]; };
  const poly = (vals) => vals.map((v, i) => pt(i, v)).map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(2) + ',' + p[1].toFixed(2)).join(' ') + ' Z';
  [25, 50, 100].forEach((lv) => page.drawSvgPath(poly(Array(n).fill(lv)), { x: rcx, y: H - rcy, borderColor: hex('#DCD8CC'), borderWidth: 0.6 }));
  for (let i = 0; i < n; i++) { const p = pt(i, 100); page.drawLine({ start: { x: rcx, y: H - rcy }, end: { x: rcx + p[0], y: H - rcy - p[1] }, thickness: 0.6, color: hex('#DCD8CC') }); }
  page.drawSvgPath(poly(Array(n).fill(75)), { x: rcx, y: H - rcy, borderColor: C.goldd, borderWidth: 1.2, borderDashArray: [3, 2.5] });
  page.drawSvgPath(poly(dims.map((d) => d.score)), { x: rcx, y: H - rcy, color: C.green, opacity: 0.16, borderColor: C.green, borderWidth: 1.4 });
  const shortName = { RP: 'Resume', CM: 'Comm.', BK: 'Business', GD: 'GD', CS: 'Case', PI: 'Interview', RR: 'Role' };
  dims.forEach((d, i) => {
    const p = pt(i, 118); const ax = rcx + p[0], ay = rcy + p[1];
    text(shortName[d.code], ax, ay - 4, 7.4, 'sb', C.green, { align: Math.abs(p[0]) < 6 ? 'center' : (p[0] > 0 ? 'left' : 'right') });
  });
  const lgy = rcy + rad + 22;
  page.drawLine({ start: { x: rcx - 62, y: H - lgy - 3 }, end: { x: rcx - 48, y: H - lgy - 3 }, thickness: 1.6, color: C.green }); text('You now', rcx - 44, lgy, 7, 'r', C.muted);
  page.drawLine({ start: { x: rcx + 4, y: H - lgy - 3 }, end: { x: rcx + 18, y: H - lgy - 3 }, thickness: 1.6, color: C.goldd, dashArray: [3, 2] }); text('Strength (75)', rcx + 22, lgy, 7, 'r', C.muted);
  y = Math.max(fy, lgy + 16) + 8;
  const tblW = CW - 66 * MM - 17;
  sh('What would move your score', L, y);
  let ty = y + 13;
  text('If this reached 75', L + 4, ty, 6.8, 'sb', C.muted); text('Score', L + tblW * 0.58, ty, 6.8, 'sb', C.muted, { align: 'right' });
  text('CRS gain', L + tblW * 0.78, ty, 6.8, 'sb', C.muted, { align: 'right' }); text('New CRS', L + tblW, ty, 6.8, 'sb', C.muted, { align: 'right' });
  ty += 10; hline(L, L + tblW, ty, C.line2, 0.8);
  report.simulator.forEach((s) => {
    text(s.name, L + 4, ty + 5, 8.2, 'sb', C.green);
    text(s.display + ' \u2192 75', L + tblW * 0.58, ty + 5, 8.2, 'r', C.char, { align: 'right' });
    text('+' + one(s.gain), L + tblW * 0.78, ty + 5, 8.2, 'b', C.goldd, { align: 'right' });
    text(one(s.newCrs), L + tblW, ty + 5, 8.2, 'r', C.char, { align: 'right' });
    ty += 17; hline(L, L + tblW, ty, C.line, 0.6);
  });
  if (!report.simulator.length) { text('Every dimension is already at 75 or above.', L + 4, ty + 5, 8.2, 'r', C.body); ty += 17; }
  const gx2 = L + tblW + 17, gw = CW - tblW - 17;
  rect(gx2, y, gw, 118, C.green, { r: 8 });
  text('If every dimension reached 75', gx2 + 14, y + 13, 9, 'b', C.gold);
  const allR = report.allTo75Display;
  const a1 = String(report.crs.display), a2 = String(Math.max(allR, report.crs.display));
  text(a1, gx2 + 14, y + 30, 28, 'xb', C.ivory);
  const a1w = width(a1, 'xb', 28);
  text('\u2192', gx2 + 22 + a1w, y + 37, 18, 'b', C.gold);
  text(a2, gx2 + 46 + a1w, y + 30, 28, 'xb', C.gold);
  const bandOf = (v) => (v >= 85 ? 'Placement Ready' : v >= 75 ? 'Strong' : v >= 55 ? 'Moderate' : 'Needs Work');
  text(report.crs.bandTitle + ' \u2192 ' + bandOf(Math.max(allR, report.crs.display)), gx2 + 14, y + 66, 8.6, 'b', C.ivory);
  para('Weighted total ' + Number(report.allTo75).toFixed(2) + '. Personal Interview and Role Readiness alone would add ' + one(report.piRrGain) + ' points. This is arithmetic on your current scores, not a prediction.', gx2 + 14, y + 80, gw - 28, 7.2, 'r', C.lightTxt, { lh: 1.35 });
  y = Math.max(ty, y + 118) + 14;
  sh('Habits that move these scores', L, y);
  y += 13;
  const habits = [
    ['Every day', '20\u201330 minutes', ['Business news on four or more days a week, with one \u2018so what\u2019 line per story', '10 minutes of mental maths: percentages, growth, contribution', 'Say one interview answer aloud in under 90 seconds']],
    ['Every week', '4\u20136 hours', ['One GD with an observer, plus one specific piece of feedback', 'One recorded mock interview with someone senior', 'Two timed cases with a partner', 'Three personalised alumni notes, one follow-up each']],
    ['Before each interview or GD', '1\u20132 hours', ['Read the company\u2019s latest results, news and the role\u2019s JD', 'Pick three STAR stories that fit the role', 'Prepare two questions to ask the panel', 'Check you can defend every line on your resume']],
    ['Every month', '1\u20132 hours', ['Update resume numbers and LinkedIn; add one Featured item', 'Read three new JDs for your target role', 'Retake the self-audit checklists honestly']]];
  const hw = (CW - 3 * 8.5) / 4;
  const hh = Math.max(...habits.map((hb) => 34 + para(hb[0], 0, 0, hw - 18, 9, 'b', C.green, { measure: true, lh: 1.2 }) + hb[2].reduce((a, s) => a + para(s, 0, 0, hw - 26, 7.4, 'r', C.char, { measure: true, lh: 1.35 }) + 3, 0))) + 6;
  habits.forEach((hb, i) => {
    const x = L + i * (hw + 8.5);
    rect(x, y, hw, hh, C.white, { r: 5 }); rect(x, y, hw, 4, C.green);
    const th = para(hb[0], x + 9, y + 11, hw - 18, 9, 'b', C.green, { lh: 1.2 });
    text(hb[1], x + 9, y + 13 + th, 7, 'r', C.muted);
    let yy = y + 26 + th;
    hb[2].forEach((s) => { page.drawCircle({ x: x + 11, y: H - (yy + 4), size: 1.2, color: C.green }); yy += para(s, x + 16, yy, hw - 26, 7.4, 'r', C.char, { lh: 1.35 }) + 3; });
  });

  // ================================================================= ABOUT PAGE
  newPage({ title: 'About this report' });
  y = h1('About this report', 20 * MM);
  const mcw = (CW - 8 * MM) / 2;
  let ay = y + 4;
  const blocks = [
    ['What was assessed', 'The short form (about 30 minutes) of the Career Readiness Score\u2122 assessment: ' + report.counts.items + ' scored items (' + report.counts.questions + ' questions) across seven dimensions. Every item was objective: single-answer and select-all questions, most- and least-effective choices, rankings, count bands and checklists. Role knowledge used three questions for ' + st.primary.short + ' (primary) and one for ' + st.secondary.short + ' (second track). Scoring was fully automatic on a private server; there were no written answers and no interviews.'],
    ['How the score is calculated', 'Each dimension totals exactly 100 points. Select-all items earn partial credit (correct ticks minus wrong ticks); rankings earn credit for being close to the expert order. Your Career Readiness Score\u2122 is the sum of each dimension score multiplied by its weight: Resume & Profile 15%, Communication 10%, Business Knowledge 10%, GD Readiness 10%, Case Solving 15%, Personal Interview 20% and Role Readiness 20%. Your weighted total was ' + report.crs.raw.toFixed(2) + ', shown as ' + report.crs.display + '.'],
    ['What this score can and cannot tell you', 'For interviews, GDs and communication, the questions measure your judgement about effective behaviour, plus your self-reported practice. They do not observe you speaking or writing. The short form uses one question per evidence area, so a single answer moves a dimension more than in the full assessment; read dimension scores as a guide to where to focus. Self-reported answers were checked for over-claiming; your reliability rating was ' + report.reliability.level + '.']];
  blocks.forEach((b) => { ay = h2(b[0], ay); ay += para(b[1], L, ay, mcw, 8.3, 'r', C.body) + 12; });
  const bx = L + mcw + 8 * MM;
  let byy = h2('Score bands', y + 4, bx);
  [['85\u2013100', 'Placement Ready', 'Strong across the board. Focus on polish and company-specific preparation.'], ['75\u201384', 'Strong', 'Solid foundation with a few targeted gaps. Close them and practise under pressure.'],
    ['55\u201374', 'Moderate', 'Clear strengths, but meaningful gaps that will cost offers if not fixed.'], ['0\u201354', 'Needs Work', 'Several foundational gaps. Build fundamentals before intensive practice.']].forEach((r) => {
    text(r[0], bx + 42, byy + 4, 7.8, 'b', C.green, { align: 'right' }); text(r[1], bx + 50, byy + 4, 7.8, 'b', C.green);
    const hh2 = para(r[2], bx + 128, byy + 4, mcw - 128, 7.6, 'r', C.body, { lh: 1.32 }) + 8;
    byy += Math.max(hh2, 20); hline(bx, bx + mcw, byy, C.line, 0.6);
  });
  byy = h2('Dimension status', byy + 14, bx);
  [['75\u2013100', 'Strength'], ['60\u201374', 'Developing'], ['45\u201359', 'Priority Gap'], ['0\u201344', 'Critical Gap']].forEach((r) => {
    text(r[0], bx + 42, byy + 4, 7.8, 'b', C.green, { align: 'right' }); text(r[1], bx + 50, byy + 4, 7.8, 'b', C.green); byy += 16; hline(bx, bx + mcw, byy, C.line, 0.6);
  });
  byy = h2('What this report is, and is not', byy + 14, bx);
  para('A snapshot of your readiness on ' + report.dateLabel + ', designed to show you exactly what to work on next. It is not a prediction or guarantee of shortlisting, interviews or offers. My Career Company works alongside your institute\u2019s placement team; it does not replace it.', bx, byy, mcw, 8.3, 'r', C.body);
  const cy0 = H - 18 * MM - 92;
  rect(L, cy0, CW, 92, C.green, { r: 8 });
  const lw2 = 30 * MM, lh2 = lw2 * ASSETS.logoFullSize[1] / ASSETS.logoFullSize[0];
  page.drawImage(logoFull, { x: L + 18, y: H - cy0 - 46 - lh2 / 2, width: lw2, height: lh2 });
  text('Questions about your report?', L + 18 + lw2 + 20, cy0 + 16, 11, 'b', C.gold);
  para('Write to support@mycareercompany.com. Your data is processed under the consent you gave at the start of the assessment and is never shared with recruiters.', L + 18 + lw2 + 20, cy0 + 34, CW - lw2 - 56, 8.2, 'r', C.lightTxt);
  text('www.mycareercompany.com \u00B7 +91 8145295101', L + 18 + lw2 + 20, cy0 + 66, 8.2, 'sb', C.ivory);

  footers();
  if (opts.stats) opts.stats.pages = pages.map((p) => ({ title: p.__title, cover: p.__cover, maxBottom: p.__maxBottom || 0, limit: H - 16 * MM + 2 }));
  return await doc.save({ useObjectStreams: true });
}
