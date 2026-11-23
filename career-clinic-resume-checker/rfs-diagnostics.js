
/* ===== My Career Company · Resume Fit Score v3.3 · ATS diagnostics (browser side) =================================
 * This file only reads the uploaded file locally (PDF text positions, DOCX XML) and draws the ATS / LinkedIn panels.
 * The ATS score, the optimizer suggestions and the LinkedIn score are calculated on the server (see rfs-client.js):
 * the browser sends the extracted resume text plus a small summary of the file layout, and receives the finished report.
 * A LinkedIn URL is never opened (LinkedIn's User Agreement prohibits scraping); it is only checked for a custom slug.
 * ========================================================================================================== */
(function (root) {
  'use strict';
  var VERSION = 'ats-1.0.0';
  var doc = root.document;

  /* ---------------------------------------------------------------- 1. Column-aware PDF text (fixes scrambled two-column resumes) */
  function normItems(items) {
    var out = [];
    (items || []).forEach(function (it) {
      if (!it || typeof it.str !== 'string') return;
      var tr = it.transform || [1, 0, 0, 1, 0, 0], h = Math.abs(tr[3]) || Math.abs(tr[0]) || 10;
      if (!it.str.trim()) return;
      out.push({ s: it.str, x: tr[4], y: tr[5], w: it.width || it.str.length * h * 0.5, h: h, font: it.fontName || '' });
    });
    return out;
  }
  function groupRows(its) {
    var sorted = its.slice().sort(function (a, b) { return (b.y - a.y) || (a.x - b.x); }), rows = [];
    sorted.forEach(function (it) {
      var r = rows.length ? rows[rows.length - 1] : null;
      if (r && Math.abs(r.y - it.y) <= Math.max(2, 0.45 * Math.min(r.h, it.h))) r.items.push(it);
      else rows.push({ y: it.y, h: it.h, items: [it] });
    });
    rows.forEach(function (r) { r.items.sort(function (a, b) { return a.x - b.x; }); });
    return rows;
  }
  function rowText(r) {
    var t = '', last = null;
    r.items.forEach(function (it) {
      if (last) { var gap = it.x - (last.x + last.w); if (gap > 0.18 * it.h && !/\s$/.test(t) && !/^\s/.test(it.s)) t += ' '; }
      t += it.s; last = it;
    });
    return t.replace(/\s+$/, '');
  }
  // A two-column page has a vertical gutter: most rows that have text on both sides of it show a wide gap there.
  function findGutter(its, W) {
    if (its.length < 16) return null;
    var minX = Infinity, maxX = -Infinity;
    its.forEach(function (i) { minX = Math.min(minX, i.x); maxX = Math.max(maxX, i.x + i.w); });
    W = W || maxX; var span = maxX - minX; if (span < 200) return null;
    var rows = groupRows(its), totalChars = its.reduce(function (a, i) { return a + i.s.length; }, 0), best = null;
    for (var f = 0.22; f <= 0.72; f += 0.01) {
      var g = minX + f * span, two = 0, good = 0, crossing = 0, crossRows = 0, lc = 0, rc = 0, lRows = 0, rRows = 0;
      rows.forEach(function (r) {
        var L = r.items.filter(function (i) { return i.x + i.w <= g + 1; }), Rr = r.items.filter(function (i) { return i.x >= g - 1; });
        var X = r.items.filter(function (i) { return i.x < g - 1 && i.x + i.w > g + 1; });
        crossing += X.length; if (X.length) crossRows++; L.forEach(function (i) { lc += i.s.length; }); Rr.forEach(function (i) { rc += i.s.length; });
        if (L.length) lRows++; if (Rr.length) rRows++;
        if (L.length && Rr.length && !X.length) { two++; var gap = Rr[0].x - Math.max.apply(null, L.map(function (i) { return i.x + i.w; })); if (gap >= Math.max(10, 0.8 * r.h)) good++; }
      });
      // a real gutter is crossed by (almost) no row; long single-column lines cross it
      var ok = crossing / its.length < 0.04 && crossRows <= Math.max(1, 0.08 * rRows) && lRows >= 6 && rRows >= 6 && lc / totalChars >= 0.12 && rc / totalChars >= 0.25 && (two === 0 || good / two >= 0.85);
      if (ok) { var sc = Math.min(lRows, rRows) - crossing * 3; if (!best || sc > best.sc) best = { g: g, sc: sc, f: f }; }
    }
    return best ? best.g : null;
  }
  function pageText(items, pageWidth) {
    var its = normItems(items); if (!its.length) return '';
    var g = findGutter(its, pageWidth);
    var toText = function (arr) { return groupRows(arr).map(rowText).join('\n'); };
    if (g === null) return toText(its);
    return toText(its.filter(function (i) { return i.x + i.w <= g + 1; })) + '\n' + toText(its.filter(function (i) { return i.x + i.w > g + 1; }));
  }

  /* ---------------------------------------------------------------- 2. Tiny zip reader for .docx (uses the browser's DecompressionStream) */
  async function inflateRaw(u8) {
    if (typeof DecompressionStream === 'undefined') throw new Error('no DecompressionStream');
    var ds = new DecompressionStream('deflate-raw'), w = ds.writable.getWriter(); w.write(u8); w.close();
    var buf = await new Response(ds.readable).arrayBuffer(); return new Uint8Array(buf);
  }
  async function unzip(arrayBuffer) {
    var u8 = new Uint8Array(arrayBuffer), dv = new DataView(arrayBuffer), eocd = -1;
    for (var i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('not a zip');
    var n = dv.getUint16(eocd + 10, true), off = dv.getUint32(eocd + 16, true), entries = {};
    for (var k = 0; k < n; k++) {
      if (dv.getUint32(off, true) !== 0x02014b50) break;
      var method = dv.getUint16(off + 10, true), csize = dv.getUint32(off + 20, true), nl = dv.getUint16(off + 28, true), el = dv.getUint16(off + 30, true), cl = dv.getUint16(off + 32, true), lho = dv.getUint32(off + 42, true);
      var name = new TextDecoder().decode(u8.subarray(off + 46, off + 46 + nl));
      entries[name] = { method: method, csize: csize, lho: lho };
      off += 46 + nl + el + cl;
    }
    return {
      names: Object.keys(entries),
      text: async function (name) {
        var e = entries[name]; if (!e) return null;
        var lnl = dv.getUint16(e.lho + 26, true), lel = dv.getUint16(e.lho + 28, true), start = e.lho + 30 + lnl + lel;
        var data = u8.subarray(start, start + e.csize);
        var out = e.method === 0 ? data : await inflateRaw(data);
        return new TextDecoder().decode(out);
      }
    };
  }

  /* ---------------------------------------------------------------- 3. File-level analysis (layout facts the plain text cannot show) */
  var SAFE_FONTS = /(calibri|carlito|arial|helvetica|liberation|georgia|cambria|caladea|times|garamond|palatino|book ?antiqua|tahoma|verdana|aptos|segoe|trebuchet|roboto|open ?sans|lato|source ?sans|noto|dejavu|gill ?sans|century|franklin|symbol|wingdings)/i;
  var EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/, PHONE_RE = /(\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b|\+\d{1,3}[\s-]?\d{3,4}[\s-]?\d{3,4}[\s-]?\d{3,4}/;
  async function analyseFile(file) {
    var info = { name: file.name, sizeMB: file.size / 1048576, kind: /\.pdf$/i.test(file.name) ? 'pdf' : /\.docx$/i.test(file.name) ? 'docx' : /\.doc$/i.test(file.name) ? 'doc' : 'other', checked: [] };
    var buf = await file.arrayBuffer();
    try {
      if (info.kind === 'pdf' && root.pdfjsLib) {
        var pdf = await root.pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
        info.pages = pdf.numPages; info.chars = 0; info.multiColumnPages = 0; info.tableRows = 0; info.privateUse = 0; info.fonts = {}; info.links = [];
        var bandOnlyContact = true, anyContact = false, allText = '';
        for (var p = 1; p <= Math.min(pdf.numPages, 4); p++) {
          var page = await pdf.getPage(p), tc = await page.getTextContent(), view = page.view, W = view[2] - view[0], H = view[3] - view[1];
          var its = normItems(tc.items), txt = pageText(tc.items, W); allText += txt + '\n';
          info.chars += its.reduce(function (a, i) { return a + i.s.length; }, 0);
          if (findGutter(its, W) !== null) info.multiColumnPages++;
          its.forEach(function (i) {
            info.privateUse += (i.s.match(/[\uE000-\uF8FF]/g) || []).length;
            var st = tc.styles && tc.styles[i.font], fam = ((st && st.fontFamily) || '') + ' ' + i.font;
            info.fonts[fam.replace(/^[A-Z]{6}\+/, '').trim()] = 1;
            if (EMAIL_RE.test(i.s) || PHONE_RE.test(i.s)) { anyContact = true; var yRel = (i.y - view[1]) / H; if (yRel > 0.07 && yRel < 0.93) bandOnlyContact = false; }
          });
          // table-like rows: 3+ separate text blocks with wide gaps, repeated on several consecutive rows
          var rows = groupRows(its), run = 0;
          rows.forEach(function (r) {
            var blocks = 1; for (var b = 1; b < r.items.length; b++) if (r.items[b].x - (r.items[b - 1].x + r.items[b - 1].w) > 18) blocks++;
            run = blocks >= 3 ? run + 1 : 0; if (run >= 3) info.tableRows++;
          });
          try { (await page.getAnnotations()).forEach(function (a) { if (a.subtype === 'Link' && a.url) info.links.push(a.url); }); } catch (e) { /* ignore */ }
        }
        info.headerFooterContact = anyContact && bandOnlyContact;
        info.imageOnly = info.chars / Math.max(1, Math.min(pdf.numPages, 4)) < 200;
        info.hiddenLinks = info.links.filter(function (u) { var core = u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''); return core.length > 6 && allText.indexOf(core.split('?')[0]) < 0 && !/^mailto:|^tel:/.test(u); });
        info.unsafeFonts = Object.keys(info.fonts).filter(function (f) { return f && !SAFE_FONTS.test(f) && !/^g_d\d|^f\d+$|^t\d+$/i.test(f); });
        info.checked = ['layout', 'columns', 'tables', 'header/footer', 'fonts', 'icons', 'links', 'scanned'];
      } else if (info.kind === 'docx') {
        var z = await unzip(buf), xml = (await z.text('word/document.xml')) || '';
        info.docxTables = (xml.match(/<w:tbl>|<w:tbl /g) || []).length;
        info.textBoxes = (xml.match(/<w:txbxContent|<wps:txbx|<v:textbox/g) || []).length;
        var cols = xml.match(/<w:cols [^>]*w:num="(\d+)"/g) || []; info.columns = cols.some(function (c) { return +/w:num="(\d+)"/.exec(c)[1] > 1; });
        info.images = (xml.match(/<w:drawing|<w:pict/g) || []).length + z.names.filter(function (n) { return /^word\/media\//.test(n); }).length;
        var hf = '';
        for (var j = 0; j < z.names.length; j++) if (/^word\/(header|footer)\d*\.xml$/.test(z.names[j])) hf += ' ' + ((await z.text(z.names[j])) || '').replace(/<w:instrText[^>]*>[\s\S]*?<\/w:instrText>/g, '').replace(/<[^>]+>/g, ' ');
        var bodyText = xml.replace(/<[^>]+>/g, ' ');
        info.headerFooterContact = (EMAIL_RE.test(hf) || PHONE_RE.test(hf)) && !(EMAIL_RE.test(bodyText) && PHONE_RE.test(bodyText));
        info.headerFooterText = hf.replace(/\s+/g, ' ').trim().slice(0, 120);
        var fonts = {}; (xml.match(/w:ascii="([^"]+)"/g) || []).forEach(function (m) { fonts[/"([^"]+)"/.exec(m)[1]] = 1; });
        info.fonts = fonts; info.unsafeFonts = Object.keys(fonts).filter(function (f) { return !SAFE_FONTS.test(f); });
        info.checked = ['tables', 'text boxes', 'columns', 'header/footer', 'images', 'fonts'];
      }
    } catch (e) { info.error = String(e && e.message || e); }
    return info;
  }

  /* ---------------------------------------------------------------- 4. Text-level checks */
  /* ---------------------------------------------------------------- 6. Static guides */
  var COMMON_MISTAKES = [
    ['Scanned or image-only PDF (incl. many Canva exports)', 'No text layer: nothing can be read.', 'Export a text-based PDF from Word/Google Docs.', 'ATS vendor documented'],
    ['Two-column or sidebar layouts', 'Text is read across columns and mixed up.', 'Use one column.', 'ATS vendor documented'],
    ['Tables and grids', 'Cells are read out of order or dropped.', 'Use plain lines and bullets.', 'ATS vendor documented'],
    ['Text boxes and shapes', 'Content is skipped or moved.', 'Keep all text in the body.', 'ATS vendor documented'],
    ['Contact details in the header/footer', 'Many ATS skip headers and footers.', 'Put contact details in the first lines of the body.', 'ATS vendor documented'],
    ['Images, icons, logos, skill bars, charts', 'Graphics are unreadable; icon fonts become junk characters.', 'Use words, not pictures.', 'ATS vendor documented'],
    ['Creative section headings ("My Journey", "What I Bring")', 'The ATS cannot map them to Experience, Education or Skills.', 'Use standard headings.', 'Industry guidance'],
    ['Unclear or mixed date formats (’21, 1/21, year only)', 'Years of experience are miscalculated.', 'Use "Jan 2023 – Mar 2025" everywhere.', 'Industry guidance'],
    ['Missing or non-standard job titles', 'Recruiters search by title.', 'Use the standard title of your role (internal title in brackets if needed).', 'ATS vendor documented'],
    ['Acronyms without the full form', 'A recruiter may search the other form.', 'Write both once: "Search Engine Optimisation (SEO)".', 'Industry guidance'],
    ['Decorative fonts and fancy bullets', 'Characters can turn into boxes or question marks.', 'Use standard fonts and • or – bullets.', 'Industry guidance'],
    ['Keyword stuffing or white text', 'Recruiters reject it on sight; it looks dishonest.', 'Use keywords only where true and in context.', 'Industry guidance'],
    ['Very large files (> 2.5 MB) or unusual file types', 'Some ATS cannot parse them.', 'Use .docx or text-based .pdf under 2.5 MB.', 'ATS vendor documented']
  ];
  var FONT_GUIDE = [
    ['Fonts', 'Calibri, Arial, Georgia, Cambria, Garamond, Helvetica, Times New Roman, Tahoma, Verdana'],
    ['Font size', 'Body 10–12 pt · section headings 12–14 pt · name 14–18 pt'],
    ['Layout', 'Single column; no tables, text boxes, graphics or skill bars'],
    ['Section headings', 'Summary (optional) · Work Experience / Internships · Education · Skills · Projects · Achievements · Positions of Responsibility'],
    ['Dates', 'One style everywhere: "Jan 2023 – Mar 2025"'],
    ['Bullets', 'Simple • or –; start with an action verb; add a number where true; 1–2 lines each'],
    ['Length', '1 page for freshers and campus placements; 1–2 pages for 2–10 years; up to 2 pages for senior roles'],
    ['Margins and spacing', '0.5–1 inch margins; 1.0–1.15 line spacing (convention, not an ATS rule)'],
    ['File', 'Text-based PDF or .docx under 2.5 MB; name it Firstname_Lastname_Resume.pdf'],
    ['Photo', 'Usually leave it out, unless your institute\'s placement format asks for one']
  ];

  /* ---------------------------------------------------------------- 7. LinkedIn optimizer (PDF export or pasted text; never fetched) */
  var LI_HEADS = /^(contact|top skills|languages|certifications|honors-awards|honors|publications|patents|projects|summary|about|experience|education|volunteer experience|skills)$/i;
  function parseLinkedInPdfText(text) {
    var lines = String(text || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean), sec = {}, cur = '_top';
    lines.forEach(function (l) { if (LI_HEADS.test(l)) { cur = l.toLowerCase(); sec[cur] = sec[cur] || []; } else (sec[cur] = sec[cur] || []).push(l); });
    var slug = (/linkedin\.com\/in\/([A-Za-z0-9\-_%]+)/i.exec(text) || [])[1] || '';
    // headline: the lines after the name, before the location line, in the block preceding "Summary"/"Experience"
    var top = [], keys = Object.keys(sec), lastSide = -1;
    ['contact', 'top skills', 'languages', 'certifications', 'honors-awards', 'honors', 'publications', 'patents'].forEach(function (k) { var i = keys.indexOf(k); if (i > lastSide) lastSide = i; });
    var block = lastSide >= 0 ? sec[keys[lastSide]] : sec._top || [];
    var headIdx = block.findIndex(function (l, i) { return i > 0 && /\b(at|@|\||manager|analyst|student|engineer|consultant|mba|pgdm|associate|lead|head|officer|specialist|intern|founder|developer|executive|director)\b/i.test(l) && l.length > 12; });
    var headline = '';
    if (headIdx > 0) { headline = block[headIdx]; if (block[headIdx + 1] && !/,|india|area|district/i.test(block[headIdx + 1]) && block[headIdx + 1].length > 15) headline += ' ' + block[headIdx + 1]; }
    return { headline: headline, about: (sec.summary || sec.about || []).join(' '), experience: (sec.experience || []).join('\n'), education: (sec.education || []).join('\n'),
      skills: (sec['top skills'] ? sec['top skills'].slice(0, 3) : (sec.skills || [])).join(', '), slug: slug, fromPdf: true };   // the PDF lists at most 3 top skills
  }
  /* ---------------------------------------------------------------- 8. UI */
  var CSS = '.rfsd-wrap{margin:28px 0;display:grid;gap:22px}.rfsd-card{padding:24px 26px}.rfsd-eyebrow{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#D9B27C;font-weight:700;margin-bottom:6px}' +
    '.rfsd-h{font-size:22px;font-weight:700;margin:0 0 6px}.rfsd-sub{opacity:.8;margin:0 0 16px;font-size:14px}.rfsd-score{display:flex;gap:26px;align-items:center;flex-wrap:wrap}' +
    '.rfsd-big{font-size:54px;font-weight:800;line-height:1}.rfsd-big small{font-size:18px;opacity:.7}.rfsd-band{display:inline-block;margin-top:8px;padding:4px 12px;border-radius:999px;border:1px solid rgba(217,178,124,.6);color:#D9B27C;font-weight:700;font-size:13px}' +
    '.rfsd-bars{flex:1;min-width:260px;display:grid;gap:10px}.rfsd-bar{font-size:13px}.rfsd-bar i{display:block;height:7px;border-radius:6px;background:rgba(255,255,255,.12);margin-top:4px;overflow:hidden}.rfsd-bar i b{display:block;height:100%;background:#D9B27C}' +
    '.rfsd-list{list-style:none;padding:0;margin:14px 0 0;display:grid;gap:10px}.rfsd-list li{padding:12px 14px;border-radius:10px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.10);font-size:14px;line-height:1.5}' +
    '.rfsd-chip{display:inline-block;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;padding:2px 8px;border-radius:6px;margin-right:8px;background:rgba(255,255,255,.1)}' +
    '.rfsd-critical,.rfsd-high{background:rgba(229,83,83,.25);color:#ffb4b4}.rfsd-medium{background:rgba(217,178,124,.25);color:#f1d3a6}.rfsd-low,.rfsd-info{background:rgba(120,200,160,.2);color:#bfead3}' +
    '.rfsd-ok{color:#8fe0b4}.rfsd-no{color:#ffb4b4}.rfsd-grid2{display:grid;grid-template-columns:minmax(150px,220px) 1fr;gap:8px 16px;font-size:14px}.rfsd-grid2 div:nth-child(odd){font-weight:700;color:#D9B27C}' +
    '.rfsd-table{width:100%;border-collapse:collapse;font-size:13.5px}.rfsd-table td,.rfsd-table th{padding:9px 10px;border-bottom:1px solid rgba(255,255,255,.1);text-align:left;vertical-align:top}.rfsd-table th{color:#D9B27C;font-size:12px;text-transform:uppercase;letter-spacing:.06em}' +
    '.rfsd-in{width:100%;box-sizing:border-box;padding:10px 12px;border-radius:8px;border:1px solid rgba(255,255,255,.2);background:rgba(0,0,0,.18);color:inherit;font:inherit;font-size:14px;margin:4px 0 10px}' +
    '.rfsd-row{display:flex;gap:14px;flex-wrap:wrap;align-items:center;font-size:14px;margin:6px 0 12px}.rfsd-btn{padding:10px 18px;border-radius:8px;border:1px solid #D9B27C;background:#D9B27C;color:#123;font-weight:700;cursor:pointer}' +
    '.rfsd-note{font-size:12.5px;opacity:.75;margin-top:8px}.rfsd-badge{padding:12px 16px;border-radius:10px;border:1px dashed rgba(217,178,124,.6);font-size:14px}@media print{.rfsd-li-inputs{display:none}}';
  function h(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function bar(label, v, max) { return '<div class="rfsd-bar">' + h(label) + ' · ' + v + ' / ' + max + '<i><b style="width:' + Math.round(100 * v / max) + '%"></b></i></div>'; }
  function buildHtml(m) {
    var a = m.ats, out = '';
    if (m.badges && m.badges.length) out += m.badges.map(function (b) { return '<div class="rfsd-badge">★ <strong>' + h(b.label) + ':</strong> ' + h(b.text) + '</div>'; }).join('');
    out += '<section class="score-card rfsd-card" id="rfsdAts"><div class="rfsd-eyebrow">ATS readiness</div><h3 class="rfsd-h">ATS Score</h3><p class="rfsd-sub">Can an applicant tracking system read your resume, and will recruiter searches find you? (This is not a pass/fail: most ATS help recruiters search and rank; automatic rejections usually come from screening questions.)</p>' +
      '<div class="rfsd-score"><div><div class="rfsd-big">' + a.score + '<small>/100</small></div><span class="rfsd-band">' + h(a.band) + '</span></div><div class="rfsd-bars">' +
      bar('Parse-ability (layout, file, fonts)', a.parts.parse, 40) + bar('Structure (headings, contact, dates)', a.parts.structure, 25) + bar('Searchability (JD skills in context, acronyms, skills list)', a.parts.search, 35) + '</div></div>' +
      (a.fileChecked ? '<p class="rfsd-note">File checks run on your uploaded file: ' + h(a.checked.join(', ')) + '.</p>' : '<p class="rfsd-note">Upload a PDF or Word resume to run the layout checks (columns, tables, text boxes, header/footer, fonts).</p>') +
      '<h4 style="margin:18px 0 0">Formatting issues found in your resume</h4>' +
      (a.issues.length ? '<ul class="rfsd-list">' + a.issues.map(function (i) { return '<li><span class="rfsd-chip rfsd-' + h(i.severity) + '">' + h(i.severity) + '</span><strong>' + h(i.title) + '</strong><br>' + h(i.why) + '<br><em>Fix:</em> ' + h(i.fix) + '</li>'; }).join('') + '</ul>' : '<ul class="rfsd-list"><li><span class="rfsd-chip rfsd-low">ok</span>No ATS formatting problems detected.</li></ul>') + '</section>';
    out += '<section class="score-card rfsd-card"><div class="rfsd-eyebrow">ATS optimizer</div><h3 class="rfsd-h">ATS Optimizer Suggestions</h3><p class="rfsd-sub">Do these in order. Only add a skill where it is true for you.</p>' +
      (a.suggestions.length ? '<ul class="rfsd-list">' + a.suggestions.map(function (s, i) { return '<li><strong>' + (i + 1) + '. ' + h(s.t) + '</strong><br>' + h(s.d) + '</li>'; }).join('') + '</ul>' : '<p>No changes needed for ATS readability.</p>') + '</section>';
    out += '<section class="score-card rfsd-card"><div class="rfsd-eyebrow">Avoid these</div><h3 class="rfsd-h">Common ATS formatting mistakes</h3><p class="rfsd-sub">Mistakes that applicant tracking systems often cannot read. Check your resume against each one.</p><table class="rfsd-table"><tr><th>Mistake</th><th>Why it fails</th><th>Do this instead</th></tr>' +
      COMMON_MISTAKES.map(function (r) { return '<tr><td>' + h(r[0]) + '</td><td>' + h(r[1]) + '</td><td>' + h(r[2]) + '</td></tr>'; }).join('') + '</table></section>';
    out += '<section class="score-card rfsd-card"><div class="rfsd-eyebrow">Formatting guide</div><h3 class="rfsd-h">Best resume fonts &amp; formatting</h3><div class="rfsd-grid2">' + FONT_GUIDE.map(function (r) { return '<div>' + h(r[0]) + '</div><div>' + h(r[1]) + '</div>'; }).join('') + '</div></section>';
    out += '<section class="score-card rfsd-card" id="rfsdLinkedIn"><div class="rfsd-eyebrow">LinkedIn</div><h3 class="rfsd-h">LinkedIn Profile Optimizer</h3><p class="rfsd-sub">Upload your LinkedIn profile PDF (on LinkedIn: Me → View profile → Resources → Save to PDF), or paste your sections below. Checked against your target JD by our private scoring service; your PDF is read locally and never stored.</p>' +
      '<div class="rfsd-li-inputs"><input type="file" id="rfsdLiFile" accept=".pdf" class="rfsd-in"><input type="text" id="rfsdLiUrl" class="rfsd-in" placeholder="Your LinkedIn URL (optional, only checked for a custom name; not opened)">' +
      '<input type="text" id="rfsdLiHeadline" class="rfsd-in" placeholder="LinkedIn headline (the line under your name)"><textarea id="rfsdLiAbout" class="rfsd-in" rows="4" placeholder="About section"></textarea>' +
      '<textarea id="rfsdLiExp" class="rfsd-in" rows="4" placeholder="Experience (roles and description lines)"></textarea><textarea id="rfsdLiSkills" class="rfsd-in" rows="2" placeholder="Skills (comma separated)"></textarea>' +
      '<div class="rfsd-row"><label><input type="checkbox" id="rfsdLiPhoto"> I have a profile photo</label><label><input type="checkbox" id="rfsdLiBanner"> I have a custom banner</label><label><input type="checkbox" id="rfsdLiOpen"> "Open to work" is on</label></div>' +
      '<button type="button" class="rfsd-btn" id="rfsdLiRun">Analyse my LinkedIn profile</button></div><div id="rfsdLiResult"></div></section>';
    return out;
  }
  function liHtml(r) {
    return '<div class="rfsd-score" style="margin-top:18px"><div><div class="rfsd-big">' + r.score + '<small>/100</small></div><span class="rfsd-band">' + h(r.band) + '</span></div><div class="rfsd-bars">' +
      bar('Headline', r.parts.headline, 20) + bar('About', r.parts.about, 15) + bar('Experience', r.parts.experience, 20) + bar('Skills alignment', r.parts.skills, 15) + bar('Profile completeness', r.parts.completeness, 30) + '</div></div>' +
      '<ul class="rfsd-list">' + r.checklist.map(function (c) { return '<li><span class="' + (c.ok ? 'rfsd-ok' : 'rfsd-no') + '">' + (c.ok ? '✓' : '✗') + '</span> ' + h(c.label) + '</li>'; }).join('') + '</ul>' +
      (r.suggestions.length ? '<h4 style="margin:16px 0 0">What to improve on LinkedIn</h4><ul class="rfsd-list">' + r.suggestions.map(function (s, i) { return '<li><strong>' + (i + 1) + '.</strong> ' + h(s) + '</li>'; }).join('') + '</ul>' : '');
  }
  function ensureHost() {
    var host = doc.getElementById('rfsExtraDiagnostics');
    if (!host) { var anchor = doc.querySelector('.disclaimer-banner') || doc.getElementById('domainSuitabilityCard'); if (!anchor || !anchor.parentNode) return null;
      host = doc.createElement('div'); host.id = 'rfsExtraDiagnostics'; anchor.parentNode.insertBefore(host, anchor.classList && anchor.classList.contains('disclaimer-banner') ? anchor : anchor.nextSibling); }
    if (!doc.getElementById('rfsd-css')) { var st = doc.createElement('style'); st.id = 'rfsd-css'; st.textContent = CSS; doc.head.appendChild(st); }
    host.className = 'rfsd-wrap'; return host;
  }
  var lastFile = null, last = { rep: null, text: '' };
  function wireLinkedIn() {
    var g = function (id) { return doc.getElementById(id); };
    var f = g('rfsdLiFile');
    if (f) f.addEventListener('change', async function () {
      var file = f.files && f.files[0]; if (!file || !root.pdfjsLib) return;
      try {
        var pdf = await root.pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise, t = '';
        for (var p = 1; p <= pdf.numPages; p++) { var pg = await pdf.getPage(p), tc = await pg.getTextContent(); t += pageText(tc.items, pg.view[2] - pg.view[0]) + '\n'; }
        var li = parseLinkedInPdfText(t);
        g('rfsdLiHeadline').value = li.headline; g('rfsdLiAbout').value = li.about; g('rfsdLiExp').value = li.experience; g('rfsdLiSkills').value = li.skills;
        if (li.slug && !g('rfsdLiUrl').value) g('rfsdLiUrl').value = 'linkedin.com/in/' + li.slug;
        f.dataset.fromPdf = '1'; f.dataset.education = li.education ? '1' : '';
      } catch (e) { g('rfsdLiResult').innerHTML = '<p class="rfsd-note">This PDF could not be read. Please paste your sections instead.</p>'; }
    });
    var run = g('rfsdLiRun');
    if (run) run.addEventListener('click', async function () {
      var li = { headline: g('rfsdLiHeadline').value.trim(), about: g('rfsdLiAbout').value.trim(), experience: g('rfsdLiExp').value.trim(), skills: g('rfsdLiSkills').value.trim(),
        fromPdf: !!(f && f.dataset.fromPdf), education: f && f.dataset.education ? 'yes' : '' };
      if (!li.headline && !li.about && !li.experience) { g('rfsdLiResult').innerHTML = '<p class="rfsd-note">Upload your LinkedIn PDF or paste at least your headline, About and experience.</p>'; return; }
      g('rfsdLiResult').innerHTML = '<p class="rfsd-note">Scoring your LinkedIn profile…</p>';
      try {
        var res = await root.RFSClient.call('linkedin', { li: li, repLite: last.rep, extra: { url: g('rfsdLiUrl').value, photo: g('rfsdLiPhoto').checked, banner: g('rfsdLiBanner').checked, openToWork: g('rfsdLiOpen').checked } });
        g('rfsdLiResult').innerHTML = liHtml(res.result);
      } catch (e) { g('rfsdLiResult').innerHTML = '<p class="rfsd-note">' + h(e && e.message ? e.message : 'The LinkedIn score could not be calculated. Please try again.') + '</p>'; }
    });
  }
  /* Layout facts about the uploaded resume file (columns, tables, text boxes, fonts…), read locally; sent with the score request. */
  async function getFileInfo() {
    if (!lastFile) return null;
    try { return await analyseFile(lastFile); } catch (e) { return null; }
  }
  /* Draws the ATS panels from the server's report (result.ats, result.repLite, result.badges). */
  async function run(result) {
    if (!doc || !result || !result.ats) return;
    last = { rep: result.repLite || null };
    var host = ensureHost(); if (!host) return;
    host.innerHTML = buildHtml({ ats: result.ats, badges: result.badges || [] }); wireLinkedIn();
  }
  if (doc) {   // remember the resume file the user picks (input or drag-and-drop) so layout checks can read it locally
    doc.addEventListener('change', function (e) { var t = e.target; if (t && t.id === 'fileInput' && t.files && t.files[0]) lastFile = t.files[0]; }, true);
    doc.addEventListener('drop', function (e) {
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (!f || !/\.(pdf|docx?)$/i.test(f.name)) return;
      for (var n = e.target, i = 0; n && i < 8; n = n.parentNode, i++) { if (n.querySelector && n.querySelector('#jdFileInput') && !n.querySelector('#fileInput')) return; if (n.querySelector && n.querySelector('#fileInput')) { lastFile = f; return; } }
    }, true);
  }
  root.RFSDiagnostics = { VERSION: VERSION, pageText: pageText, findGutter: findGutter, unzip: unzip, analyseFile: analyseFile, getFileInfo: getFileInfo,
    parseLinkedInPdfText: parseLinkedInPdfText, buildHtml: buildHtml, liHtml: liHtml, run: run, COMMON_MISTAKES: COMMON_MISTAKES, FONT_GUIDE: FONT_GUIDE,
    _setFile: function (f) { lastFile = f; } };
  if (typeof module === 'object' && module.exports) module.exports = root.RFSDiagnostics;
})(typeof self !== 'undefined' ? self : typeof globalThis !== 'undefined' ? globalThis : this);
