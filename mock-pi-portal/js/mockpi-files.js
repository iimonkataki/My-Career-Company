/* MockPI file readers · v1.0
 * readXlsx(arrayBuffer)  -> { sheets: [{ name, rows: [[...]] }] }   (dates as Date objects, UTC)
 * readDocxText(arrayBuffer) -> plain text (paragraphs separated by \n)
 * readPdfText(arrayBuffer)  -> plain text (needs pdf.js; lines rebuilt from text positions)
 * Dependencies are injected: JSZip (3.10.x) and pdfjsLib (pdf.js 4+ / 6.x).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MockPIFiles = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var deps = { JSZip: null, pdfjsLib: null };
  function use(d) { Object.keys(d || {}).forEach(function (k) { deps[k] = d[k]; }); }
  function zip() { var Z = deps.JSZip || (typeof JSZip !== 'undefined' ? JSZip : null); if (!Z) throw new Error('JSZip is not loaded.'); return Z; }

  function decodeXml(s) {
    return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
      .replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(+n); }).replace(/&#x([0-9a-f]+);/gi, function (_, n) { return String.fromCharCode(parseInt(n, 16)); })
      .replace(/&amp;/g, '&');
  }
  function attr(tag, name) { var m = tag.match(new RegExp('\\s' + name + '="([^"]*)"')); return m ? decodeXml(m[1]) : null; }

  // ------------------------------------------------------------------ XLSX
  var DATE_IDS = { 14: 1, 15: 1, 16: 1, 17: 1, 18: 1, 19: 1, 20: 1, 21: 1, 22: 1, 45: 1, 46: 1, 47: 1 };
  function colIndex(ref) { var m = ref.match(/^([A-Z]+)/), n = 0; for (var i = 0; i < m[1].length; i++) n = n * 26 + (m[1].charCodeAt(i) - 64); return n - 1; }
  function serialToDate(v) { var ms = Math.round((v - 25569) * 86400000); return new Date(ms); }   // Excel 1900 system, UTC
  function readXlsx(buf) {
    var Z = zip();
    return Z.loadAsync(buf).then(function (z) {
      function txt(p) { var f = z.file(p); return f ? f.async('string') : Promise.resolve(''); }
      return Promise.all([txt('xl/workbook.xml'), txt('xl/_rels/workbook.xml.rels'), txt('xl/sharedStrings.xml'), txt('xl/styles.xml')]).then(function (a) {
        var wb = a[0], rels = a[1], ss = a[2], st = a[3];
        if (!wb) throw new Error('This file is not a valid .xlsx workbook.');
        var strings = [];
        (ss.match(/<si>[\s\S]*?<\/si>/g) || []).forEach(function (si) {
          var t = (si.match(/<t[^>]*>[\s\S]*?<\/t>/g) || []).map(function (x) { return decodeXml(x.replace(/<t[^>]*>/, '').replace(/<\/t>/, '')); }).join('');
          strings.push(t);
        });
        var custom = {};
        (st.match(/<numFmt [^>]*\/>/g) || []).forEach(function (n) { custom[attr(n, 'numFmtId')] = attr(n, 'formatCode') || ''; });
        var xfs = [], cellXfs = (st.match(/<cellXfs[^>]*>([\s\S]*?)<\/cellXfs>/) || [])[1] || '';
        (cellXfs.match(/<xf [^>]*?(\/>|>)/g) || []).forEach(function (x) {
          var id = attr(x, 'numFmtId') || '0', code = custom[id] || '';
          var isDate = !!DATE_IDS[+id] || (/[dmy]/i.test(code.replace(/"[^"]*"/g, '').replace(/\[[^\]]*\]/g, '')) && !/^[#0.,%E+\-\s]*$/.test(code));
          xfs.push(isDate);
        });
        var relMap = {};
        (rels.match(/<Relationship [^>]*\/>/g) || []).forEach(function (r) { relMap[attr(r, 'Id')] = attr(r, 'Target'); });
        var sheets = (wb.match(/<sheet [^>]*\/>/g) || []).map(function (s) {
          var target = relMap[attr(s, 'r:id')] || '';
          target = target.replace(/^\/?xl\//, '').replace(/^\//, '');
          return { name: attr(s, 'name'), path: 'xl/' + target };
        });
        return Promise.all(sheets.map(function (s) { return txt(s.path); })).then(function (xmls) {
          return {
            sheets: sheets.map(function (s, i) {
              var rows = [];
              (xmls[i].match(/<row[^>]*>[\s\S]*?<\/row>|<row[^>]*\/>/g) || []).forEach(function (row) {
                var rnum = +attr(row.match(/<row[^>]*>/)[0], 'r') - 1, cells = [];
                (row.match(/<c [^>]*\/>|<c [^>]*>[\s\S]*?<\/c>/g) || []).forEach(function (c) {
                  var open = c.match(/<c [^>]*>/)[0], ref = attr(open, 'r'), t = attr(open, 't'), sIdx = +(attr(open, 's') || 0);
                  var v = (c.match(/<v>([\s\S]*?)<\/v>/) || [])[1], val = '';
                  if (t === 's') val = strings[+v] || '';
                  else if (t === 'inlineStr') val = decodeXml(((c.match(/<t[^>]*>([\s\S]*?)<\/t>/) || [])[1]) || '');
                  else if (t === 'str' || t === 'e') val = v != null ? decodeXml(v) : '';
                  else if (t === 'b') val = v === '1';
                  else if (v != null) { var num = parseFloat(v); val = xfs[sIdx] ? serialToDate(num) : num; }
                  cells[colIndex(ref)] = val;
                });
                for (var k = 0; k < cells.length; k++) if (cells[k] === undefined) cells[k] = '';
                rows[rnum] = cells;
              });
              for (var j = 0; j < rows.length; j++) if (!rows[j]) rows[j] = [];
              return { name: s.name, rows: rows };
            })
          };
        });
      });
    });
  }

  // ------------------------------------------------------------------ DOCX
  function readDocxText(buf) {
    return zip().loadAsync(buf).then(function (z) {
      var f = z.file('word/document.xml');
      if (!f) throw new Error('This file is not a valid .docx document.');
      return f.async('string').then(function (xml) {
        var body = (xml.match(/<w:body>([\s\S]*)<\/w:body>/) || [])[1] || xml;
        var paras = body.match(/<w:p[ >][\s\S]*?<\/w:p>|<w:p\/>/g) || [];
        return paras.map(function (p) {
          var out = '';
          p.replace(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\/>|<w:br\/>|<w:cr\/>/g, function (m, t) {
            if (t != null) out += decodeXml(t); else if (m === '<w:tab/>') out += '\t'; else out += '\n';
            return m;
          });
          return out;
        }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
      });
    });
  }

  // ------------------------------------------------------------------ PDF
  function readPdfText(buf) {
    var lib = deps.pdfjsLib || (typeof pdfjsLib !== 'undefined' ? pdfjsLib : null);
    if (!lib) return Promise.reject(new Error('pdf.js is not loaded.'));
    return lib.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise.then(function (pdf) {
      var pages = [];
      for (var i = 1; i <= pdf.numPages; i++) pages.push(i);
      return Promise.all(pages.map(function (n) {
        return pdf.getPage(n).then(function (page) {
          return page.getTextContent().then(function (tc) {
            var lines = [], last = null;
            tc.items.forEach(function (it) {
              if (!('str' in it)) return;
              var y = Math.round(it.transform[5]);
              if (last === null || Math.abs(y - last) > 2) { lines.push(it.str); last = y; }
              else lines[lines.length - 1] += (it.hasEOL ? '' : (/\s$/.test(lines[lines.length - 1]) || /^\s/.test(it.str) ? '' : ' ')) + it.str;
            });
            return lines.map(function (l) { return l.replace(/\s+/g, ' ').trim(); }).filter(Boolean).join('\n');
          });
        });
      })).then(function (t) { return t.join('\n\n'); });
    });
  }

  function readText(name, buf) {
    if (/\.pdf$/i.test(name)) return readPdfText(buf);
    if (/\.docx$/i.test(name)) return readDocxText(buf);
    return Promise.reject(new Error('Only PDF or DOCX files are accepted (' + name + ').'));
  }

  return { use: use, readXlsx: readXlsx, readDocxText: readDocxText, readPdfText: readPdfText, readText: readText };
});
