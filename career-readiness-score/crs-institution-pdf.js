/* My Career Company · Career Readiness Score™ · institutional report PDF builder (v1.0, sample)
 * Draws the cohort report from buildInstitution() output with pdf-lib and the same Montserrat subsets and styling
 * as the individual report. Runs in the browser and in Node. */
export async function buildInstitutionPdf(report, PDFLib, ASSETS, opts = {}) {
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
  const st = { name: report.meta.institution };
  doc.setTitle('Career Readiness Score Institutional Report - ' + report.meta.institution);
  doc.setAuthor('My Career Company'); doc.setSubject('Career Readiness Score(TM) institutional report ' + report.meta.reportId);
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
    text('Career Readiness Score\u2122 Institutional Report', L + 15, 8 * MM + 3, 7.2, 'b', C.green);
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
      const msg = 'Confidential. Aggregate of ' + report.n + ' selected student reports; not a prediction or guarantee of placement outcomes.  Report ' + report.meta.reportId;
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
  const I = report, dims = I.dims, n = I.n;
  const pc = (v) => Math.round(v) + '%';
  const pc1 = (v) => one(v) + '%';
  const fmtDate = (iso) => { const d = new Date(iso); return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }); };
  const range = (() => { const a = fmtDate(I.assessed.from), b = fmtDate(I.assessed.to); return a === b ? a : a.replace(/ \w+ \d{4}$/, (m) => (a.split(' ').slice(1).join(' ') === b.split(' ').slice(1).join(' ') ? '' : m)) + '–' + b; })();
  const shortName = { RP: 'Resume', CM: 'Comm.', BK: 'Business', GD: 'GD', CS: 'Case', PI: 'Interview', RR: 'Role' };
  const heat = (p) => (p >= 75 ? hex('#2E8B6F') : p >= 60 ? hex('#8FB3A4') : p >= 45 ? hex('#E8C99A') : hex('#D99B7A'));

  // ================================================================= PAGE 1: COVER
  newPage({ cover: true });
  for (let i = 9; i >= 1; i--) page.drawCircle({ x: W / 2, y: H * 0.62, size: 60 + i * 34, color: hex('#0A4A3D'), opacity: 0.08 });
  const lw = 46 * MM, lh = lw * ASSETS.logoFullSize[1] / ASSETS.logoFullSize[0];
  page.drawImage(logoFull, { x: W / 2 - lw / 2, y: H - 16 * MM - lh, width: lw, height: lh });
  const pill = opts.sample ? 'Sample report \u00B7 fictional cohort' : 'Institutional report \u00B7 confidential';
  const pw = width(pill, 'b', 7) + 18;
  rect(R - pw + 6, 9 * MM, pw, 14, C.gold, { r: 7 }); text(pill, R - pw / 2 + 6, 9 * MM + 3.6, 7, 'b', C.deep, { align: 'center' });
  text('CAREER READINESS SCORE\u2122', W / 2, 74 * MM, 23, 'xb', C.ivory, { align: 'center', cs: 1.2 });
  text('Institutional report', W / 2, 74 * MM + 30, 11, 'm', C.gold, { align: 'center' });
  const ccy = 74 * MM + 50 + 95;
  ring(W / 2, ccy, 95, 15, I.crs.mean / 100, C.ivory, C.gold, 0.14);
  let nsz2 = 42; while (nsz2 > 28 && width(one(I.crs.mean), 'xb', nsz2) + width('/100', 'sb', nsz2 * 0.4) + 2 > 140) nsz2 -= 1;
  const big = one(I.crs.mean), bw = width(big, 'xb', nsz2), sw2 = width('/100', 'sb', nsz2 * 0.4);
  text(big, W / 2 - (bw + sw2) / 2, ccy - 32, nsz2, 'xb', C.ivory); text('/100', W / 2 - (bw + sw2) / 2 + bw + 2, ccy - 32 + nsz2 * 0.55, nsz2 * 0.4, 'sb', C.ivory);
  text('COHORT AVERAGE', W / 2, ccy + 16, 8.5, 'b', C.gold, { align: 'center', cs: 1 });
  let bsz = 12; while (bsz > 8 && width(I.crs.band, 'b', bsz, 1) > 126) bsz -= 0.5;
  text(I.crs.band, W / 2, ccy + 30, bsz, 'b', C.gold, { align: 'center', cs: 1 });
  if (opts.stats) opts.stats.coverRing = { inner: 95 - 15, numberWidth: bw + sw2 + 2, labelWidth: Math.max(width('COHORT AVERAGE', 'b', 8.5, 1), width(I.crs.band, 'b', bsz, 1)), labelBottomOffset: 30 + bsz };
  let cy2 = ccy + 95 + 26;
  let nsz = 21; while (nsz > 13 && width(typo(I.meta.institution), 'b', nsz) > CW - 40) nsz -= 0.5;
  cy2 += para(I.meta.institution, L + 20, cy2, CW - 40, nsz, 'b', C.ivory, { align: 'center', lh: 1.25 }) + 8;
  cy2 += para(I.meta.cohort, L + 20, cy2, CW - 40, 9.6, 'r', C.lightTxt, { align: 'center' }) + 2;
  para(n + ' students \u00B7 assessed ' + range, L + 20, cy2, CW - 40, 9.6, 'r', C.lightTxt, { align: 'center' });
  const bt = H - 30 * MM - 36; hline(22 * MM, W - 22 * MM, bt, C.gold, 0.8);
  const cols = [['Report ID', I.meta.reportId], ['Prepared for', I.meta.preparedFor], ['Students included', n + ' selected reports'], ['Generated', I.meta.dateLabel]];
  const colW = (W - 44 * MM) / 4;
  cols.forEach((c, i) => { const x = 22 * MM + i * colW; text(c[0], x, bt + 10, 7, 'sb', C.gold); para(c[1], x, bt + 21, colW - 8, 8, 'r', C.lightTxt, { lh: 1.35 }); });
  text('Know where your cohort stands. Know what to do next.', W / 2, H - 15 * MM - 10, 9, 'm', C.gold, { align: 'center' });

  // ================================================================= PAGE 2: AT A GLANCE
  newPage({ title: 'Cohort at a glance' });
  let y = h1('Cohort at a glance', 20 * MM);
  y += para('All scores are out of 100. **75 or more is strong, 60 to 74 is developing, and below 60 needs attention.**', L, y - 4, CW, 8.4, 'r', C.body) + 4;
  const cardTop = y, cardH = 262;
  rect(L, cardTop, CW, cardH, C.white, { r: 11, stroke: C.cardLine, sw: 0.8 });
  text('CAREER READINESS SCORE\u2122 \u00B7 COHORT', L + 20, cardTop + 17, 13.5, 'xb', C.green, { cs: 0.3 });
  text('Average of ' + n + ' selected student reports, by dimension.', L + 20, cardTop + 35, 8.6, 'r', C.body);
  const rcx = L + 62, rcy = cardTop + 92;
  ring(rcx, rcy, 42, 10, I.crs.mean / 100, hex('#E3E6E9'), C.gold);
  const sS = one(I.crs.mean), sW = width(sS, 'xb', 18);
  text(sS, rcx - sW / 2, rcy - 13, 18, 'xb', C.green);
  text('AVERAGE', rcx, rcy + 7, 5.8, 'b', C.goldd, { align: 'center', cs: 0.7 });
  text('Readiness summary', L + 122, cardTop + 62, 10, 'b', C.green);
  para(I.summary, L + 122, cardTop + 77, CW - 142, 8.6, 'r', C.body, { lh: 1.42 });
  hline(L + 20, R - 20, cardTop + 146, hex('#ECE7DB'), 0.8);
  dims.forEach((d, i) => {
    const ry = cardTop + 155 + i * 13.6, gap = d.display < 60;
    text(d.name, L + 20, ry, 8.6, gap ? 'sb' : 'm', gap ? C.goldd : C.green);
    bar(L + 170, ry + 2.2, CW - 250, 6.4, d.mean / 100, gap ? C.gold : C.green);
    text(one(d.mean), R - 20, ry, 9, 'b', gap ? C.goldd : C.green, { align: 'right' });
  });
  const lgY = cardTop + 155 + 7 * 13.6 + 4;
  page.drawCircle({ x: L + 23, y: H - lgY - 3.5, size: 3, color: C.green }); text('Cohort average 60+', L + 30, lgY, 6.8, 'r', C.muted);
  page.drawCircle({ x: L + 120, y: H - lgY - 3.5, size: 3, color: C.gold }); text('Cohort average below 60', L + 127, lgY, 6.8, 'r', C.muted);
  y = cardTop + cardH + 16;
  text('How the ' + n + ' students are spread across the bands', L, y, 9.5, 'b', C.green);
  const sy = y + 18; let sx = L;
  const bandCol = { 'PLACEMENT READY': C.bandP, STRONG: C.bandS, MODERATE: C.bandM, 'NEEDS WORK': C.bandNW };
  I.bandCounts.slice().reverse().forEach((b) => {
    const w = CW * b.n / n; if (!w) return;
    rect(sx, sy, w, 22, bandCol[b.band]);
    if (w > 40) text(b.n + ' \u00B7 ' + pc(b.pct), sx + w / 2, sy + 7, 7.4, 'b', C.green, { align: 'center' });
    sx += w;
  });
  let lx = L; const ly = sy + 30;
  I.bandCounts.slice().reverse().forEach((b) => { rect(lx, ly + 1, 8, 8, bandCol[b.band], { r: 2 }); const t = b.title + ' ' + b.n; text(t, lx + 12, ly, 7.2, 'r', C.body); lx += width(t, 'r', 7.2) + 30; });
  y = ly + 22;
  const tiles = [[String(n), 'Students'], [one(I.crs.median), 'Median CRS'], [pc(I.bandCounts[0].pct + I.bandCounts[1].pct), 'Strong or above'], [pc(I.bandCounts[3].pct), 'Need foundational work']];
  const tw = (CW - 3 * 8) / 4;
  tiles.forEach((t, i) => { const x = L + i * (tw + 8); rect(x, y, tw, 46, C.white, { r: 6 }); text(t[0], x + tw / 2, y + 8, 16, 'xb', C.green, { align: 'center' }); text(t[1], x + tw / 2, y + 30, 6.8, 'sb', C.muted, { align: 'center' }); });
  y += 60;
  const triW = (CW - 2 * 11) / 3, triH = 112;
  [0, 1, 2].forEach((i) => { const x = L + i * (triW + 11), warm = i === 1; rect(x, y, triW, triH, warm ? C.warm : C.white, { r: 5 }); rect(x, y, 4.5, triH, warm ? C.gold : C.green); });
  const tx = (i) => L + i * (triW + 11) + 13;
  const byC = {}; dims.forEach((d) => { byC[d.code] = d; });
  text('Build on', tx(0), y + 10, 9, 'b', C.green);
  I.strongest.forEach((c, i) => { text(one(byC[c].mean), tx(0), y + 26 + i * 22, 13, 'xb', C.green); para(byC[c].name, tx(0) + 36, y + 29 + i * 22, triW - 56, 8.2, 'sb', C.green); });
  para('The cohort\u2019s strongest dimensions. Use them as anchors in GDs and interviews.', tx(0), y + 76, triW - 22, 7.4, 'r', C.muted, { lh: 1.35 });
  text('Fix first', tx(1), y + 10, 9, 'b', C.green);
  I.byStake.slice(0, 2).forEach((c, i) => { text(one(byC[c].mean), tx(1), y + 26 + i * 22, 13, 'xb', C.goldd); para(byC[c].name, tx(1) + 36, y + 29 + i * 22, triW - 56, 8.2, 'sb', C.green); });
  para('Together they account for ' + pc(byC[I.byStake[0]].gapShare + byC[I.byStake[1]].gapShare) + ' of the cohort\u2019s room for improvement.', tx(1), y + 76, triW - 22, 7.4, 'r', C.muted, { lh: 1.35 });
  text('Most common worry', tx(2), y + 10, 9, 'b', C.green);
  const qh = para('\u201C' + I.worries[0].key + '\u201D', tx(2), y + 26, triW - 22, 9.4, 'sb', C.green, { lh: 1.3 });
  para(I.worries[0].n + ' of ' + n + ' student' + (n === 1 ? '' : 's') + ' (' + pc(I.worries[0].n / n * 100) + ').' + (I.worries[1] ? ' Next: ' + I.worries[1].key.toLowerCase() + ' (' + I.worries[1].n + ').' : ''), tx(2), y + 30 + qh, triW - 22, 7.4, 'r', C.muted, { lh: 1.35 });

  // ================================================================= PAGE 3: DISTRIBUTION + DIMENSION HEALTH
  newPage({ title: 'Distribution and dimension health' });
  y = h1('Distribution and dimension health', 20 * MM);
  y += para('How Career Readiness Scores are spread across the cohort, and how many students sit in each status for every dimension.', L, y, CW * 0.86, 8.8, 'r', C.body) + 10;
  const hx = L, hW = CW * 0.56, hTop = y, hH = 150, maxBin = Math.max(...I.bins.map((b) => b.n)) || 1;
  sh('Career Readiness Score distribution (students per range)', hx, hTop);
  const bwid = (hW - 10) / I.bins.length;
  I.bins.forEach((b, i) => {
    const bh = (hH - 40) * b.n / maxBin, x = hx + i * bwid + 4, base = hTop + hH - 14;
    const col = b.hi <= 54 ? C.bandNW : b.hi <= 74 ? C.bandM : b.hi <= 84 ? C.bandS : C.bandP;
    if (bh > 0) rect(x, base - bh, bwid - 8, bh, col, { r: 2 });
    text(String(b.n), x + (bwid - 8) / 2, base - bh - 11, 8, 'b', C.green, { align: 'center' });
    text(b.label, x + (bwid - 8) / 2, base + 3, 6.8, 'r', C.muted, { align: 'center' });
  });
  hline(hx, hx + hW - 6, hTop + hH - 14, C.line2, 0.8);
  const sx2 = L + hW + 14, sW2 = CW - hW - 14;
  rect(sx2, hTop, sW2, hH, C.white, { r: 6 });
  sh('Spread', sx2 + 12, hTop + 8);
  [['Average score', one(I.crs.mean)], ['Middle student (median)', one(I.crs.median)], ['Middle half of students score between', one(I.crs.p25) + ' \u2013 ' + one(I.crs.p75)], ['Lowest \u2013 highest', one(I.crs.min) + ' \u2013 ' + one(I.crs.max)], ['Typical distance from the average', '\u00B1' + one(I.crs.sd)]]
    .forEach((r2, i) => { text(r2[0], sx2 + 12, hTop + 26 + i * 23, 7.4, 'r', C.muted); text(r2[1], sx2 + 12, hTop + 35 + i * 23, 9.4, 'b', C.green); });
  y = hTop + hH + 20;
  y = h2('Dimension health: share of students in each status', y);
  const cx0 = L + 128, cwid = (CW - 128 - 70) / 4;
  text('Dimension', L + 4, y, 7, 'sb', C.muted);
  ['Strength (75+)', 'Developing (60\u201374)', 'Priority gap (45\u201359)', 'Critical gap (<45)'].forEach((t, i) => text(t, cx0 + i * cwid + cwid / 2, y, 7, 'sb', C.muted, { align: 'center' }));
  text('Average', R - 4, y, 7, 'sb', C.muted, { align: 'right' });
  y += 11;
  dims.forEach((d) => {
    text(d.name, L + 4, y + 4, 8.4, 'sb', C.green);
    d.statusCounts.forEach((s, i) => {
      const cols2 = [hex('#2E8B6F'), hex('#8FB3A4'), hex('#E8C99A'), hex('#D99B7A')];
      rect(cx0 + i * cwid + 2, y, cwid - 4, 17, cols2[i], { r: 3, opacity: s.n ? Math.min(1, 0.25 + s.pct / 70) : 0.12 });
      text(s.n + ' \u00B7 ' + pc(s.pct), cx0 + i * cwid + cwid / 2, y + 5, 7.4, 'b', i === 0 && s.pct > 35 ? C.white : C.green, { align: 'center' });
    });
    text(one(d.mean), R - 4, y + 4, 8.6, 'b', d.display < 60 ? C.goldd : C.green, { align: 'right' });
    y += 21;
  });
  y += 10;
  y = h2('Spread within each dimension', y);
  y += para('Line = lowest to highest student; box = middle half of the cohort; tick = median; dot = average.', L, y, CW, 7.4, 'r', C.muted) + 6;
  const px0 = L + 128, pW = CW - 128 - 40;
  dims.forEach((d) => {
    const cy3 = y + 6, X = (v) => px0 + pW * v / 100;
    text(d.name, L + 4, y + 1, 8.4, 'sb', C.green);
    page.drawLine({ start: { x: X(d.min), y: H - cy3 }, end: { x: X(d.max), y: H - cy3 }, thickness: 1, color: hex('#B8C4BD') });
    rect(X(d.p25), cy3 - 5, Math.max(2, X(d.p75) - X(d.p25)), 10, d.display < 60 ? hex('#F1DEC3') : C.tint, { r: 2 });
    page.drawLine({ start: { x: X(d.median), y: H - cy3 + 5 }, end: { x: X(d.median), y: H - cy3 - 5 }, thickness: 1.6, color: C.green });
    page.drawCircle({ x: X(d.mean), y: H - cy3, size: 2.6, color: C.goldd });
    y += 19;
  });
  [0, 25, 50, 75, 100].forEach((t) => { const X = px0 + pW * t / 100; text(String(t), X, y, 6.4, 'r', C.muted, { align: 'center' }); });

  // ================================================================= PAGE 4: FUNNEL + SELF-AWARENESS
  newPage({ title: 'Where the cohort would lose offers' });
  y = h1('Where the cohort would lose offers', 20 * MM);
  y += para('Each recruiter stage blends the dimensions that decide it. Bars show the cohort average; the counts show how many students are on track (70+), worth watching (60\u201369) or at risk (below 60) at each stage.', L, y, CW * 0.9, 8.8, 'r', C.body) + 8;
  I.funnel.forEach((f, i) => {
    page.drawCircle({ x: L + 10, y: H - (y + 19), size: 9.5, color: C.green }); text(String(i + 1), L + 10, y + 15.5, 8, 'b', C.ivory, { align: 'center' });
    text(f.stage, L + 28, y + 2, 9.2, 'b', C.green); text(f.sub, L + 28 + width(typo(f.stage), 'b', 9.2) + 6, y + 3.5, 7.4, 'r', C.muted);
    const bw3 = CW - 28 - 150, col = f.mean >= 70 ? C.green : (f.mean >= 60 ? C.watch : C.gold);
    rect(L + 28, y + 15, bw3, 13, C.track, { r: 2.5 }); const fw = bw3 * Math.min(1, f.mean / 100); rect(L + 28, y + 15, fw, 13, col, { r: 2.5 });
    text(one(f.mean), L + 28 + fw - 5, y + 17.5, 7.6, 'b', C.white, { align: 'right' });
    text(f.mix, L + 28, y + 32, 6.8, 'r', C.muted);
    const segs = [[f.onTrack, C.green, C.ivory, 'On track'], [f.watch, C.tint, C.green, 'Watch'], [f.risk, C.gold, C.deep, 'Risk']];
    let qx = R - 140;
    segs.forEach(([cnt, bg, fg, lab]) => { rect(qx, y + 11, 44, 20, bg, { r: 5 }); text(String(cnt), qx + 22, y + 13, 8.4, 'xb', fg, { align: 'center' }); text(lab, qx + 22, y + 23.5, 5.6, 'b', fg, { align: 'center' }); qx += 47; });
    y += 44; hline(L, R, y - 2, C.line, 0.6);
  });
  y += 8;
  const ws = I.funnel.find((f) => f.stage === I.weakestStage);
  y = callout(pc(ws.risk / n * 100), I.funnelMsg, y, 46) + 16;
  y = h2('How students see themselves vs what we measured', y);
  y += para('Average self-rating (1\u20135 converted to 20\u2013100) against the average measured score. A blind spot is a self-rating more than 15 points above the measured score.', L, y, CW * 0.9, 8.6, 'r', C.body) + 6;
  const plotX = L + 135, plotW = 240;
  page.drawCircle({ x: plotX + 4, y: H - (y + 3), size: 3, color: C.green }); text('Average measured', plotX + 10, y, 7, 'r', C.muted);
  page.drawCircle({ x: plotX + 96, y: H - (y + 3), size: 3, color: C.white, borderColor: C.goldd, borderWidth: 1.4 }); text('Average self-rating', plotX + 102, y, 7, 'r', C.muted);
  text('Blind spots', R, y, 7, 'sb', C.muted, { align: 'right' });
  y += 12;
  dims.forEach((d) => {
    const cy = y + 7, m = plotX + plotW * d.mean / 100, s = plotX + plotW * d.selfMean / 100;
    text(d.name, L, y + 2, 8.6, 'sb', C.green);
    hline(plotX, plotX + plotW, cy, hex('#E4E1D8'), 0.8);
    page.drawLine({ start: { x: Math.min(m, s), y: H - cy }, end: { x: Math.max(m, s), y: H - cy }, thickness: 2.6, color: d.gapMean > 15 ? C.gold : hex('#B8C4BD') });
    page.drawCircle({ x: s, y: H - cy, size: 4.2, color: C.white, borderColor: C.goldd, borderWidth: 1.6 }); page.drawCircle({ x: m, y: H - cy, size: 4.2, color: C.green });
    text((d.gapMean >= 0 ? '+' : '\u2212') + Math.abs(d.gapMean).toFixed(0), plotX + plotW + 30, y + 2, 8.4, 'b', d.gapMean > 15 ? C.goldd : C.muted, { align: 'right' });
    text(d.blind + ' of ' + n + ' (' + pc(d.blind / n * 100) + ')', R, y + 2, 8.2, 'sb', d.blind / n > 0.4 ? C.goldd : C.green, { align: 'right' });
    y += 17;
  });
  [0, 25, 50, 75, 100].forEach((t) => text(String(t), plotX + plotW * t / 100, y - 1, 6.4, 'r', C.muted, { align: 'center' }));
  y += 16;
  const relTxt = I.reliability.map((r2) => r2.level + ' ' + r2.n).join(' \u00B7 ');
  const lowN = I.reliability[2].n, medN = I.reliability[1].n;
  rect(L, y, CW, 50, C.white, { r: 6 }); rect(L, y, 4.5, 50, C.gold);
  text('Self-report reliability across the cohort: ' + relTxt, L + 14, y + 9, 8.6, 'b', C.green);
  para((medN + lowN) + ' students ticked at least one item that does not exist (over-claiming check). ' + lowN + ' ticked two or more, so their self-reported points were halved. Treat count-band and checklist answers from these students with care.', L + 14, y + 23, CW - 28, 7.8, 'r', C.body, { lh: 1.35 });

  // ================================================================= PAGE 5: EVIDENCE AREAS
  newPage({ title: 'Evidence areas' });
  y = h1('What drives the cohort\u2019s scores', 20 * MM);
  y += para('Every dimension is built from evidence areas. Each bar shows the share of available points the cohort earned in that area (all selected students pooled). Gold bars are below 60%.', L, y, CW * 0.9, 8.8, 'r', C.body) + 8;
  const colW2 = (CW - 20) / 2;
  const left = ['RP', 'CM', 'BK', 'GD'], right = ['CS', 'PI', 'RR'];
  const drawCol = (codes, x0, y0) => {
    let yy = y0;
    codes.forEach((c) => {
      const d = byC[c];
      text(d.name, x0, yy, 9.2, 'b', C.green); text('average ' + one(d.mean), x0 + colW2, yy + 1, 7.4, 'sb', d.display < 60 ? C.goldd : C.muted, { align: 'right' });
      yy += 14;
      d.groups.forEach((g) => {
        const lh2 = para(g.label, x0 + 4, yy, colW2 - 92, 7.6, 'r', C.char, { lh: 1.25 });
        bar(x0 + colW2 - 82, yy + 2.5, 52, 5, g.pct / 100, g.pct < 60 ? C.gold : C.green);
        text(pc(g.pct), x0 + colW2, yy, 7.6, 'b', g.pct < 60 ? C.goldd : C.green, { align: 'right' });
        yy += Math.max(12, lh2 + 3);
      });
      yy += 8;
    });
    return yy;
  };
  const yl = drawCol(left, L, y), yr = drawCol(right, L + colW2 + 20, y);
  y = Math.max(yl, yr) + 4;
  rect(L, y, CW, 20 + 5 * 15 + 10, C.white, { r: 7 });
  sh('Ten weakest evidence areas across the cohort', L + 14, y + 8);
  I.weakAreas.forEach((a, i) => {
    const x = L + 14 + (i < 5 ? 0 : (CW - 28) / 2), yy = y + 24 + (i % 5) * 15;
    text((i + 1) + '.', x, yy, 7.8, 'b', C.goldd);
    text(a.label + '  (' + byC[a.dim].name + ')', x + 14, yy, 7.8, 'r', C.char);
    text(pc(a.pct), x + (CW - 28) / 2 - 12, yy, 7.8, 'b', C.goldd, { align: 'right' });
  });

  // ================================================================= PAGE 6: ROLES + SEGMENTS
  newPage({ title: 'Role families and segments' });
  y = h1('Role families and segments', 20 * MM);
  y = h2('By primary target role family', y);
  const fx0 = L + 250, fcw = (R - fx0) / 5, fcol = (i) => fx0 + fcw * (i + 0.5);
  const fc = { fam: L + 4, n: fcol(0), crs: fcol(1), rr: fcol(2), pi: fcol(3), rk: fcol(4) };
  text('Role family', fc.fam, y, 6.8, 'sb', C.muted); text('Students', fc.n, y, 6.8, 'sb', C.muted, { align: 'center' }); text('Avg CRS', fc.crs, y, 6.8, 'sb', C.muted, { align: 'center' });
  text('Role Readiness', fc.rr, y, 6.8, 'sb', C.muted, { align: 'center' }); text('Interview', fc.pi, y, 6.8, 'sb', C.muted, { align: 'center' }); text('Role quiz', fc.rk, y, 6.8, 'sb', C.muted, { align: 'center' });
  y += 10; hline(L, R, y, C.line2, 0.8);
  I.byFamily.forEach((f) => {
    text(f.label, fc.fam, y + 4, 8, 'sb', C.green); text(String(f.n), fc.n, y + 4, 8, 'r', C.char, { align: 'center' });
    text(one(f.crs), fc.crs, y + 4, 8, 'b', C.green, { align: 'center' }); text(one(f.rr), fc.rr, y + 4, 8, 'r', f.rr < 60 ? C.goldd : C.char, { align: 'center' });
    text(one(f.pi), fc.pi, y + 4, 8, 'r', f.pi < 60 ? C.goldd : C.char, { align: 'center' }); text(pc(f.roleKnow), fc.rk, y + 4, 8, 'r', f.roleKnow < 60 ? C.goldd : C.char, { align: 'center' });
    y += 15; hline(L, R, y, C.line, 0.5);
  });
  y += 4; y += para('Families with fewer than 5 students are indicative only.', L, y, CW, 7, 'r', C.muted) + 12;
  y = h2('Recruiter lens: the competencies selection rounds test', y);
  const lc = { comp: L + 4, where: L + 212, avg: L + 342, b60: R - 42 };
  text('Competency', lc.comp, y, 6.8, 'sb', C.muted); text('Where it is tested', lc.where, y, 6.8, 'sb', C.muted, { align: 'center' }); text('Cohort average', lc.avg, y, 6.8, 'sb', C.muted, { align: 'center' }); text('Students below 60%', lc.b60, y, 6.8, 'sb', C.muted, { align: 'center' });
  y += 10; hline(L, R, y, C.line2, 0.8);
  I.lens.forEach((r2) => {
    text(r2.comp, lc.comp, y + 5, 8, 'b', C.green); text(r2.where, lc.where, y + 5, 7.6, 'r', C.muted, { align: 'center' });
    const pctTxt = pc(r2.mean), pw2 = width(pctTxt, 'b', 8), chipW = width(typo(r2.label), 'b', 6.6) + 4.2 * MM / 1.4 * 2;
    const gx0 = lc.avg - (52 + 6 + pw2 + 6 + chipW) / 2;
    bar(gx0, y + 7, 52, 4.5, r2.mean / 100, r2.mean < 60 ? C.gold : C.green);
    text(pctTxt, gx0 + 58, y + 5, 8, 'b', C.green);
    chip(r2.label, gx0 + 64 + pw2, y + 3.5, r2.label === 'Strong' ? 'cs' : (r2.label === 'Developing' ? 'cd' : 'cg'));
    text(r2.below60 + ' of ' + n, lc.b60, y + 5, 8, 'r', C.char, { align: 'center' });
    y += 19; hline(L, R, y, C.line, 0.5);
  });
  y += 14;
  const half = (CW - 16) / 2;
  const segTop = y;
  sh('By work experience', L, y); let yy = y + 13;
  const sgN = L + half - 95, sgC = L + half - 30;
  text('Experience', L + 4, yy, 6.8, 'sb', C.muted); text('Students', sgN, yy, 6.8, 'sb', C.muted, { align: 'center' }); text('Avg CRS', sgC, yy, 6.8, 'sb', C.muted, { align: 'center' }); yy += 10;
  I.byWorkex.forEach((s) => { text(s.key, L + 4, yy + 3, 8, 'r', C.char); text(String(s.n), sgN, yy + 3, 8, 'r', C.char, { align: 'center' }); text(one(s.crs), sgC, yy + 3, 8, 'b', C.green, { align: 'center' }); yy += 14; hline(L, L + half, yy, C.line, 0.5); });
  yy += 10; sh('By stage', L, yy); yy += 13;
  text('Stage', L + 4, yy, 6.8, 'sb', C.muted); text('Students', sgN, yy, 6.8, 'sb', C.muted, { align: 'center' }); text('Avg CRS', sgC, yy, 6.8, 'sb', C.muted, { align: 'center' }); yy += 10;
  I.byStage.forEach((s) => { text(s.key, L + 4, yy + 3, 8, 'r', C.char); text(String(s.n), sgN, yy + 3, 8, 'r', C.char, { align: 'center' }); text(one(s.crs), sgC, yy + 3, 8, 'b', C.green, { align: 'center' }); yy += 14; hline(L, L + half, yy, C.line, 0.5); });
  const rx0 = L + half + 16; let ry = segTop;
  sh('Most-targeted industries', rx0, ry); ry += 13;
  const inC = rx0 + half - 24;
  text('Industry', rx0 + 4, ry, 6.8, 'sb', C.muted); text('Students', inC, ry, 6.8, 'sb', C.muted, { align: 'center' }); ry += 10;
  I.industries.forEach((s) => { const top0 = ry; ry += para(s.key, rx0 + 4, ry + 2, half - 64, 7.8, 'r', C.char, { lh: 1.25 }) + 2; text(String(s.n), inC, top0 + 2, 8, 'b', C.green, { align: 'center' }); hline(rx0, rx0 + half, ry + 1, C.line, 0.5); ry += 3; });

  // ================================================================= PAGE 7: STUDENTS
  newPage({ title: 'Students' });
  y = h1('Students who need support first', 20 * MM);
  y += para('The students below meet at least one of these criteria: ' + I.support.criteria + '. Start support with them.', L, y, CW * 0.92, 8.6, 'r', C.body) + 8;
  const sc = { nm: L + 4, fam: L + 128, crs: L + 252, band: L + 260, weak: L + 330, fi: L + 458, rel: R - 4 };
  const thead = () => { text('Student', sc.nm, y, 6.8, 'sb', C.muted); text('Primary', sc.fam, y, 6.8, 'sb', C.muted); text('CRS', sc.crs, y, 6.8, 'sb', C.muted, { align: 'right' }); text('Band', sc.band, y, 6.8, 'sb', C.muted);
    text('Weakest dimension', sc.weak, y, 6.8, 'sb', C.muted); text('Final interview', sc.fi, y, 6.8, 'sb', C.muted, { align: 'right' }); text('Reliability', sc.rel, y, 6.8, 'sb', C.muted, { align: 'right' }); y += 10; hline(L, R, y, C.line2, 0.8); };
  if (I.support.named.length) thead();
  else { y += para('No listed students meet these criteria.', L, y, CW, 8.4, 'sb', C.green) + 6; }
  I.support.named.forEach((s) => {
    if (y > H - 16 * MM - 30) { newPage({ title: 'Students' }); y = 20 * MM; thead(); }
    text(s.name, sc.nm, y + 4, 8, 'sb', C.green); text(s.primary, sc.fam, y + 4, 7.8, 'r', C.char); text(String(s.crs), sc.crs, y + 4, 8, 'b', s.crs < 55 ? C.goldd : C.green, { align: 'right' });
    chip(s.band.charAt(0) + s.band.slice(1).toLowerCase(), sc.band, y + 2.5, s.band === 'NEEDS WORK' ? 'cg' : 'cm', 6);
    text(s.weakest, sc.weak, y + 4, 7.8, 'r', C.char); text(one(s.finalInterview), sc.fi, y + 4, 8, 'r', s.finalInterview < 60 ? C.goldd : C.char, { align: 'right' });
    text(s.reliability, sc.rel, y + 4, 7.8, 'r', s.reliability === 'High' ? C.char : C.goldd, { align: 'right' });
    y += 15; hline(L, R, y, C.line, 0.5);
  });

  y += 14;
  if (y > H - 16 * MM - 120) { newPage({ title: 'Students' }); y = 20 * MM; }
  y = h2('Strong and placement-ready students (CRS 75+)', y);
  y += para('Students with a Career Readiness Score\u2122 of 75 or more. Consider them as peer mentors for GD and interview practice, with their agreement.', L, y, CW, 8.4, 'r', C.body) + 6;
  if (!I.ready.named.length) { y += para('No listed students have a Career Readiness Score\u2122 of 75 or more yet.', L, y, CW, 8.4, 'sb', C.green) + 6; }
  I.ready.named.forEach((s) => { if (y > H - 16 * MM - 24) { newPage({ title: 'Students' }); y = 20 * MM; } text(s.name, L + 4, y + 2, 8.2, 'sb', C.green); text(s.primary, sc.fam, y + 2, 7.8, 'r', C.char); text(String(s.crs), sc.crs, y + 2, 8.2, 'b', C.green, { align: 'right' }); text('Weakest dimension: ' + s.weakest, sc.weak, y + 2, 7.8, 'r', C.muted); y += 14; hline(L, R, y, C.line, 0.5); });


  // ================================================================= PAGE 8: ACTION PLAN
  newPage({ title: 'Institutional action plan' });
  y = h1('Institutional action plan', 20 * MM);
  y += para('Priorities are ordered by how much each area holds back the cohort\u2019s overall score. The percentages show how much the cohort\u2019s average score would rise if every student reached a good level (75 out of 100) in that area. This is simple arithmetic on current scores, not a prediction.', L, y, CW * 0.92, 8.6, 'r', C.body) + 10;
  I.priorities.forEach((p, i) => {
    const bodyW = CW - 46 - 150;
    const hh = Math.max(96, 30 + para(p.action.how, 0, 0, bodyW, 8, 'r', C.body, { measure: true }) + 42);
    rect(L, y, CW, hh, C.white, { r: 7 }); rect(L, y, 4.5, hh, i === 0 ? C.gold : C.green);
    page.drawCircle({ x: L + 24, y: H - (y + 22), size: 11, color: C.gold }); text(String(i + 1), L + 24, y + 17.5, 9.5, 'xb', C.deep, { align: 'center' });
    text(p.name + ': ' + p.action.what, L + 44, y + 11, 10, 'b', C.green);
    const ah = para(p.action.how, L + 44, y + 28, bodyW, 8, 'r', C.body);
    text('Format: ' + p.action.format, L + 44, y + 32 + ah, 7.4, 'sb', C.goldd);
    text('Weakest evidence area: ' + p.weakest.label + ' (' + pc(p.weakest.pct) + ' of points earned)', L + 44, y + 45 + ah, 7.4, 'sb', C.muted);
    const mx = R - 140;
    [['Cohort average', one(p.mean) + ' / 100'], ['Students below 60', p.studentsBelow60 + ' of ' + n], ['Share of room for improvement', pc1(p.gapShare)], ['Overall score would rise by', '+' + pc1(p.upliftPct)]]
      .forEach((m, j) => { text(m[0], mx, y + 9 + j * 20, 6.3, 'r', C.muted); text(m[1], mx, y + 17 + j * 20, 9, 'b', j === 3 ? C.goldd : C.green); });
    y += hh + 10;
  });
  y += 2;
  y = h2('What would move the cohort average', y);
  const simRows = dims.filter((d) => d.gainTo75 > 0.0001).sort((a, b) => b.gainTo75 - a.gainTo75);
  const tx0 = L + 170, tcw = (R - tx0) / 3;
  const tc = { avg: tx0 + tcw * 0.5, share: tx0 + tcw * 1.5, rise: tx0 + tcw * 2.5 };
  text('If every student reached 75 in', L + 4, y, 6.8, 'sb', C.muted); text('Cohort average now', tc.avg, y, 6.8, 'sb', C.muted, { align: 'center' });
  text('Share of room for improvement', tc.share, y, 6.8, 'sb', C.muted, { align: 'center' }); text('Overall score would rise by', tc.rise, y, 6.8, 'sb', C.muted, { align: 'center' });
  y += 10; hline(L, R, y, C.line2, 0.8);
  simRows.forEach((d) => { text(d.name, L + 4, y + 4, 8.2, 'sb', C.green); text(one(d.mean), tc.avg, y + 4, 8.2, 'r', C.char, { align: 'center' }); text(pc1(d.gapShare), tc.share, y + 4, 8.2, 'r', C.char, { align: 'center' }); text('+' + pc1(d.upliftPct), tc.rise, y + 4, 8.2, 'b', C.goldd, { align: 'center' }); y += 15; hline(L, R, y, C.line, 0.5); });
  rect(L, y, CW, 16, C.soft); hline(L, R, y, C.green, 0.8);
  text('All seven dimensions', L + 4, y + 4, 8.2, 'b', C.green); text(one(I.crs.mean), tc.avg, y + 4, 8.2, 'b', C.green, { align: 'center' });
  text(pc1(simRows.reduce((a, d) => a + d.gapShare, 0)), tc.share, y + 4, 8.2, 'b', C.green, { align: 'center' }); text('+' + pc1(I.allUpliftPct), tc.rise, y + 4, 8.2, 'b', C.goldd, { align: 'center' }); y += 16;
  y += 10;
  y = callout('+' + pc1(I.allUpliftPct), '**If every student reached 75 in every dimension,** the cohort\u2019s average score would rise by ' + pc1(I.allUpliftPct) + ' (from ' + one(I.crs.mean) + ' to ' + one(I.crs.mean + I.allGain) + ' out of 100). The first two priorities alone would lift it by ' + pc1(I.priorities[0].upliftPct + I.priorities[1].upliftPct) + '.', y, 46);

  // ================================================================= PAGE 9: ABOUT
  newPage({ title: 'About this report' });
  y = h1('About this report', 20 * MM);
  const mcw = (CW - 8 * MM) / 2; let ay = y + 4;
  const blocks = [
    ['What is included', 'This report combines ' + n + ' individual Career Readiness Score\u2122 reports that My Career Company selected for ' + I.meta.institution + ' (' + I.meta.cohort + '), assessed ' + range + '. Selection is made in the co-founders\u2019 Report Repository, where reports typed with different college names are first assigned to one official name. Only the selected reports are counted.'],
    ['How the numbers are calculated', 'Cohort averages are the mean of each student\u2019s score (CRS and the seven dimensions use the same weights as the individual report). Evidence areas pool the points earned by all selected students against the points available. Funnel stages, statuses, blind spots and the recruiter lens use the same rules as the individual report, counted per student. "Share of room for improvement" is each dimension\u2019s part of the gap between the cohort average and 100 (the seven shares add up to 100%). "Overall score would rise by" is the percentage rise in the cohort average if every student reached 75 in that dimension: arithmetic on current scores, not a prediction.'],
    ['What it can and cannot tell you', 'Interview, GD and communication results measure judgement about effective behaviour plus self-reported practice, not observed performance. Resume & Profile is about half self-reported. Each dimension in the 30-minute form rests on a few questions, so read individual results as a guide; cohort averages are more stable. Groups of fewer than 5 students are indicative only.']];
  blocks.forEach((b) => { ay = h2(b[0], ay); ay += para(b[1], L, ay, mcw, 8.2, 'r', C.body) + 12; });
  const bx = L + mcw + 8 * MM; let byy = h2('Privacy', y + 4, bx);
  byy += para('Individual reports are never shared with recruiters. Data is processed under the DPDP Act 2023.', bx, byy, mcw, 8.2, 'r', C.body) + 12;
  byy = h2('Bands and statuses', byy, bx);
  [['85\u2013100', 'Placement Ready'], ['75\u201384', 'Strong'], ['55\u201374', 'Moderate'], ['0\u201354', 'Needs Work']].forEach((r2) => { text(r2[0], bx + 42, byy + 3, 7.8, 'b', C.green, { align: 'right' }); text(r2[1], bx + 50, byy + 3, 7.8, 'b', C.green); byy += 15; hline(bx, bx + mcw, byy, C.line, 0.6); });
  byy += 6;
  [['75\u2013100', 'Strength'], ['60\u201374', 'Developing'], ['45\u201359', 'Priority Gap'], ['0\u201344', 'Critical Gap']].forEach((r2) => { text(r2[0], bx + 42, byy + 3, 7.8, 'b', C.green, { align: 'right' }); text(r2[1], bx + 50, byy + 3, 7.8, 'b', C.green); byy += 15; hline(bx, bx + mcw, byy, C.line, 0.6); });
  byy += 12; byy = h2('What this report is, and is not', byy, bx);
  para('A snapshot of the selected students\u2019 readiness, designed to help the institute plan support. It is not a prediction or guarantee of placement outcomes. My Career Company works alongside the institute\u2019s placement team; it does not replace it.', bx, byy, mcw, 8.2, 'r', C.body);
  if (opts.sample) { const sy3 = H - 18 * MM - 140; rect(L, sy3, CW, 38, C.warm, { r: 6 }); rect(L, sy3, 4.5, 38, C.gold); para('**Sample report.** The institution and all 48 students are fictional. Their answers were simulated and then scored by the real Career Readiness Score\u2122 engine, so every figure follows the same rules as a real report.', L + 14, sy3 + 8, CW - 28, 8, 'r', C.body); }
  const cy0 = H - 18 * MM - 92;
  rect(L, cy0, CW, 92, C.green, { r: 8 });
  const lw2 = 30 * MM, lh2 = lw2 * ASSETS.logoFullSize[1] / ASSETS.logoFullSize[0];
  page.drawImage(logoFull, { x: L + 18, y: H - cy0 - 46 - lh2 / 2, width: lw2, height: lh2 });
  text('Questions about this report?', L + 18 + lw2 + 20, cy0 + 16, 11, 'b', C.gold);
  para('Write to support@mycareercompany.com. To discuss support for your students, our team will walk your placement committee through the findings.', L + 18 + lw2 + 20, cy0 + 34, CW - lw2 - 56, 8.2, 'r', C.lightTxt);
  text('www.mycareercompany.com \u00B7 +91 8145295101', L + 18 + lw2 + 20, cy0 + 66, 8.2, 'sb', C.ivory);

  footers();
  if (opts.stats) opts.stats.pages = pages.map((p) => ({ title: p.__title, cover: p.__cover, maxBottom: p.__maxBottom || 0, limit: H - 16 * MM + 2 }));
  return await doc.save({ useObjectStreams: true });
}
