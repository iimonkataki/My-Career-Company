/* MockPI report renderer · v1.0
 * Builds the student report (6 pages) and the institutional report (8+ pages) as complete HTML documents.
 * Port of build_report.py (student) and gen3.py (institutional, v3 final) used for the BVIMSR reports, Dec 2026.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./mockpi-core.js'));
  else root.MockPIRender = factory(root.MockPICore);
})(typeof self !== 'undefined' ? self : this, function (Core) {
  'use strict';
  var REPORT_CSS = "@page{size:A4;margin:0}\n*{box-sizing:border-box;margin:0;padding:0}\nbody{font-family:Montserrat,sans-serif;color:#2B3A36;font-size:9.6pt;line-height:1.42;-webkit-print-color-adjust:exact;print-color-adjust:exact}\n.page{width:210mm;height:297mm;padding:12mm 15mm 14mm;background:#F8F5EE;position:relative;overflow:hidden;page-break-after:always}\n.page:last-child{page-break-after:auto}\nh1{font-size:22pt;font-weight:800;color:#073D32;letter-spacing:-.3px;margin:5mm 0 2.5mm}\nh2{font-size:13pt;font-weight:800;color:#073D32;margin:5mm 0 1.5mm}\nh3{font-size:11pt;font-weight:800;color:#073D32;margin-bottom:1.5mm}\nh4{font-size:10.5pt;font-weight:800;color:#073D32;margin-bottom:1.5mm}\nh5{font-size:8.8pt;font-weight:700;color:#A8814A;margin:3mm 0 1mm;text-transform:none}\np{margin-bottom:1.5mm}\n.small{font-size:8.4pt;color:#6A7571}\n.intro{color:#4F5D59;font-size:9.3pt;max-width:165mm}\n.hdr{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #DCD5C3;padding-bottom:2.5mm}\n.hl{display:flex;align-items:center;gap:2.5mm;font-size:8.6pt;color:#073D32}.hl img{height:6mm}\n.hr{font-size:8.4pt;color:#6A7571}\n.ftr{position:absolute;left:15mm;right:15mm;bottom:7mm;display:flex;justify-content:space-between;font-size:7.4pt;color:#7A8480;gap:6mm}\n.ftr b{color:#073D32}\n.card{background:#fff;border:1px solid #E7E0CF;border-radius:4mm}\n.pad{padding:4.5mm 5mm}\n/* cover */\n.cover{background:radial-gradient(ellipse at 50% 38%,#0B4A3C 0%,#073D32 55%,#04291F 100%);color:#F8F6EF;text-align:center;padding:16mm 18mm}\n.clogo{width:62mm;margin:6mm auto 0;display:block}\n.ctitle{font-size:24pt;font-weight:800;letter-spacing:1.5px;margin-top:14mm}\n.csub{font-size:12pt;color:#D4AF7C;margin-top:2mm}\n.cring{margin:10mm auto 4mm;width:250px}\n.cname{font-size:24pt;font-weight:800;margin-top:2mm}\n.cmeta{font-size:10.5pt;color:#E6E1D3;margin-top:3mm;line-height:1.6}\n.cgrid{position:absolute;left:18mm;right:18mm;bottom:28mm;border-top:1px solid rgba(212,175,124,.6);padding-top:5mm;display:grid;grid-template-columns:repeat(3,1fr);text-align:left;font-size:9.2pt;gap:4mm}\n.cgrid b{display:block;color:#D4AF7C;font-weight:700;font-size:8.4pt;margin-bottom:1mm}\n.ctag{position:absolute;left:0;right:0;bottom:13mm;font-style:italic;color:#D4AF7C;font-size:10pt}\n/* glance */\n.glance{display:grid;grid-template-columns:44mm 1fr;padding:5mm 6mm;gap:2mm 5mm}\n.gl{grid-row:1}.gr{grid-row:1}\n.ey{font-size:12pt;font-weight:800;color:#073D32;letter-spacing:.5px}\n.lead{color:#4F5D59;margin-bottom:3mm}\n.secs{grid-column:1/3;border-top:1px solid #ECE6D8;padding-top:4mm;margin-top:1mm}\n.srow{display:grid;grid-template-columns:62mm 1fr 12mm;align-items:center;margin:2.2mm 0;font-size:10pt;color:#073D32}\n.srow b{text-align:right;font-weight:800}\n.track{height:3mm;background:#E5E2D8;border-radius:2mm;overflow:hidden}\n.fill{height:100%;border-radius:2mm}\n.track.big{height:5.5mm;border-radius:1.5mm}.track.big .fill{border-radius:1.5mm;display:flex;justify-content:flex-end;align-items:center}\n.track.big em{font-style:normal;color:#fff;font-weight:700;font-size:8.4pt;padding-right:2mm}\n.mt{margin-top:6mm}\n.scale{position:relative;display:flex;height:8mm;border-radius:2mm;overflow:visible;margin-top:6mm;font-size:8.4pt;font-weight:600}\n.z{display:flex;align-items:center;justify-content:center;color:#073D32}\n.z1{background:#ECE6D8;border-radius:2mm 0 0 2mm}.z2{background:#E9D5B3}.z3{background:#9FBFB2;border-radius:0 2mm 2mm 0}\n.mk{position:absolute;top:-6mm;height:14mm;border-left:1.5px solid #073D32}\n.mk span{position:absolute;top:-1.5mm;left:-5mm;width:10mm;text-align:center;background:#073D32;color:#fff;border-radius:3mm;font-size:8pt;font-weight:800;padding:.3mm 0}\n.ticks{position:relative;height:5mm;font-size:7.6pt;color:#7A8480;margin-top:1mm}.ticks span{position:absolute;transform:translateX(-50%)}\n.ticks span:first-child{transform:none}.ticks span:last-child{transform:translateX(-100%)}\n.note{font-size:8.8pt;color:#4F5D59;margin-top:1mm}\n.cards3{display:grid;grid-template-columns:repeat(3,1fr);gap:4mm;margin-top:6mm}\n.c3{background:#fff;border-radius:3mm;padding:4mm 4.5mm;border-left:2mm solid #073D32;min-height:52mm}\n.c-gold{border-left-color:#D4AF7C;background:#FDF8EE}\n.big{font-size:22pt;font-weight:800;color:#073D32;line-height:1.1}.big.gold{color:#B8935A}\n.bl{font-weight:700;color:#073D32;font-size:9.4pt;margin:.5mm 0 2mm}\n.verdict{font-size:18pt;font-weight:800;color:#073D32;line-height:1.25}\n.c3 p{font-size:8.7pt;color:#4F5D59}\n.meta{display:grid;grid-template-columns:repeat(3,1fr);gap:4mm 6mm;border-top:1px solid #DCD5C3;margin-top:7mm;padding-top:5mm;font-size:8.8pt}\n.meta b{display:block;color:#A8814A;font-size:8.2pt;margin-bottom:.6mm}\n/* stages */\n.stages{margin-top:2mm}\n.stage{display:grid;grid-template-columns:9mm 1fr 22mm;align-items:center;gap:3mm;padding:2.3mm 0;border-bottom:1px solid #E7E0CF}\n.sn{width:7mm;height:7mm;border-radius:50%;background:#073D32;color:#fff;font-weight:800;display:flex;align-items:center;justify-content:center;font-size:9pt}\n.st{font-size:10.2pt;color:#073D32;margin-bottom:1mm}.st span{font-size:8.3pt;color:#7A8480;font-weight:400}\n.sf{font-size:7.6pt;color:#7A8480;margin-top:.8mm}\n.tag{display:inline-block;padding:.8mm 2.6mm;border-radius:3mm;font-size:7.8pt;font-weight:700;text-align:center;white-space:nowrap}\n.t-dark{background:#073D32;color:#fff}.t-pale{background:#DDE9E3;color:#073D32}.t-pale2{background:#EEF0EA;color:#4F5D59}\n.t-gold{background:#D9B887;color:#3B2E14}.t-out{border:1px solid #A8814A;color:#8A6A2F;background:#fff}\n/* params table */\n.ptab{width:100%;border-collapse:collapse;margin-top:2mm;font-size:8.6pt}\n.ptab th{text-align:left;color:#7A8480;font-weight:600;font-size:8pt;padding:1.2mm 2mm;border-bottom:1.5px solid #DCD5C3}\n.ptab td{padding:1.6mm 2mm;border-bottom:1px solid #ECE6D8;vertical-align:middle}\n.ptab tr.sec td{background:#073D32;color:#fff;font-weight:700;font-size:8.8pt;padding:1.4mm 2.5mm}.ptab tr.sec span{color:#D4AF7C;font-weight:600}\n.pn{width:43mm;font-weight:700;color:#073D32}\n.pr{width:47mm;white-space:nowrap}.pr b{color:#073D32;margin:0 1.2mm 0 1.5mm}.pr span{font-size:7.8pt;color:#7A8480}\n.pe{color:#4F5D59}\n.dots{display:inline-flex;gap:1mm;vertical-align:middle}.dots i{width:2.6mm;height:2.6mm;border-radius:50%;background:#E5E2D8;display:inline-block}.dots i.on{background:#073D32}\n.ticks2{display:grid;grid-template-columns:1fr 1fr;gap:4mm;margin-top:3.5mm;font-size:8.6pt}\n.ticks2 div{background:#fff;border:1px solid #E7E0CF;border-radius:3mm;padding:3mm 4mm}\n.ticks2 div:last-child{background:#FDF8EE;border-color:#EADBC0}\n.ticks2 b{display:block;color:#A8814A;font-size:8.2pt;margin-bottom:1mm}\n/* walkthrough */\n.legend{display:flex;gap:3mm;align-items:center;font-size:8.4pt;color:#4F5D59;margin:1mm 0 3mm}\n.legend .tag{margin-left:1.5mm}\n.wgrid{column-count:2;column-gap:3.4mm}\n.wi{background:#fff;border:1px solid #E7E0CF;border-radius:3mm;padding:2.5mm 3.4mm;break-inside:avoid;margin-bottom:2.8mm}\n.wt{display:flex;align-items:center;gap:2mm;margin-bottom:1.4mm}\n.wt b{color:#073D32;font-size:9.4pt;flex:1;line-height:1.25}\n.time{font-size:7.4pt;color:#A8814A;font-weight:600;min-width:12mm}\n.wi p{font-size:8.2pt;line-height:1.34;margin-bottom:.8mm;color:#3D4A46}\n.k{font-weight:700;color:#073D32}.k.g{color:#A8814A}\n/* page 5 */\n.two{display:grid;grid-template-columns:1fr 1fr;gap:4mm;margin-top:1mm}\n.b2{margin-top:4mm}\nul.dot{list-style:none}ul.dot li{position:relative;padding-left:4mm;margin-bottom:1.1mm;font-size:8.5pt}\nul.dot li:before{content:'';position:absolute;left:0;top:1.6mm;width:1.6mm;height:1.6mm;border-radius:50%}\nul.g li:before{background:#073D32}ul.o li:before{background:#D4AF7C}\n.rw{margin-top:1mm;font-size:8.3pt}.rw div{border-radius:2mm;padding:2.2mm 3mm;margin-bottom:1.6mm}\n.rw .b{background:#F3EFE5;color:#6A7571}.rw .a{background:#E6F0EB;color:#073D32}\n.rw span{display:block;font-weight:700;font-size:7.6pt;color:#A8814A;margin-bottom:.6mm}\nol.plan{counter-reset:s;list-style:none;margin-top:2mm}\nol.plan li{counter-increment:s;position:relative;padding-left:8.5mm;margin-bottom:2.4mm;font-size:8.6pt;color:#3D4A46}\nol.plan li:before{content:counter(s);position:absolute;left:0;top:0;width:6mm;height:6mm;border-radius:50%;background:#D4AF7C;color:#073D32;font-weight:800;display:flex;align-items:center;justify-content:center;font-size:8.5pt}\nol.plan b{display:block;color:#073D32;font-size:9.2pt}\n.pt{display:block;font-size:7.6pt;color:#A8814A;font-weight:600;margin-bottom:.5mm}\n.pnote{font-size:8.3pt;background:#F3EFE5;border-radius:2mm;padding:2.2mm 3mm;color:#4F5D59}\ntable.mv{width:100%;border-collapse:collapse;font-size:8.6pt;margin:2mm 0}\ntable.mv th{text-align:left;color:#7A8480;font-weight:600;font-size:7.8pt;border-bottom:1.5px solid #DCD5C3;padding:1.2mm 1.5mm}\ntable.mv td{padding:1.6mm 1.5mm;border-bottom:1px solid #ECE6D8;color:#073D32}\ntable.mv td.g{color:#A8814A;font-weight:800}\n.about{background:#073D32;color:#E9E5D8;padding:3.6mm 5mm;font-size:7.9pt;border:none;line-height:1.36}\n.about h3{color:#D4AF7C}.about b{color:#fff}\n.cont{color:#D4AF7C;font-weight:600;margin-top:1.5mm}\n\n.nt{margin-top:0}\n.callout{display:flex;gap:6mm;align-items:center;background:#073D32;color:#E9E5D8;border-radius:3.5mm;padding:4.5mm 6mm;margin-top:5mm;font-size:9.4pt}\n.callout b{color:#fff}.callout .cn{font-size:26pt;font-weight:800;color:#D4AF7C;min-width:18mm}\n.miss{margin-top:2mm}.mrow{display:grid;grid-template-columns:52mm 1fr 9mm;align-items:center;gap:2mm;margin:1.9mm 0;font-size:8.5pt;color:#073D32}\n.mrow b{text-align:right}.mrow .fl{display:block;font-style:normal;font-size:7pt;color:#A8814A;font-weight:600}\n.pfb{background:#fff;border:1px solid #E7E0CF;border-left:2mm solid #D4AF7C;border-radius:3mm;padding:3mm 4.5mm;margin-top:4mm;font-size:8.5pt;color:#3D4A46}.pfb h3{font-size:10pt}\n.b2 .about{display:grid;grid-template-columns:1.3fr 1fr;gap:0 6mm}.b2 .about h3{grid-column:1/3;margin-bottom:1mm}.b2 .about .cont{grid-column:1/3;margin-top:.8mm}\n.ptab td{padding:1.45mm 2mm;line-height:1.33}\n\n.weak{display:grid;grid-template-columns:1fr 1fr;gap:2.6mm;margin-top:2mm}\n.wrow{background:#fff;border:1px solid #E7E0CF;border-radius:3mm;padding:2.6mm 3.4mm}\n.wrow.wf{background:#FDF8EE;border-color:#E6D2AE;border-left:2mm solid #D4AF7C}\n.wn{display:flex;justify-content:space-between;align-items:center;gap:2mm;margin-bottom:1mm}\n.wn b{color:#073D32;font-size:9.2pt}.wrow p{font-size:8.4pt;color:#3D4A46;margin:0}\n.sw{display:grid;grid-template-columns:1fr 1fr;gap:4mm;margin-top:4.5mm}\n.swc{border-radius:3.5mm;padding:4mm 5mm}.swc.g{background:#073D32}.swc.o{background:#FDF8EE;border:1px solid #E6D2AE}\n.swc.g h4{color:#D4AF7C}.swc.o h4{color:#8A6A2F}\n.swc ul{list-style:none;margin-top:1mm}.swc li{position:relative;padding-left:6.5mm;margin:1.6mm 0;font-weight:700;font-size:9.6pt}\n.swc.g li{color:#fff}.swc.o li{color:#073D32}\nul.chk li:before{content:'\u2713';position:absolute;left:0;top:0;width:4.6mm;height:4.6mm;border-radius:50%;background:#D4AF7C;color:#073D32;font-size:7.5pt;display:flex;align-items:center;justify-content:center}\nul.arr li:before{content:'\u2192';position:absolute;left:0;top:0;width:4.6mm;height:4.6mm;border-radius:50%;background:#D4AF7C;color:#073D32;font-size:7.5pt;display:flex;align-items:center;justify-content:center}\n.qn{width:5.4mm;height:5.4mm;border-radius:50%;background:#073D32;color:#fff;font-size:7.6pt;font-weight:800;display:flex;align-items:center;justify-content:center;flex:none}\n\n.stage{padding:1.5mm 0}.stage .track.big{height:4.6mm}.sf{margin-top:.5mm}\n.callout{padding:3.2mm 6mm;margin-top:3.5mm;font-size:9pt}.callout .cn{font-size:22pt}\n.weak{gap:2mm;margin-top:1.5mm}.wrow{padding:2mm 3mm}.wn{margin-bottom:.6mm}.wrow p{font-size:8.2pt;line-height:1.32}\n.sw{margin-top:3.5mm}.swc{padding:3mm 4.5mm}.swc ul{display:flex;flex-wrap:wrap;gap:1mm 5mm}.swc li{margin:1mm 0;font-size:9.2pt}\n\n.page h1+.intro{margin-bottom:1mm}\n.stage{padding:1.2mm 0}\n.callout{padding:2.8mm 5mm;margin-top:3mm}\n.swc{padding:2.6mm 4.5mm}.swc li{margin:.7mm 0;font-size:9pt}.swc h4{margin-bottom:.5mm}\nh2{margin:4mm 0 1mm}\n.swc ul{display:block}\n/* v3 additions */\n.cgrid{grid-template-columns:1fr 1fr 1fr}.cgrid .cl{text-align:left}.cgrid .cc{text-align:center}.cgrid .cr{text-align:right}\ni.tmay{font-style:italic;font-weight:500;font-size:.82em;color:#8A6A2F;white-space:nowrap}\n.swc i.tmay,.callout i.tmay{color:inherit}\n.verdict{font-size:16pt}\n.weak2{margin-top:1.5mm}\n.flagrow{display:grid;gap:2mm;margin-bottom:2mm}.flagrow.n1{grid-template-columns:1fr}.flagrow.n2{grid-template-columns:1fr 1fr}.flagrow.n3{grid-template-columns:1fr 1fr 1fr}\n.flagrow .wrow{padding:2.2mm 3mm}.flagrow .wn{flex-direction:column;align-items:flex-start;gap:1mm}.flagrow.n1 .wn{flex-direction:row;justify-content:space-between}\n.others{display:grid;grid-template-columns:1fr 1fr;gap:1.6mm 2mm}\n.orow{background:#fff;border:1px solid #E7E0CF;border-radius:2.6mm;padding:1.8mm 3mm}\n.orow p{font-size:8pt;color:#3D4A46;margin:0;line-height:1.3}.orow .wn b{font-size:8.8pt;color:#073D32}\n.others.compact .orow{padding:1.3mm 2.6mm}.others.compact .orow p{font-size:7.7pt}.others.compact .orow .wn{margin-bottom:.3mm}\n.t-gold2{background:#F1E2C6;color:#6B5223}\n/* compact weak list for candidates with many gaps */\n.others.compact{grid-template-columns:1fr 1fr 1fr;gap:1.4mm 1.6mm}\n.others.compact .orow{padding:1.3mm 2.2mm}\n.others.compact .orow .wn{display:block;margin-bottom:.4mm}\n.others.compact .orow .wn b{font-size:8.1pt;margin-right:1.2mm}\n.others.compact .orow .tag{font-size:6.6pt;padding:.3mm 1.6mm;vertical-align:1px}\n.others.compact .orow p{font-size:7.5pt;line-height:1.28}\n.flagrow .wn,.flagrow.n1 .wn{flex-direction:row;justify-content:space-between;align-items:flex-start;gap:1.5mm}\n.flagrow .tag{font-size:6.8pt;padding:.3mm 1.8mm;flex:none}\n.flagrow .wrow p{font-size:8pt;line-height:1.3}\n.tight .stage{padding:.9mm 0}.tight .st{margin-bottom:.5mm}.tight .stage .track.big{height:4.2mm}\n.tight .callout{padding:2.3mm 5mm;margin-top:2.4mm;font-size:8.8pt}.tight .callout .cn{font-size:20pt}\n.tight h2{margin:3mm 0 .8mm}.tight .sw{margin-top:2.6mm}\n.tight .swc{padding:2.4mm 4.5mm}.tight .swc ul{display:flex;flex-wrap:wrap;gap:.3mm 5mm}.tight .swc li{font-size:8.8pt;margin:.5mm 0}\n";
  var INST_CSS = "@page{size:A4;margin:0}\n*{box-sizing:border-box;margin:0;padding:0}\n:root{--g:#073D32;--g2:#0B4A3C;--gold:#D4AF7C;--goldd:#A8814A;--ivory:#F8F5EE;--ink:#2B3A36;--mute:#6A7571;--line:#E3DCCB;--terra:#B4674D;--terral:#E7C2B3;--amber:#C99A4E}\nbody{font-family:Montserrat,'Segoe UI',Arial,sans-serif;color:var(--ink);font-size:9.6pt;line-height:1.42;-webkit-print-color-adjust:exact;print-color-adjust:exact}\n.page{width:210mm;height:297mm;padding:11mm 14mm 13mm;background:var(--ivory);position:relative;overflow:hidden;page-break-after:always}\n.page:last-child{page-break-after:auto}\n.hdr{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #DCD5C3;padding-bottom:2.2mm}\n.hl{display:flex;align-items:center;gap:2.4mm;font-size:8.4pt;color:var(--g)}.hl img{height:6mm}\n.hr{font-size:8.2pt;color:var(--mute)}\n.ftr{position:absolute;left:14mm;right:14mm;bottom:6mm;display:flex;justify-content:space-between;align-items:flex-end;font-size:7.2pt;color:#7A8480;gap:6mm}\n.ftr b{color:var(--g)}.ftr .lim{display:block;font-size:6.9pt;color:#8A938F;margin-top:.6mm;max-width:150mm}\nh1{font-size:21pt;font-weight:800;color:var(--g);letter-spacing:-.3px;margin:4.5mm 0 .8mm;line-height:1.15}\n.sub{color:#56645F;font-size:9.4pt;margin-bottom:3.2mm}\nh2{font-size:11.4pt;font-weight:800;color:var(--g);margin:0 0 1.6mm}\nh3{font-size:9.8pt;font-weight:800;color:var(--g);margin-bottom:1.2mm}\n.k{font-size:7.6pt;font-weight:700;color:var(--goldd);text-transform:uppercase;letter-spacing:.6px}\n.note{font-size:8pt;color:var(--mute);margin-top:1.4mm;line-height:1.35}\n.card{background:#fff;border:1px solid #E7E0CF;border-radius:3.5mm;padding:3.6mm 4.2mm}\n.grid2{display:grid;grid-template-columns:1fr 1fr;gap:3.4mm}\n.grid3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:3.4mm}\n.mt{margin-top:3.4mm}\n/* cover */\n.cover{background:radial-gradient(ellipse at 50% 30%,#0B4A3C 0%,#073D32 55%,#04291F 100%);color:#F8F6EF;padding:15mm 18mm}\n.clogo{width:46mm;display:block;margin:2mm auto 0}\n.ctop{text-align:center}\n.ck{font-size:9pt;letter-spacing:3px;color:var(--gold);margin-top:12mm;font-weight:600}\n.ctitle{font-size:34pt;font-weight:800;letter-spacing:1.5px;margin-top:3mm;line-height:1.05}\n.cst{font-size:14pt;font-weight:500;color:#EDE7D6;margin-top:3mm}\n.cline{width:40mm;height:1.2mm;background:var(--gold);border-radius:1mm;margin:6mm auto 0}\n.csub2{font-size:10.5pt;color:var(--gold);margin-top:5mm;font-weight:600}\n.cgfx{margin:7mm auto 0;display:block}\n.chi{display:grid;grid-template-columns:repeat(3,1fr);gap:5mm;margin:6mm 6mm 0}\n.chi div{border:1px solid rgba(212,175,124,.45);border-radius:3mm;padding:3.4mm 2mm;text-align:center}\n.chi b{display:block;font-size:24pt;font-weight:800;color:#fff;line-height:1}.chi span{font-size:8.6pt;color:#D9D2C0}\n.cinfo{position:absolute;left:18mm;right:18mm;bottom:27mm;border-top:1px solid rgba(212,175,124,.55);padding-top:4.5mm;display:grid;grid-template-columns:1.25fr 1fr 1fr;gap:3mm 6mm;font-size:8.8pt}\n.cinfo b{display:block;color:var(--gold);font-size:7.8pt;font-weight:700;margin-bottom:.6mm}\n.cfoot{position:absolute;left:18mm;right:18mm;bottom:10mm;text-align:center;font-size:8.2pt;color:#CFC8B5}\n.cfoot b{display:block;color:var(--gold);font-size:8.4pt;letter-spacing:1.5px;margin-top:1.2mm}\n/* KPI */\n.kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:2.8mm}\n.kpi{background:#fff;border:1px solid #E7E0CF;border-radius:3.2mm;padding:2.8mm 3.6mm;position:relative}\n.kpi .v{font-size:20pt;font-weight:800;color:var(--g);line-height:1.05}.kpi .v small{font-size:10pt;font-weight:600;color:var(--goldd)}\n.kpi .l{font-size:8.3pt;font-weight:700;color:var(--g);margin-top:.6mm}.kpi .d{font-size:7.6pt;color:var(--mute);margin-top:.3mm;line-height:1.3}\n.kpi.dark{background:var(--g);border-color:var(--g)}.kpi.dark .v,.kpi.dark .l{color:#fff}.kpi.dark .d{color:#CFD9D4}.kpi.dark .v small{color:var(--gold)}\n.kpi.gold{background:#FDF8EE;border-color:#EADBC0}\n.dist{display:grid;grid-template-columns:62mm 1fr;gap:3.4mm;margin-top:3mm}\n.leg{display:flex;flex-direction:column;gap:1.8mm;font-size:8.4pt}.leg i{display:inline-block;width:3mm;height:3mm;border-radius:1mm;margin-right:2mm;vertical-align:-.4mm}\n.leg b{color:var(--g)}\n.comp{display:flex;gap:3mm;align-items:center;margin-top:3mm;background:#fff;border:1px solid #E7E0CF;border-radius:3.2mm;padding:2.4mm 4mm;font-size:8.4pt}\n.comp .k{margin-right:1mm}.chip{background:#EEF0EA;border-radius:2mm;padding:.6mm 2.4mm;color:var(--g);font-weight:600;white-space:nowrap}\n.chip b{font-weight:800}.comp .sep{width:1px;height:6mm;background:var(--line);margin:0 1.5mm}\n.ins{display:grid;grid-template-columns:repeat(3,1fr);gap:3mm;margin-top:3mm}\n.in{background:#fff;border-radius:3mm;padding:3mm 3.8mm;border-left:2mm solid var(--g);font-size:8.5pt;line-height:1.38}\n.in.o{border-left-color:var(--gold);background:#FDF8EE}.in.p{border-left-color:var(--g);background:var(--g);color:#E9E5D8}.in.p h3{color:var(--gold)}\n.exec{margin-top:3mm;background:#fff;border:1px solid #E7E0CF;border-radius:3.2mm;padding:3.2mm 4.4mm;font-size:9.2pt;line-height:1.48}\n/* pillars */\n.pil{background:#fff;border:1px solid #E7E0CF;border-radius:3.4mm;padding:3.2mm 4mm}\n.pil .top{display:flex;justify-content:space-between;align-items:baseline}\n.pil .v{font-size:22pt;font-weight:800;color:var(--g);line-height:1}.pil .v small{font-size:9pt;color:var(--mute);font-weight:600}\n.pil .gap{font-size:8pt;font-weight:700;color:var(--terra);background:#F6E7E0;border-radius:2mm;padding:.5mm 2mm;white-space:nowrap}\n.pil .nm{font-weight:800;color:var(--g);font-size:9.6pt;margin:1mm 0 1.4mm}\n.pil .r{font-size:8.1pt;line-height:1.35;margin-top:.6mm}.pil .r b{color:var(--goldd);font-weight:700}\n/* parameter chart */\n.pchart{display:grid;grid-template-columns:44mm 1fr 15mm 13mm 1fr;align-items:center;column-gap:2.4mm;row-gap:1.25mm;font-size:8.2pt}\n.pchart .hd{font-size:7.3pt;color:var(--mute);font-weight:700;text-transform:uppercase;letter-spacing:.4px;padding-bottom:.6mm;border-bottom:1px solid var(--line)}\n.pchart .n{font-weight:700;color:var(--g)}\n.bw{position:relative;height:3.6mm;background:#ECE8DD;border-radius:1mm}.bw .b{position:absolute;left:0;top:0;bottom:0;border-radius:1mm}\n.bw .ref{position:absolute;left:80%;top:-1.2mm;bottom:-1.2mm;border-left:1.2px dashed #7A8480}\n.num{font-weight:700;color:var(--g);text-align:right;white-space:nowrap}.num small{color:var(--mute);font-weight:500}\n.low{text-align:center;font-weight:700;color:var(--terra)}.low.z{color:#9AA39F;font-weight:500}\n.stk{display:flex;height:3.6mm;border-radius:1mm;overflow:hidden}.stk span{display:flex;align-items:center;justify-content:center;font-size:6.6pt;font-weight:700}\n.r1{background:#B4674D;color:#fff}.r2{background:#E3B8A6;color:#5B2E20}.r3{background:#EADBBE;color:#5C4A24}.r4{background:#9FC0B2;color:#0B3B30}.r5{background:#073D32;color:#fff}\n.keyrow{display:flex;gap:4mm;flex-wrap:wrap;font-size:7.4pt;color:var(--mute);margin-top:1.6mm;align-items:center}.keyrow i{display:inline-block;width:2.8mm;height:2.8mm;border-radius:.7mm;margin-right:1mm;vertical-align:-.4mm}\n.sd{display:grid;grid-template-columns:1fr 1fr;gap:3.4mm}\n.sdc{background:#fff;border:1px solid #E7E0CF;border-radius:3.2mm;padding:3mm 3.8mm}.sdc.o{background:#FDF8EE;border-color:#EADBC0}\n.sdi{display:grid;grid-template-columns:5mm 1fr;gap:1.4mm 2mm;margin-top:1.8mm;font-size:8.2pt;line-height:1.35}\n.sdi .no{width:4.6mm;height:4.6mm;border-radius:50%;background:var(--g);color:#fff;font-size:7pt;font-weight:800;display:flex;align-items:center;justify-content:center}\n.sdc.o .sdi .no{background:var(--gold);color:var(--g)}\n.sdi b{color:var(--g)}.sdi .m{color:var(--goldd);font-weight:700}\n/* stages */\n.journey{display:grid;grid-template-columns:repeat(4,1fr);gap:2.4mm;position:relative}\n.st{background:#fff;border:1px solid #E7E0CF;border-radius:3.2mm;padding:3mm 3.2mm;position:relative}\n.st.w{background:#FDF8EE;border-color:#D9B887;border-width:1.5px}\n.st .sno{font-size:8pt;font-weight:800;color:var(--goldd)}.st .snm{font-size:10pt;font-weight:800;color:var(--g);margin:.4mm 0 1.4mm;line-height:1.15}\n.st .sv{font-size:20pt;font-weight:800;color:var(--g);line-height:1}.st .sv small{font-size:8.5pt;color:var(--mute);font-weight:600}\n.st .cnt{display:flex;gap:1.4mm;margin:1.8mm 0 1.6mm}.st .cnt span{flex:1;border-radius:1.8mm;padding:1mm 1.2mm;font-size:7.2pt;line-height:1.2;text-align:center}\n.st .cnt .a{background:#E2ECE7;color:var(--g)}.st .cnt .c{background:#F6E7E0;color:#7A3B28}.st .cnt b{display:block;font-size:11pt}\n.st .row{font-size:7.7pt;line-height:1.33;margin-top:1mm}.st .row b{display:block;color:var(--goldd);font-size:7pt;text-transform:uppercase;letter-spacing:.4px}\n.arrow{position:absolute;top:50%;right:-2.6mm;width:2.6mm;height:2.6mm;transform:translateY(-50%) rotate(45deg);border-top:1.5px solid var(--gold);border-right:1.5px solid var(--gold);z-index:2}\n.bott{display:grid;grid-template-columns:30mm 1fr;gap:4mm;background:var(--g);color:#E9E5D8;border-radius:3.4mm;padding:3.4mm 5mm;margin-top:3mm;font-size:8.5pt;line-height:1.4;align-items:center}\n.bott .bn{font-size:24pt;font-weight:800;color:var(--gold);line-height:1}.bott .bn small{display:block;font-size:7.6pt;color:#CFD9D4;font-weight:600;margin-top:1mm}\n.bott b{color:#fff}.bott .k{color:var(--gold)}\n.bars{display:grid;grid-template-columns:64mm 1fr 19mm;align-items:center;column-gap:2.6mm;row-gap:1.3mm;font-size:8.2pt}\n.bars .n{color:var(--g);font-weight:600;line-height:1.2}\n.bars .bw{height:4.2mm}\n.kva{display:grid;grid-template-columns:repeat(4,1fr);gap:0;margin-top:1.6mm}\n.kv{padding:2.4mm 3mm;border-top:3px solid #9FC0B2;background:#fff;font-size:7.9pt;line-height:1.35;position:relative}\n.kv:not(:last-child){border-right:1px solid #ECE6D8}\n.kv.g1{border-top-color:#D4AF7C;background:#FDF8EE}.kv.g2{border-top-color:#B4674D;background:#FBF1EC}\n.kv .t{font-weight:800;color:var(--g);font-size:9pt}.kv .s{font-size:7pt;font-weight:700;letter-spacing:.4px;text-transform:uppercase;margin:.4mm 0 1mm}\n.kv .s.ok{color:#3D7A66}.kv .s.mid{color:var(--goldd)}.kv .s.gap{color:var(--terra)}\n.impl{margin-top:2.8mm;border-left:2mm solid var(--gold);background:#fff;border-radius:2.8mm;padding:2.6mm 4mm;font-size:8.7pt;line-height:1.42}\n/* matrix */\n.alloc{display:grid;grid-template-columns:repeat(3,1fr);gap:2.8mm}\n.al{border-radius:3mm;padding:2.4mm 3.6mm;display:flex;gap:3mm;align-items:center}\n.al b{font-size:19pt;font-weight:800;line-height:1}.al span{font-size:7.8pt;line-height:1.3}.al span strong{display:block;font-size:8.6pt}\n.al.h{background:#F6E7E0;color:#7A3B28}.al.m{background:#FDF3E1;color:#6E5321}.al.l{background:#E2ECE7;color:var(--g)}\ntable.mx{width:100%;border-collapse:collapse;font-size:8pt;margin-top:2.4mm}\ntable.mx th{text-align:left;font-size:7.2pt;color:var(--mute);font-weight:700;text-transform:uppercase;letter-spacing:.3px;padding:1.2mm 1.6mm;border-bottom:1.5px solid #DCD5C3}\ntable.mx td{padding:1.15mm 1.6mm;border-bottom:1px solid #ECE6D8;vertical-align:middle;line-height:1.25}\ntable.mx tr.grp td{background:var(--g);color:#fff;font-weight:700;font-size:7.8pt;padding:.9mm 2mm}\ntable.mx tr.grp td span{color:var(--gold);font-weight:600}\n.nm{font-weight:700;color:var(--g);white-space:nowrap}\n.pill{display:inline-block;border-radius:2mm;padding:.3mm 1.8mm;font-size:7.2pt;font-weight:700;white-space:nowrap}\n.p-r{background:#073D32;color:#fff}.p-n{background:#EADBBE;color:#5C4A24}.p-w{background:#F1D7CC;color:#7A3B28}\n.pr-h{color:#7A3B28;font-weight:800}.pr-m{color:#8A6A2F;font-weight:800}.pr-l{color:var(--g);font-weight:800}\ntable.hm{border-collapse:separate;border-spacing:.8mm;width:100%;font-size:7.6pt;margin-top:1mm}\ntable.hm th{font-size:7pt;color:var(--g);font-weight:800;text-align:center;padding:0 0 .6mm}\ntable.hm th.c{background:none}\ntable.hm td{text-align:center;border-radius:1mm;height:4.6mm;font-weight:700}\ntable.hm td.n{text-align:left;font-weight:700;color:var(--g);background:none;white-space:nowrap;padding-right:1mm}\ntable.hm td.sc{background:#fff;border:1px solid #E7E0CF;color:var(--g)}\ntable.hm tr.gap td{height:1mm}\n.hmk{display:flex;justify-content:space-between;gap:4mm;font-size:7pt;color:var(--mute);margin-top:1mm;flex-wrap:wrap}\n/* resume / tables */\n.rb .grp{font-size:7.4pt;font-weight:800;color:var(--goldd);text-transform:uppercase;letter-spacing:.5px;margin:1.6mm 0 .6mm}\ntable.cap{width:100%;border-collapse:collapse;font-size:8.1pt}\ntable.cap th{text-align:left;font-size:7.2pt;color:#fff;background:var(--g);padding:1.4mm 2.2mm;font-weight:700}\ntable.cap th:first-child{border-radius:2mm 0 0 0}table.cap th:last-child{border-radius:0 2mm 0 0}\ntable.cap td{padding:1.6mm 2.2mm;border-bottom:1px solid #ECE6D8;vertical-align:top;line-height:1.33;background:#fff}\ntable.cap td:first-child{font-weight:700;color:var(--g);width:33mm}\n.spec{display:grid;grid-template-columns:1.2fr 1fr;gap:3.4mm}\n.spc{background:#fff;border:1px solid #E7E0CF;border-radius:3.2mm;padding:3mm 3.8mm;font-size:8.1pt}\n.spc .hd{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:1.2mm}\n.spc ul{list-style:none}.spc li{position:relative;padding-left:3.6mm;margin:.9mm 0;line-height:1.33}\n.spc li:before{content:'';position:absolute;left:0;top:1.5mm;width:1.5mm;height:1.5mm;border-radius:50%;background:var(--g)}\n.spc li.pr:before{background:var(--gold)}.spc li.pr{color:#5C4A24}\n.ip{display:grid;grid-template-columns:repeat(5,1fr);gap:2mm}\n.ipc{background:#fff;border:1px solid #E7E0CF;border-radius:3mm;padding:2.4mm 2.6mm;font-size:7.7pt;line-height:1.32}\n.ipc .t{font-weight:800;color:var(--g);font-size:8.2pt;margin-bottom:.8mm;line-height:1.2}.ipc .m{font-weight:800;color:var(--goldd);font-size:10pt}\n.concl{margin-top:2.4mm;background:var(--g);color:#E9E5D8;border-radius:3mm;padding:2.6mm 4mm;font-size:8.5pt}.concl b{color:var(--gold)}\n/* action */\ntable.act{width:100%;border-collapse:collapse;font-size:7.9pt}\ntable.act th{text-align:left;font-size:7pt;color:var(--mute);font-weight:700;text-transform:uppercase;letter-spacing:.3px;padding:1.2mm 1.6mm;border-bottom:1.5px solid #DCD5C3}\ntable.act td{padding:1.5mm 1.6mm;border-bottom:1px solid #ECE6D8;vertical-align:top;line-height:1.3}\ntable.act td:first-child{font-weight:700;color:var(--g)}\n.lv{display:inline-block;border-radius:1.6mm;padding:.2mm 1.6mm;font-size:7pt;font-weight:700}\n.lv.h{background:#073D32;color:#fff}.lv.m{background:#EADBBE;color:#5C4A24}.lv.l{background:#E2ECE7;color:var(--g)}\n.road{display:grid;grid-template-columns:repeat(4,1fr);gap:2.2mm;position:relative}\n.rd{background:#fff;border:1px solid #E7E0CF;border-radius:3mm;padding:2.6mm 3mm;font-size:7.8pt;position:relative}\n.rd .when{font-size:13pt;font-weight:800;color:var(--g);line-height:1}.rd .when small{font-size:7.4pt;color:var(--mute);font-weight:600}\n.rd .ttl{font-size:7.6pt;font-weight:800;color:var(--goldd);text-transform:uppercase;letter-spacing:.4px;margin:.8mm 0 1mm}\n.rd ul{list-style:none}.rd li{position:relative;padding-left:3mm;margin:.6mm 0;line-height:1.3}.rd li:before{content:'\u203a';position:absolute;left:0;color:var(--gold);font-weight:800}\n.rd:first-child{border-top:3px solid var(--g)}.rd:nth-child(2){border-top:3px solid #3D7A66}.rd:nth-child(3){border-top:3px solid #9FC0B2}.rd:nth-child(4){border-top:3px solid var(--gold)}\ntable.met{width:100%;border-collapse:collapse;font-size:8pt}\ntable.met th{text-align:left;font-size:7pt;color:#fff;background:var(--g);padding:1.3mm 2mm;font-weight:700}\ntable.met td{padding:1.3mm 2mm;border-bottom:1px solid #ECE6D8;background:#fff;line-height:1.28}\ntable.met td:first-child{font-weight:700;color:var(--g)}\ntable.met td.base{font-weight:700}table.met td.tgt{color:#8A6A2F;font-weight:700}\n.own{display:grid;grid-template-columns:repeat(5,1fr);gap:2mm}\n.ow{background:#fff;border:1px solid #E7E0CF;border-radius:2.8mm;padding:2.2mm 2.6mm;font-size:7.5pt;line-height:1.3}\n.ow b{display:block;color:var(--g);font-size:8pt;margin-bottom:.6mm;line-height:1.2}\n.first{margin-top:2.4mm;background:#FDF8EE;border:1px solid #EADBC0;border-radius:3mm;padding:2.4mm 4mm;font-size:8.5pt}.first b{color:var(--g)}\n/* page 8 */\n.map{display:grid;grid-template-columns:1fr 6mm 1fr 6mm 1fr;align-items:stretch;row-gap:1.3mm;font-size:8pt}\n.map .h{font-size:7.2pt;font-weight:800;color:var(--goldd);text-transform:uppercase;letter-spacing:.4px;padding-bottom:.6mm}\n.map .c{background:#fff;border:1px solid #E7E0CF;border-radius:2.4mm;padding:1.4mm 2.6mm;line-height:1.25;display:flex;align-items:center}\n.map .c.i{background:var(--g);color:#fff;font-weight:700;border-color:var(--g)}.map .c.o{background:#FDF8EE;border-color:#EADBC0}\n.map .ar{display:flex;align-items:center;justify-content:center;color:var(--gold);font-weight:800;font-size:11pt}\n.map .c small{color:var(--goldd);font-weight:700;margin-left:auto;padding-left:2mm;white-space:nowrap}\n.svc{display:grid;grid-template-columns:repeat(3,1fr);gap:2.4mm}\n.sv{background:#fff;border:1px solid #E7E0CF;border-radius:3mm;padding:2.6mm 3mm;font-size:7.7pt;line-height:1.33;position:relative}\n.sv.hi{border:1.5px solid var(--gold);background:#FDF8EE}\n.sv .ic{display:flex;align-items:center;gap:2mm;margin-bottom:1mm}.sv .ic svg{flex:none}\n.sv .ic b{color:var(--g);font-size:8.6pt;line-height:1.15}.sv .ic span{font-size:7.4pt;font-weight:800;color:var(--goldd)}\n.sv .tag{position:absolute;top:2.2mm;right:2.4mm;font-size:6.4pt;font-weight:800;background:var(--g);color:var(--gold);border-radius:1.4mm;padding:.3mm 1.4mm;letter-spacing:.3px}\n.prod{display:grid;grid-template-columns:repeat(4,1fr);gap:2.2mm}\n.pd{background:var(--g);color:#DCE4E0;border-radius:3mm;padding:2.6mm 3mm;font-size:7.5pt;line-height:1.32}.pd b{display:block;color:var(--gold);font-size:8.8pt;margin-bottom:.8mm}\n.cyc{display:flex;align-items:center;gap:1.6mm;margin-top:1.4mm}\n.cyc .s{flex:1;text-align:center;background:#fff;border:1px solid #E7E0CF;border-radius:6mm;padding:1.6mm 1mm;font-weight:800;color:var(--g);font-size:8.4pt}\n.cyc .s.b{background:var(--g);color:#fff;border-color:var(--g)}\n.cyc .a{color:var(--gold);font-weight:800}\n.about{display:grid;grid-template-columns:1.25fr 1fr;gap:3.4mm;margin-top:2.6mm}\n.ab{background:#fff;border:1px solid #E7E0CF;border-radius:3mm;padding:3mm 3.8mm;font-size:8.2pt;line-height:1.4}\n.ab .tl{font-weight:800;color:var(--goldd);font-style:italic;margin-top:1.2mm}\n.close{background:var(--g);color:#E9E5D8;border-radius:3mm;padding:3mm 4mm;font-size:8.3pt;line-height:1.42}\n.close .q{font-size:10.2pt;font-weight:700;color:#fff;line-height:1.35;border-left:2px solid var(--gold);padding-left:3mm;margin-bottom:1.8mm}\n.close .ct{color:var(--gold);font-weight:700;margin-top:1.4mm}\n.copy{font-size:6.8pt;color:#8A938F;margin-top:2mm;line-height:1.3}\n.meth{margin-top:2.6mm;background:#fff;border:1px dashed #D6CDB7;border-radius:3mm;padding:2.2mm 3.6mm;font-size:7.6pt;line-height:1.38;color:#4F5D59}\n.meth b{color:var(--g)}\ntable.mx th.hh{text-align:center;width:17mm;line-height:1.15}\ntable.mx td.hc{text-align:center;font-weight:800;border-radius:1.2mm;border:1.5px solid #F8F5EE;padding:1mm .8mm}\ntable.mx td{padding:1.25mm 1.6mm}\n.comp{flex-wrap:wrap;gap:1.6mm 2.4mm}\n.bars{row-gap:1mm}.bars .bw{height:3.8mm}\ntable.act td{padding:1.15mm 1.6mm}\n.own{grid-template-columns:repeat(5,1fr)}.ow{padding:1.8mm 2.4mm}\n.map{row-gap:1mm}.map .c{padding:1.1mm 2.4mm}\n.sv{padding:2.2mm 2.8mm}\n.about{margin-top:2.2mm}.ab,.close{padding:2.6mm 3.4mm}\ntable.mx{font-size:7.8pt}table.mx td{padding:.9mm 1.4mm;line-height:1.2}table.mx td.hc{padding:.7mm .4mm}\ntable.mx th.hh{width:auto}\n.cycw{display:grid;grid-template-columns:44mm 1fr;align-items:center;column-gap:3mm}.cycw h3{margin:0}.cycw .cyc{margin:0}.cycw .note{grid-column:1/3;margin-top:1mm}\n.cyc .s{padding:1.2mm 1mm;font-size:8pt}\n.svc{gap:2mm}.sv .ic svg{width:6mm;height:6mm}\n.pd{padding:2.2mm 2.8mm}.prod{gap:2mm}\n.page h1+.sub{margin-bottom:2.6mm}\n.map .c{min-height:7mm}\n.map{grid-template-columns:1.15fr 5mm 1fr 5mm .95fr}.map .c{min-height:6mm;padding:.9mm 2.4mm}\n.sv{font-size:7.5pt;line-height:1.3}\n.road .rd{padding:2.2mm 2.6mm}.rd li{margin:.4mm 0}\n.ow{font-size:7.2pt}\ntable.met td{padding:1.1mm 2mm}\n.spc{padding:2.6mm 3.4mm}.spc li{margin:.6mm 0}\ntable.cap td{padding:1.2mm 2.2mm}\n.rb .bars{grid-template-columns:86mm 1fr 19mm}\n.pchart{row-gap:1mm}\ntable.act{font-size:7.7pt}table.act td{padding:1mm 1.6mm}\n.rd{font-size:7.5pt}.rd .ttl{margin:.6mm 0 .6mm}\n.own.mt{margin-top:2.6mm}.first{margin-top:2mm;padding:2mm 3.6mm}\n.page .mt{margin-top:2.8mm}\n.close .q{font-size:9.6pt}.ab{font-size:7.9pt}\n.prod .pd{font-size:7.3pt}\n.svc .sv{padding:2mm 2.6mm}\n/* use spare space for readability */\ntable.mx{font-size:8.4pt}table.mx td{padding:1.35mm 1.5mm}table.mx td.hc{padding:1.1mm .4mm}\n.p5 .alloc .al{padding:3mm 3.8mm}\n.rb .bars{row-gap:1.6mm}.rb .bars .bw{height:4.4mm}.rb .bars{font-size:8.6pt}\ntable.cap{font-size:8.5pt}table.cap td{padding:1.6mm 2.4mm}\n.spc{font-size:8.4pt}\n.kv{font-size:8.2pt}.impl{font-size:9pt}\n.leg{font-size:8.2pt;white-space:nowrap}\n.comp{flex-wrap:nowrap;gap:1.6mm;font-size:7.9pt;padding:2.2mm 3.4mm}.comp .chip{padding:.5mm 1.8mm}\n.svv{font-size:20pt;font-weight:800;color:var(--g);line-height:1}.svv small{font-size:8.5pt;color:var(--mute);font-weight:600}\n.p4bars,.page .card .bars{grid-template-columns:78mm 1fr 19mm}\n.rb .bars{grid-template-columns:86mm 1fr 19mm}\ntable.mx{font-size:8.1pt}table.mx th.hh{font-size:7.2pt}\n.kva{margin-top:.4mm}\n.bars{row-gap:.85mm}.page .card .bars .bw{height:3.6mm}.journey .st{padding:2.6mm 3mm}\n/* v2 additions */\n.lock{display:flex;align-items:center;justify-content:center;gap:7mm;margin:4mm auto 0}\n.lock .lmcc{width:38mm}\n.lock .lx{font-size:24pt;font-weight:300;color:var(--gold);line-height:1}\n.lock .lbv{background:#fff;border-radius:3mm;padding:2.4mm 3mm;display:flex;align-items:center}.lock .lbv img{height:26mm;display:block}\n.dn{display:flex;flex-direction:column}.dnc{display:flex;justify-content:center;margin:1mm 0 1.6mm}\n.leg2{display:flex;justify-content:space-between;gap:1.6mm;font-size:8pt;border-top:1px solid var(--line);padding-top:2mm}\n.leg2 div{display:flex;flex-direction:column;align-items:flex-start}.leg2 i{display:inline-block;width:3mm;height:3mm;border-radius:1mm;margin-bottom:.6mm}\n.leg2 b{color:var(--g);font-size:8pt;white-space:nowrap}.leg2 span{color:var(--mute);font-size:7.8pt}\ntable.cap tr.hlr td{background:#FBF1EC}table.cap tr.hlr td:first-child{color:#7A3B28}\ntable.act tr.crit td{background:#FBF1EC}table.act tr.crit td:first-child{color:#7A3B28}\n.eng{margin-top:2.4mm;background:var(--g);color:#E9E5D8;border-radius:3mm;padding:2.4mm 4mm;font-size:8.6pt;line-height:1.4;border-left:2.4mm solid var(--gold)}\n.eng b{color:var(--gold)}\n.rd li b{color:#7A3B28}\n.own2{display:flex;flex-wrap:wrap;gap:1mm 3.4mm;align-items:baseline;background:#fff;border:1px solid #E7E0CF;border-radius:3mm;padding:2mm 3.6mm;font-size:7.8pt}\n.own2 b{color:var(--goldd);text-transform:uppercase;font-size:7.4pt;letter-spacing:.5px}.own2 i{font-style:normal;font-weight:800;color:var(--g)}\n/* larger type where the simplified pages have room */\n.big .sub{font-size:10pt}.big .note{font-size:8.7pt}\n.p2 .kpi .d{font-size:8.3pt}.p2 .kpi .l{font-size:9pt}.p2 .in{font-size:9.4pt;padding:3.6mm 4.2mm}.p2 .exec{font-size:10pt;padding:3.6mm 4.6mm}.p2 .leg2 b{font-size:8.6pt}.p2 .leg2 span{font-size:8.4pt}\n.p2 .kpis{gap:3.2mm}.p2 .kpi{padding:3.4mm 4mm}.p2 .comp{font-size:8.8pt;padding:2.8mm 4mm}\n.p3 .pil .r{font-size:8.9pt}.p3 .pil .nm{font-size:10.4pt}.p3 .pchart{font-size:8.9pt;row-gap:1.7mm}.p3 .bw{height:4.2mm}.p3 .stk{height:4.2mm}.p3 .sdi{font-size:9pt;row-gap:2.4mm}.p3 .pil{padding:3.8mm 4.4mm}\n.p4 .st .row{font-size:8.6pt}.p4 .st .snm{font-size:10.6pt}.p4 .bott{font-size:9.4pt;padding:4mm 5mm}.p4 .bars{font-size:9pt;row-gap:1.5mm}.p4 .kv{font-size:8.8pt;padding:3mm 3.4mm}.p4 .impl{font-size:9.6pt}.p4 .journey .st{padding:3.2mm 3.4mm}\n.p5 table.mx{font-size:8.8pt}.p5 table.mx td{padding:1.7mm 1.5mm}.p5 .meth{font-size:8.4pt}.p5 .al span{font-size:8.6pt}\n.eng{margin-top:2mm}\ntable.act td{padding:.85mm 1.6mm}.rd li{margin:.25mm 0}.road .rd{padding:2mm 2.6mm}table.met td{padding:.95mm 2mm}.own2{padding:1.7mm 3.4mm}.first{padding:1.8mm 3.6mm;margin-top:1.8mm}\n";
  var CONTACT = 'support@mycareercompany.com · www.mycareercompany.com · +91 8928998375';
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var GOOGLE_FONT = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>' +
    '<link href="https://fonts.googleapis.com/css2?family=Montserrat:ital,wght@0,100..900;1,100..900&display=swap" rel="stylesheet">';
  var r0 = Core.r0, fmt = Core.fmt, fixed = Core.fixed, P = Core.P, SEC = Core.SEC, PARAMS = Core.PARAMS, SHORT = Core.SHORT, WORD = Core.WORD;

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function f2(x) { return x.toFixed(2); }
  function pnum(x) { var s = String(x); return s.indexOf('.') >= 0 ? s : s + '.0'; }       // Python str(float)
  function pyf(x) { return Number.isInteger(x) ? pnum(x) : String(x); }                     // f-string of a float
  function dateLong(d) { return d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }
  function dateShort(d) { return d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()]; }
  function plabel(p) { return p === 'Self-introduction (TMAY)' ? 'Self-introduction <i class="tmay">tell me about yourself</i>' : esc(p); }
  function doc(title, css, body, fontHead) {
    return '<!doctype html><html lang="en-IN"><head><meta charset="utf-8"><title>' + esc(title) + '</title>' + (fontHead == null ? GOOGLE_FONT : fontHead) +
      '<style>' + css + '</style></head><body>' + body + '</body></html>';
  }

  // ======================================================================= STUDENT REPORT
  function ring(score, label, size, stroke, dark) {
    var r = (size - stroke) / 2, c = 2 * Math.PI * r, v = c * score / 100;
    var track = dark ? 'rgba(255,255,255,.16)' : '#E5E2D8', num = dark ? '#FFFFFF' : '#073D32';
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '">\n' +
      '      <circle cx="' + pyf(size / 2) + '" cy="' + pyf(size / 2) + '" r="' + pyf(r) + '" fill="none" stroke="' + track + '" stroke-width="' + stroke + '"/>\n' +
      '      <circle cx="' + pyf(size / 2) + '" cy="' + pyf(size / 2) + '" r="' + pyf(r) + '" fill="none" stroke="#D4AF7C" stroke-width="' + stroke + '" stroke-linecap="round"\n' +
      '        stroke-dasharray="' + v.toFixed(2) + ' ' + c.toFixed(2) + '" transform="rotate(-90 ' + pyf(size / 2) + ' ' + pyf(size / 2) + ')"/>\n' +
      '      <text x="50%" y="' + pyf(size * 0.50) + '" text-anchor="middle" font-family="Montserrat" font-weight="800" font-size="' + pyf(size * 0.28) + '" fill="' + num + '">' + Math.round(score) +
      '<tspan font-size="' + pyf(size * 0.12) + '" font-weight="500">/100</tspan></text>\n' +
      '      <text x="50%" y="' + pyf(size * 0.66) + '" text-anchor="middle" font-family="Montserrat" font-weight="700" font-size="' + pyf(size * 0.075) + '" letter-spacing="1.5" fill="#C9A46A">' + esc(label.toUpperCase()) + '</text>\n' +
      '    </svg>';
  }
  function bar(v) { return '<div class="track"><div class="fill" style="width:' + fixed(v / 100 * 100, 1) + '%;background:#073D32"></div></div>'; }
  function dots(v) { var s = '<span class="dots">'; for (var i = 1; i <= 5; i++) s += '<i class="' + (i <= v ? 'on' : '') + '"></i>'; return s + '</span>'; }

  /** d = { displayName, programme, institute, background, roleDiscussed, domain, panelist, twoPanelists, date (Date),
   *        session, strengths[], improve[], oi, oiText, verdict, facts (Core.computeFacts), n (narrative) }
   *  assets = { logoFull, logoMark } (URLs or data URLs). opts = { fontHead, fit } */
  function studentReport(d, assets, opts) {
    opts = opts || {};
    var f = d.facts, n = d.n, R = f.ratings, score = f.score, band = f.band, verdict = d.verdict;
    var date_s = dateLong(d.date), name = d.displayName, pl = !!d.twoPanelists;
    var P1 = pl ? 'Panelists' : 'Panelist', yp = pl ? "your panelists'" : "your panelist's";
    function hdr(sec) {
      return '<div class="hdr"><div class="hl"><img src="' + assets.logoMark + '"><b>Mock Personal Interview Report</b></div>\n        <div class="hr">' + esc(name) + ' &nbsp;|&nbsp; ' + esc(sec) + '</div></div>';
    }
    function foot(k) { return '<div class="ftr"><span>Confidential. Mock PI on ' + date_s + '; a snapshot of one practice interview, not a prediction or guarantee of any placement outcome.</span><b>' + k + '</b></div>'; }

    // ---------- PAGE 1: cover
    var p1 = '<section class="page cover">\n      <img class="clogo" src="' + assets.logoFull + '">\n      <div class="ctitle">MOCK PERSONAL INTERVIEW</div><div class="csub">Student report</div>\n' +
      '      <div class="cring">' + ring(score, verdict, 250, 20, true) + '</div>\n      <div class="cname">' + esc(name) + '</div>\n' +
      '      <div class="cmeta">' + esc(d.programme) + ', ' + esc(d.institute) + ' · Final placements</div>\n      <div class="cgrid">\n' +
      '        <div class="cl"><b>Interviewed</b>' + date_s + '</div><div class="cc"><b>Domain</b>' + esc(d.domain) + '</div><div class="cr"><b>' + P1 + '</b>' + esc(d.panelist) + '</div></div>\n' +
      '      <div class="ctag">Know where you stand. Know what to do next.</div></section>';

    // ---------- PAGE 2: at a glance
    var secs = ['A', 'B', 'C'].map(function (k) { return '<div class="srow"><span>' + SEC[k] + '</span>' + bar(f.sec[k] * 20) + '<b>' + r0(f.sec[k] * 20) + '</b></div>'; }).join('');
    var bv = f.bv, wv = f.wv;
    var pos;
    if (band === 'Ready') pos = (Math.abs(score - 80) < 1e-9 ? 'You are exactly on the Ready line (80)' : 'You are ' + fmt(score - 80) + ' points above the Ready line (80)') + ' and no parameter is rated 2 or below.';
    else if (band === 'Nearly ready') pos = score >= 80 ? 'Your average clears 80, but a rating of 2 or below keeps the score-based check at Nearly ready.' : 'You are ' + fmt(80 - score) + ' points below the Ready line (80).';
    else pos = 'You are ' + fmt(60 - score) + ' points below Nearly ready (60).';
    var mism = band === verdict ? '' : ' ' + yp.charAt(0).toUpperCase() + yp.slice(1) + ' verdict, <b>' + esc(verdict) + '</b>, is the official one.';
    var note = 'Exact score ' + fmt(score) + '. ' + pos + ' Score-based check: <b>' + band + '</b>.' + mism;
    var oiWord = d.oiText.split('–').pop().trim();
    var p2 = '<section class="page">' + hdr('Your interview at a glance') + '\n      <h1>Your interview at a glance</h1>\n' +
      '      <div class="card glance"><div class="gl">' + ring(score, verdict, 150, 13, false) + '</div>\n' +
      '        <div class="gr"><div class="ey">PANEL SCORE</div><p class="lead">12 parameters rated 1–5 by ' + (pl ? 'your panelists' : 'your panelist') + ', shown out of 100.</p>\n' +
      '          <h3>Summary</h3><p>' + esc(n.summary) + '</p></div>\n        <div class="secs">' + secs + '</div></div>\n' +
      '      <h3 class="mt">Where ' + r0(score) + ' sits</h3>\n' +
      '      <div class="scale"><div class="z z1" style="width:60%">Needs work</div><div class="z z2" style="width:20%">Nearly ready</div><div class="z z3" style="width:20%">Ready</div>\n' +
      '        <div class="mk" style="left:' + pyf(score) + '%"><span>' + r0(score) + '</span></div></div>\n' +
      '      <div class="ticks"><span style="left:0">0</span><span style="left:60%">60</span><span style="left:80%">80</span><span style="left:100%">100</span></div>\n' +
      '      <p class="note">' + note + '</p>\n      <div class="cards3">\n' +
      '        <div class="c3 c-green"><h4>Build on</h4><div class="big">' + r0(bv) + '</div><div class="bl">' + esc(f.bestNames) + '</div><p>' + esc(n.build_on_text) + '</p></div>\n' +
      '        <div class="c3 c-gold"><h4>Fix first</h4><div class="big gold">' + r0(wv) + '</div><div class="bl">' + esc(f.worstNames) + '</div><p>' + esc(n.fix_first_text) + '</p></div>\n' +
      '        <div class="c3 c-green"><h4>' + (pl ? 'Panel verdict' : 'Panelist verdict') + '</h4><div class="verdict">' + esc(verdict) + '</div><div class="bl">Overall impression ' + d.oi + '/5 · ' + esc(oiWord) + '</div><p>' + esc(n.verdict_text) + '</p></div></div>\n' +
      '      <div class="meta">\n' +
      '        <div><b>Programme</b>' + esc(d.programme) + ', ' + esc(d.institute) + '</div><div><b>Background</b>' + esc(d.background) + '</div><div><b>Domain</b>' + esc(d.domain) + '</div>\n' +
      '        <div><b>Interview</b>' + dateShort(d.date) + ' · ' + esc(d.session) + '</div><div><b>' + P1 + '</b>' + esc(d.panelist) + '</div><div><b>Role discussed</b>' + esc(d.roleDiscussed) + '</div></div>\n' +
      '      ' + foot(2) + '</section>';

    // ---------- PAGE 3: stages + missing points
    function stag(v) {
      if (v === wv) return ['Fix first', 't-gold', '#D4AF7C'];
      if (v >= 90) return ['Strength', 't-dark', '#073D32'];
      if (v >= 75) return ['Solid', 't-pale', '#6F9C8B'];
      if (v >= 60) return ['Developing', 't-pale2', '#9DB5AB'];
      return ['Gap', 't-gold', '#D9B887'];
    }
    var stageHtml = f.stages.map(function (s, i) {
      var t = stag(s.v);
      return '<div class="stage"><div class="sn">' + (i + 1) + '</div><div class="sb"><div class="st"><b>' + esc(s.name) + '</b> <span>' + esc(s.sub) + '</span></div>\n' +
        '        <div class="track big"><div class="fill" style="width:' + pyf(Math.max(s.v, 6)) + '%;background:' + t[2] + '"><em>' + r0(s.v) + '</em></div></div>\n' +
        '        <div class="sf">' + s.ps.map(plabel).join(' + ') + '</div></div>\n        <div class="tag ' + t[1] + '">' + t[0] + '</div></div>';
    }).join('');
    var wn = n.weak_notes || {};
    function rtag(v) { return v <= 2 ? 'Weak link' : (v === 3 ? 'Build up' : 'Room to grow'); }
    var flagHtml = f.flagged.map(function (p) { return '<div class="wrow wf"><div class="wn"><b>' + plabel(p) + '</b><span class="tag t-gold">Flagged by panel</span></div><p>' + esc(wn[p] || '') + '</p></div>'; }).join('');
    var othHtml = f.others.map(function (p) { return '<div class="orow"><div class="wn"><b>' + plabel(p) + '</b><span class="tag ' + (R[p] <= 2 ? 't-gold2' : 't-pale2') + '">' + rtag(R[p]) + '</span></div><p>' + esc(wn[p] || '') + '</p></div>'; }).join('');
    var compact = f.others.length >= 5 ? 'compact' : '';
    var missHtml = (f.flagged.length ? '<div class="flagrow n' + f.flagged.length + '">' + flagHtml + '</div>' : '') + (f.others.length ? '<div class="others ' + compact + '">' + othHtml + '</div>' : '');
    var strengthsHtml = d.strengths.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
    var improveHtml = d.improve.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
    var p3 = '<section class="page ' + (compact ? 'tight' : '') + '">' + hdr('Stage by stage') + '\n      <h1>How you did, stage by stage</h1>\n' +
      '      <p class="intro">Each stage blends the panel ratings that decide it. The weakest stage is where an offer is most at risk.</p>\n' +
      '      <div class="stages">' + stageHtml + '</div>\n' +
      '      <div class="callout"><div class="cn">' + r0(wv) + '</div><div><b>' + esc(n.stage_callout_bold) + '</b> ' + esc(n.stage_callout) + '</div></div>\n' +
      '      <h2>Where the missing points are</h2>\n      <p class="intro">' + esc(n.weak_intro) + '</p>\n      <div class="weak2">' + missHtml + '</div>\n' +
      '      <div class="sw"><div class="swc g"><h4>Your strengths</h4><ul class="chk">' + strengthsHtml + '</ul></div>\n' +
      '        <div class="swc o"><h4>Areas to improve</h4><ul class="arr">' + improveHtml + '</ul></div></div>\n      ' + foot(3) + '</section>';

    // ---------- PAGE 4: parameters
    var prow = '';
    ['A', 'B', 'C'].forEach(function (k) {
      prow += '<tr class="sec"><td colspan="3">' + SEC[k] + ' <span>· ' + r0(f.sec[k] * 20) + '/100</span></td></tr>';
      PARAMS.forEach(function (x) {
        if (x.sec !== k) return; var p = x.label, v = R[p];
        prow += '<tr><td class="pn">' + plabel(p) + '</td><td class="pr">' + dots(v) + '<b>' + v + '</b><span>' + WORD[v] + '</span></td><td class="pe">' + esc((n.evidence || {})[p] || '') + '</td></tr>';
      });
    });
    var p3b = '<section class="page">' + hdr('Parameter by parameter') + '\n      <h1>Parameter by parameter</h1>\n' +
      '      <p class="intro">Ratings are ' + yp + ', on the scale 1 Not evident · 2 Below expectations · 3 Acceptable for a fresher · 4 Good · 5 Placement-ready. The right-hand column explains each rating.</p>\n' +
      '      <table class="ptab"><thead><tr><th>Parameter</th><th>Panel rating</th><th>What the interview showed</th></tr></thead><tbody>' + prow + '</tbody></table>\n' +
      '      <div class="pfb"><h3>' + (pl ? "Panelists' feedback" : "Panelist's feedback") + '</h3><p>' + esc(n.panel_feedback) + '</p></div>\n      ' + foot(4) + '</section>';

    // ---------- PAGE 5: walkthrough
    var lab = { 'Strong': 't-dark', 'Good': 't-pale', 'Adequate': 't-pale2', 'Work on': 't-gold', 'Coached': 't-out' };
    var cnt = {}; Object.keys(lab).forEach(function (k) { cnt[k] = n.walkthrough.filter(function (w) { return w.label === k; }).length; });
    var wk = n.walkthrough.map(function (w, i) {
      return '<div class="wi"><div class="wt"><span class="qn">' + (i + 1) + '</span><b>' + esc(w.topic) + '</b><span class="tag ' + lab[w.label] + '">' + w.label + '</span></div>\n' +
        '        <p><span class="k">Worked:</span> ' + esc(w.worked) + '</p><p><span class="k g">Next time:</span> ' + esc(w.next) + '</p></div>';
    }).join('');
    var legend = Object.keys(lab).filter(function (k) { return cnt[k]; }).map(function (k) { return '<span class="tag ' + lab[k] + '">' + k + '</span> ' + cnt[k]; }).join('');
    var p4 = '<section class="page">' + hdr('What happened in the interview') + '\n      <h1>What happened in the interview</h1>\n' +
      '      <p class="intro">Every topic discussed, in order, with what landed and what to change.</p>\n      <div class="legend">' + legend + '</div>\n' +
      '      <div class="wgrid">' + wk + '</div>\n      ' + foot(5) + '</section>';

    // ---------- PAGE 6: resume + plan + about
    var plan = n.plan.map(function (x) { return '<li><b>' + esc(x.title) + '</b><span class="pt">' + esc(x.tag) + '</span>' + esc(x.text) + '</li>'; }).join('');
    var p5 = '<section class="page">' + hdr('Resume and next steps') + '\n      <h1>Your resume, and what to do next</h1>\n      <div class="two">\n' +
      '        <div class="card pad"><h3>Resume review</h3><p class="small">Checked against what you said in the interview.</p>\n' +
      '          <h5>Working for you</h5><ul class="dot g">' + n.resume_working.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>\n' +
      '          <h5>Holding you back</h5><ul class="dot o">' + n.resume_fix.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>\n' +
      '          <h5>Rewrite your strongest line</h5><div class="rw"><div class="b"><span>Now</span>' + esc(n.rewrite_before) + '</div>\n' +
      '          <div class="a"><span>Try</span>' + esc(n.rewrite_after) + '</div><p class="small">' + esc(n.rewrite_note) + '</p></div></div>\n' +
      '        <div class="card pad"><h3>Before your next interview</h3><p class="small">In order of what the panel flagged and what moves your score.</p>\n' +
      '          <ol class="plan">' + plan + '</ol><p class="pnote">' + esc(n.plan_note) + '</p></div></div>\n      <div class="b2">\n' +
      '        <div class="card about"><h3>About this report</h3>\n' +
      '          <p><b>Scoring:</b> 12 parameters rated 1–5, equal weight. Score = average × 20. Ready = 80+ with no rating of 2 or below; Nearly ready = 60–79; Needs work = below 60. The verdict is the ' + (pl ? "panel's" : "panelist's") + '.</p>\n' +
      '          <p><b>Limits:</b> one 30-minute practice interview with ' + (pl ? 'two panelists' : 'one panelist') + '; a snapshot, not a prediction.</p>\n' +
      '          <p class="cont">' + CONTACT + '</p></div></div>\n      ' + foot(6) + '</section>';

    var fitCss = opts.fit ? FIT_CSS[Math.min(opts.fit, FIT_CSS.length - 1)] : '';
    return doc('Mock PI Report – ' + name, REPORT_CSS + fitCss, p1 + p2 + p3 + p3b + p4 + p5, opts.fontHead);
  }
  // progressive tightening used only if a page overflows (fit level stored with the report)
  var FIT_CSS = ['',
    '.page{padding:11mm 15mm 13mm}.wi p,.pe,.pfb p,.wrow p,.orow p,ul.dot li,ol.plan li{font-size:8pt!important;line-height:1.3!important}',
    '.page{padding:10mm 14mm 12mm}h1{font-size:19pt!important;margin:3mm 0 2mm!important}.wi p,.pe,.pfb p,.wrow p,.orow p,ul.dot li,ol.plan li,.c3 p{font-size:7.6pt!important;line-height:1.26!important}.wi{padding:2mm 3mm!important}',
    '.page{padding:9mm 13mm 11mm}h1{font-size:17pt!important;margin:2mm 0 1.5mm!important}.wi p,.pe,.pfb p,.wrow p,.orow p,ul.dot li,ol.plan li,.c3 p,.rw div{font-size:7.2pt!important;line-height:1.22!important}.wi{padding:1.6mm 2.6mm!important;margin-bottom:2mm!important}'];

  // ======================================================================= INSTITUTIONAL REPORT
  var COL = { 'Ready': '#073D32', 'Nearly ready': '#D4AF7C', 'Needs work': '#B4674D' };
  function heat(v) { return v >= 80 ? ['#073D32', '#fff'] : v >= 70 ? ['#9FC0B2', '#0B3B30'] : v >= 60 ? ['#EADBBE', '#5C4A24'] : v >= 45 ? ['#E3B8A6', '#5B2E20'] : ['#B4674D', '#fff']; }
  function pcol(v) { v = Core.pyRound(v, 1); return v >= 3.5 ? '#073D32' : (v >= 3.0 ? '#D4AF7C' : '#B4674D'); }
  function i0(x) { return r0(x); }
  function d1(x) { return fixed(x, 1); }
  function plab(p) { return p === 'Self-introduction (TMAY)' ? 'Self-introduction <i style="font-weight:500;color:#8A6A2F">(tell me about yourself)</i>' : esc(p); }
  function nmp(p) { return p === 'Self-introduction (TMAY)' ? 'Self-introduction' : p; }
  function lv(x) { return '<span class="lv ' + x.charAt(0).toLowerCase() + '">' + x + '</span>'; }
  var SN = { 'First impression': 'First Impression', 'Communication': 'Communication', 'Domain & experience': 'Domain & Experience', 'Role & HR': 'Role & HR' };
  var DESC = { High: 'Immediate personalised attention required', Moderate: 'Targeted development required', Low: 'Refinement and interview practice required' };
  // phrases used by the deterministic sentences
  var GOOD_PHRASE = { 'Body language': 'show confident body language', 'Communication skills': 'communicate clearly', 'English articulation & fluency': 'speak fluent English',
    'Confidence': 'stay composed', 'Grooming & online etiquette': 'present professionally online', 'Structured thinking': 'structure answers well',
    'Domain knowledge': 'show strong domain basics', 'Company & industry awareness': 'know their target companies', 'Self-introduction (TMAY)': 'give a good self-introduction',
    'CV knowledge': 'explain their CV well', 'HR question handling': 'handle HR questions well', 'Listening & follow-ups': 'answer to the point' };
  var LOW_PHRASE = { 'Body language': ['Body language', 'is'], 'Communication skills': ['Communication', 'is'], 'English articulation & fluency': ['English fluency', 'is'],
    'Confidence': ['Composure under questioning', 'is'], 'Grooming & online etiquette': ['Online setup', 'is'], 'Structured thinking': ['Structured answers', 'are'],
    'Domain knowledge': ['Domain knowledge', 'is'], 'Company & industry awareness': ['Company research', 'is'], 'Self-introduction (TMAY)': ['Self-introduction', 'is'],
    'CV knowledge': ['CV depth', 'is'], 'HR question handling': ['HR answers', 'are'], 'Listening & follow-ups': ['Answering to the point', 'is'] };
  var NEED_PHRASE = { 'Structured thinking': 'structured answers', 'Domain knowledge': 'applying domain knowledge', 'Company & industry awareness': 'company research',
    'CV knowledge': 'explaining the CV in depth', 'Listening & follow-ups': 'answering to the point', 'HR question handling': 'clear career goals',
    'Body language': 'confident body language', 'Grooming & online etiquette': 'a professional online setup', 'Confidence': 'composure', 'Self-introduction (TMAY)': 'a structured introduction',
    'Communication skills': 'clear communication', 'English articulation & fluency': 'English fluency' };
  var STAGE_FIX = { 'Domain & experience': 'case-based, structured-answer practice built on recruiter research.', 'First impression': 'introduction rebuilds and on-camera practice.',
    'Communication': 'daily speaking practice and structured-answer drills.', 'Role & HR': 'recruiter research sprints and career-goal answer practice.' };
  var WHY_STRENGTH = { 'Self-introduction (TMAY)': 'Sets the direction of the interview.', 'Communication skills': 'Assessed in every round.', 'CV knowledge': 'Most questions start from the resume.',
    'Body language': 'Builds a strong first impression.', 'English articulation & fluency': 'Lets answers land clearly.', 'Confidence': 'Holds up under follow-up questions.',
    'Grooming & online etiquette': 'Signals professionalism from the first minute.', 'Structured thinking': 'Makes every answer easy to follow.', 'Domain knowledge': 'The base for technical rounds.',
    'Company & industry awareness': 'Makes "why this company" answers credible.', 'HR question handling': 'Shows maturity and clear goals.', 'Listening & follow-ups': 'Keeps answers on the question asked.' };
  var WHY_DEV = { 'Structured thinking': 'Answers lose impact under follow-up questions.', 'Domain knowledge': 'Concepts known but not yet applied to business problems.',
    'Company & industry awareness': 'Leads to generic "why this company" answers.', 'English articulation & fluency': 'Good ideas are lost when they are hard to express.',
    'Communication skills': 'Unclear answers hide real ability.', 'Confidence': 'Hesitation reads as uncertainty.', 'Body language': 'Weakens the first impression on camera.',
    'Self-introduction (TMAY)': 'A weak opening sets a weak tone.', 'CV knowledge': 'Resume claims cannot be defended.', 'HR question handling': 'Career goals sound unrelated to the role.',
    'Listening & follow-ups': 'Answers drift from the question.', 'Grooming & online etiquette': 'Distracts from the answers.' };

  function icon(kind) {
    var paths = {
      mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/>',
      ind: '<path d="M3 21h18M5 21V9l5 3V9l5 3V5h4v16"/>',
      doc: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h7M9 16h7"/>',
      proj: '<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M7 14l3-3 3 2 4-5"/>',
      ment: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.4"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M15 20c.2-2.4 1.6-4.2 3.6-4.6"/>',
      re: '<path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v5h-5"/>' };
    return '<svg width="7mm" height="7mm" viewBox="0 0 24 24" fill="none" stroke="#073D32" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + paths[kind] + '</svg>';
  }
  function joinAnd(a) { return a.length <= 1 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }

  /** Default qualitative text (used when the AI is not available); every field can be edited before saving. */
  function defaultInstNarrative(C, cfg) {
    var top = C.ranked.slice(0, 2).map(function (p) { return SHORT[p].toLowerCase(); });
    var devs = devAreas(C).list.map(function (p) { return NEED_PHRASE[p]; });
    var groups = C.cnt['Ready'] && C.cnt['Needs work'];
    var ex = 'The cohort averages ' + i0(C.avg) + '/100' + (groups ? ' and falls into two groups: ' + C.cnt['Ready'] + ' students are Ready, while ' + C.cnt['Needs work'] + ' score below 60.' :
      ': ' + C.cnt['Ready'] + ' Ready, ' + C.cnt['Nearly ready'] + ' Nearly ready and ' + C.cnt['Needs work'] + ' Needs work.') +
      ' ' + top[0].charAt(0).toUpperCase() + top[0].slice(1) + ' and ' + top[1] + ' are relative strengths. The main gaps are ' + joinAnd(devs) +
      (cfg.emphasiseEnglish && C.engN * 2 >= C.N ? ' and, for about half the cohort, English fluency' : '') + '. ' + C.crit.length + ' students need personalised mentoring.';
    return {
      exec_assessment: ex,
      kva: [['Generally in place', 'Core frameworks mostly recognised.'], ['Mostly in place', 'Often explained correctly.'],
            ['Gap appears', 'Applying concepts to business problems.'], ['Gap widens', 'Resume claims under follow-up.']],
      implication: 'Move from revising theory to applied practice: case questions with follow-ups, answered in a fixed structure and linked to the recruiter.',
      capability_rows: [['Conceptual clarity', 'Frameworks recognised; some basics need revision', 'Concept refreshers with worked examples'],
        ['Applying frameworks', 'Not yet carried into business problems', 'Case-based problem-solving sessions'],
        ['Structured problem-solving', 'Open questions answered with ideas, not levers and metrics', 'Guesstimate and case drills'],
        ['Industry tools', 'Tools on resumes not explained in depth', 'Hands-on tool demonstrations'],
        ['Classroom to business', 'Internships described as tasks, not results', 'Results-focused internship debriefs']],
      spec_cards: {},
      tools_phrase: 'tools listed on resumes need depth',
      concl: (function () {
        var cnt = {}; (C.students || []).forEach(function (st) { var m = String((st.report && st.report.roleDiscussed) || '').match(/,\s*([^,(]+?)(?:\s*\(|$)/); if (m) cnt[m[1].trim()] = (cnt[m[1].trim()] || 0) + 1; });
        var top = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; })[0];
        return top && cnt[top] >= 2 ? 'recruiter-specific preparation for the roles students are targeting, such as ' + top + ' (' + cnt[top] + ' of ' + C.N + ' students), plus hands-on practice with the tools those roles use.'
          : 'recruiter-specific preparation for the roles students are targeting, plus hands-on practice with the tools those roles use.';
      })()
    };
  }
  function devAreas(C) {
    var asc = C.ranked.slice().reverse();     // lowest first; ties keep framework order like Python sorted on (pav, index)
    asc = Core.P.slice().sort(function (a, b) { return (C.pav[a] - C.pav[b]) || (Core.P.indexOf(a) - Core.P.indexOf(b)); });
    var list = [], setupNote = false;
    for (var i = 0; i < asc.length && list.length < 3; i++) {
      if (asc[i] === 'Grooming & online etiquette' && list.length < 3 && i < 3) { setupNote = true; continue; }
      list.push(asc[i]);
    }
    return { list: list, setupNote: setupNote };
  }
  var SPEC_DEFAULTS = {
    'Marketing & Sales': ['Digital marketing: campaign types, paid media, search', 'Frameworks applied to pricing and positioning', 'Pitch structure: needs first, value, a clear close', 'Research on target recruiters', 'Proposed: marketing analytics'],
    'Finance': ['Financial statements and lending basics', 'Credit ratios and documentation', 'Product knowledge applied to client needs', 'Proposed: Excel-based analysis']
  };
  function specGroups(C) {
    var g = [], ms = (C.spec['Marketing'] || 0) + (C.spec['Sales'] || 0);
    if (ms) g.push(['Marketing & Sales', ms]);
    if (C.spec['Finance']) g.push(['Finance', C.spec['Finance']]);
    Object.keys(C.spec).forEach(function (k) { if (['Marketing', 'Sales', 'Finance'].indexOf(k) < 0) g.push([k, C.spec[k]]); });
    return g.slice(0, 2);
  }

  /** C = Core.computeCohort(...); inst = { code, fullName, dateText, registered, absent[], logo (url|''), emphasiseEnglish, narrative }; assets = { logoFull, logoMark } */
  function institutionalReport(C, inst, assets, opts) {
    opts = opts || {};
    var N = C.N, nar = inst.narrative || defaultInstNarrative(C, inst), code = inst.code;
    var pc = function (k) { return Core.pct(k, N); };
    function hdr(sec) { return '<div class="hdr"><div class="hl"><img src="' + assets.logoMark + '"><b>Institutional Placement Readiness Report</b></div>\n  <div class="hr">' + esc(code) + ' &nbsp;|&nbsp; ' + esc(sec) + '</div></div>'; }
    var LIM = 'This assessment reflects observed performance during mock personal interviews and is intended to guide student development. It is not a prediction or guarantee of placement outcomes.';
    function ftr(k, lim) { return '<div class="ftr"><span>Confidential | Institutional Use Only | My Career Company' + (lim ? '<span class="lim">' + LIM + '</span>' : '') + '</span><b>' + k + '</b></div>'; }
    var registered = inst.registered || N, absent = inst.absent || [], nAbs = Math.max(registered - N, 0);
    var regText = registered > N ? N + ' students assessed (' + registered + ' registered; ' + nAbs + ' absent)' : N + ' students assessed';
    var gfx = '<svg class="cgfx" width="150mm" height="34mm" viewBox="0 0 600 136">\n  <g stroke="rgba(212,175,124,.28)" stroke-width="1" fill="none">';
    for (var gx = 30; gx < 600; gx += 60) gfx += '<line x1="' + gx + '" y1="10" x2="' + gx + '" y2="126"/>';
    gfx += '</g>\n  <polyline points="20,118 120,104 220,96 320,74 420,58 520,30 580,18" fill="none" stroke="#D4AF7C" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>\n  ' +
      [[120, 104], [220, 96], [320, 74], [420, 58], [520, 30]].map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="5" fill="#073D32" stroke="#D4AF7C" stroke-width="2.5"/>'; }).join('') +
      '\n  <circle cx="580" cy="18" r="7" fill="#D4AF7C"/></svg>';
    var lock = inst.logo ? '<div class="lock"><img class="lmcc" src="' + assets.logoFull + '"><span class="lx">×</span><span class="lbv"><img src="' + inst.logo + '"></span></div>'
                         : '<img class="clogo" src="' + assets.logoFull + '">';
    var p1 = '<section class="page cover"><div class="ctop">\n  ' + lock + '\n  <div class="ck">MOCK PERSONAL INTERVIEW ASSESSMENT &nbsp;|&nbsp; ' + esc(code) + '</div>\n' +
      '  <div class="ctitle">PLACEMENT READINESS</div>\n  <div class="cst">Institutional Assessment &amp; Diagnostic Report</div>\n  <div class="cline"></div>\n  ' + gfx + '\n' +
      '  <div class="chi"><div><b>' + N + '</b><span>Students assessed</span></div><div><b>12</b><span>Competencies evaluated</span></div><div><b>4</b><span>Interview stages analysed</span></div></div></div>\n' +
      '  <div class="cinfo">\n    <div><b>Institution</b>' + esc(inst.fullName) + '</div>\n    <div><b>Prepared by</b>My Career Company</div>\n    <div><b>Assessment date</b>' + esc(inst.dateText) + '</div>\n' +
      '    <div><b>Cohort</b>' + regText + '</div>\n    <div><b>Assessment type</b>Personal Interview Readiness</div>\n    <div><b>Format</b>One-to-one online mock PI with feedback</div></div>\n' +
      '  <div class="cfoot">Prepared exclusively for the institutional leadership and Training &amp; Placement Cell of ' + esc(code) + '.<b>CONFIDENTIAL &nbsp;|&nbsp; INSTITUTIONAL USE ONLY</b></div></section>';

    // ---------- PAGE 2
    function donut() {
      var R0 = 50, R1 = 33, cx = 60, out = [], a0 = -Math.PI / 2;
      ['Ready', 'Nearly ready', 'Needs work'].forEach(function (b) {
        if (!C.cnt[b]) return;
        var a1 = a0 + 2 * Math.PI * C.cnt[b] / N, lg = (a1 - a0 > Math.PI) ? 1 : 0;
        if (C.cnt[b] === N) a1 -= 1e-4;
        var pts = [[cx + R0 * Math.cos(a0), cx + R0 * Math.sin(a0)], [cx + R0 * Math.cos(a1), cx + R0 * Math.sin(a1)], [cx + R1 * Math.cos(a1), cx + R1 * Math.sin(a1)], [cx + R1 * Math.cos(a0), cx + R1 * Math.sin(a0)]];
        out.push('<path d="M' + pts[0][0].toFixed(2) + ',' + pts[0][1].toFixed(2) + ' A' + R0 + ',' + R0 + ' 0 ' + lg + ' 1 ' + pts[1][0].toFixed(2) + ',' + pts[1][1].toFixed(2) + ' L' + pts[2][0].toFixed(2) + ',' + pts[2][1].toFixed(2) +
          ' A' + R1 + ',' + R1 + ' 0 ' + lg + ' 0 ' + pts[3][0].toFixed(2) + ',' + pts[3][1].toFixed(2) + ' Z" fill="' + COL[b] + '" stroke="#fff" stroke-width="1.5"/>');
        var am = (a0 + a1) / 2, rr = (R0 + R1) / 2;
        out.push('<text x="' + (cx + rr * Math.cos(am)).toFixed(1) + '" y="' + (cx + rr * Math.sin(am) + 4).toFixed(1) + '" text-anchor="middle" font-size="11" font-weight="800" fill="' + (b !== 'Nearly ready' ? '#fff' : '#3B2E14') + '">' + C.cnt[b] + '</text>');
        a0 = a1;
      });
      return '<svg width="54mm" height="54mm" viewBox="0 0 120 120">' + out.join('') + '\n      <text x="60" y="62" text-anchor="middle" font-size="24" font-weight="800" fill="#073D32">' + N + '</text>\n' +
        '      <text x="60" y="75" text-anchor="middle" font-size="8" font-weight="600" fill="#6A7571">students</text></svg>';
    }
    function dotsSvg() {
      var W = 560, H = 150, L = 22, Rr = 538, y0 = 30, y1 = 104;
      var x = function (v) { return L + (Rr - L) * v / 100; };
      var s = ['<rect x="' + pyf(x(0)) + '" y="' + y0 + '" width="' + pyf(x(60) - x(0)) + '" height="' + (y1 - y0) + '" fill="#F3EEE4"/>',
        '<rect x="' + pyf(x(60)) + '" y="' + y0 + '" width="' + pyf(x(80) - x(60)) + '" height="' + (y1 - y0) + '" fill="#F5E9D3"/>',
        '<rect x="' + pyf(x(80)) + '" y="' + y0 + '" width="' + pyf(x(100) - x(80)) + '" height="' + (y1 - y0) + '" fill="#E2ECE7"/>',
        '<text x="' + pyf((x(0) + x(60)) / 2) + '" y="23" text-anchor="middle" font-size="11" font-weight="700" fill="#6A7571">Needs work (below 60)</text>',
        '<text x="' + pyf((x(60) + x(80)) / 2) + '" y="23" text-anchor="middle" font-size="11" font-weight="700" fill="#8A6A2F">Nearly ready</text>',
        '<text x="' + pyf((x(80) + x(100)) / 2) + '" y="23" text-anchor="middle" font-size="11" font-weight="700" fill="#073D32">Ready (80+)</text>'];
      for (var t = 0; t <= 100; t += 20) s.push('<line x1="' + pyf(x(t)) + '" y1="' + y1 + '" x2="' + pyf(x(t)) + '" y2="' + (y1 + 5) + '" stroke="#9AA39F"/><text x="' + pyf(x(t)) + '" y="' + (y1 + 17) + '" text-anchor="middle" font-size="10" fill="#6A7571">' + t + '</text>');
      var seen = {}, sorted = C.scores.slice().sort(function (a, b) { return a - b; });
      sorted.forEach(function (v) {
        var k = Core.pyRound(v, 2); seen[k] = (seen[k] || 0) + 1;
        var dup = C.scores.filter(function (w) { return Math.abs(Core.pyRound(w, 2) - k) < 1e-6; }).length;
        var yy = (y0 + y1) / 2 + (dup === 1 ? 0 : (dup === 2 ? (seen[k] === 1 ? -9 : 9) : (seen[k] - (dup + 1) / 2) * 9));
        s.push('<circle cx="' + x(v).toFixed(1) + '" cy="' + pyf(yy) + '" r="7.5" fill="' + (v >= 80 ? COL['Ready'] : v >= 60 ? COL['Nearly ready'] : COL['Needs work']) + '" stroke="#fff" stroke-width="1.8"/>');
      });
      s.push('<line x1="' + x(C.avg).toFixed(1) + '" y1="' + y0 + '" x2="' + x(C.avg).toFixed(1) + '" y2="' + y1 + '" stroke="#073D32" stroke-width="2" stroke-dasharray="4 3"/>');
      s.push('<text x="' + x(C.avg).toFixed(1) + '" y="' + (y1 + 33) + '" text-anchor="middle" font-size="11" font-weight="800" fill="#073D32">Average ' + i0(C.avg) + '</text>');
      s.push('<text x="' + x(C.lo).toFixed(1) + '" y="' + (y1 + 33) + '" text-anchor="middle" font-size="10.5" font-weight="700" fill="#7A3B28">Lowest ' + i0(C.lo) + '</text>');
      s.push('<text x="' + x(C.hi).toFixed(1) + '" y="' + (y1 + 33) + '" text-anchor="end" font-size="10.5" font-weight="700" fill="#073D32">Highest ' + i0(C.hi) + '</text>');
      return '<svg width="100%" viewBox="0 0 ' + W + ' ' + H + '">' + s.join('') + '</svg>';
    }
    var cats = ['A', 'B', 'C'], strongPil = cats.reduce(function (m, k) { return C.cat[k] > C.cat[m] ? k : m; }, 'A');
    var strongPar = Core.P.filter(function (p) { return Core.PARAMS[Core.P.indexOf(p)].sec === strongPil; })
      .reduce(function (m, p) { return C.pav[p] > C.pav[m] ? p : m; }, Core.P.filter(function (p) { return Core.PARAMS[Core.P.indexOf(p)].sec === strongPil; })[0]);
    var lowPar = C.ranked[C.ranked.length - 1], lp = LOW_PHRASE[lowPar];
    var groups = C.cnt['Ready'] > 0 && C.cnt['Needs work'] > 0 && C.cnt['Nearly ready'] <= Math.min(C.cnt['Ready'], C.cnt['Needs work']);
    var distNote = groups ? 'Two clear groups: ' + C.cnt['Ready'] + ' students at 80+ and ' + C.cnt['Needs work'] + ' below 60, with only ' + C.cnt['Nearly ready'] + ' in between.'
      : C.cnt['Ready'] + ' at 80+, ' + C.cnt['Nearly ready'] + ' between 60 and 79, and ' + C.cnt['Needs work'] + ' below 60.';
    var themeIv = { structure: 'structured-answer workshops', self_intro: 'structured-answer workshops', company_research: 'recruiter research sprints', english: 'English practice circles',
      confidence: 'mock-interview practice', career_goals: 'career-goal answer practice', domain_application: 'case-based application sessions', online_setup: 'online set-up checks',
      resume_depth: 'resume defence practice', answering_question: 'answer-to-the-point drills' };
    var prio = [];
    if (inst.emphasiseEnglish) prio.push('Daily English and communication practice');
    C.thm.forEach(function (k) { var iv = themeIv[k]; if (prio.length < 2 && prio.indexOf(iv) < 0 && !(inst.emphasiseEnglish && k === 'english')) prio.push(iv); });
    var prioText = prio.join(', ') + ', and mentors for the ' + C.pri.High.length + ' high-priority students.';
    prioText = prioText.charAt(0).toUpperCase() + prioText.slice(1);
    var specChips = Object.keys(C.spec).map(function (s) { return '<span class="chip">' + esc(s) + ' <b>' + C.spec[s] + '</b></span>'; }).join('');
    var p2 = '<section class="page big p2">' + hdr('Executive summary') + '\n  <h1>The cohort at a glance</h1>\n  <p class="sub">Current interview readiness, strengths and priority development areas.</p>\n  <div class="kpis">\n' +
      '    <div class="kpi dark"><div class="v">' + N + '</div><div class="l">Students assessed</div><div class="d">' + (registered > N ? 'Of ' + registered + ' registered; ' + nAbs + ' absent.' : 'All registered students.') + '</div></div>\n' +
      '    <div class="kpi"><div class="v">' + i0(C.avg) + '<small>/100</small></div><div class="l">Average score</div><div class="d">Cohort average.</div></div>\n' +
      '    <div class="kpi"><div class="v">' + i0(C.med) + '<small>/100</small></div><div class="l">Median score</div><div class="d">The middle score in the cohort.</div></div>\n' +
      '    <div class="kpi"><div class="v">' + C.cnt['Ready'] + '<small> · ' + pc(C.cnt['Ready']) + '</small></div><div class="l">Ready</div><div class="d">80+, with no rating of 2 or below.</div></div>\n' +
      '    <div class="kpi gold"><div class="v">' + (C.cnt['Nearly ready'] + C.cnt['Needs work']) + '<small> · ' + pc(C.cnt['Nearly ready'] + C.cnt['Needs work']) + '</small></div><div class="l">Need development</div><div class="d">' + C.cnt['Nearly ready'] + ' Nearly ready, ' + C.cnt['Needs work'] + ' Needs work.</div></div>\n' +
      '    <div class="kpi gold"><div class="v">' + C.crit.length + '<small> · ' + pc(C.crit.length) + '</small></div><div class="l">Critical gap</div><div class="d">At least one rating of 2 or below.</div></div></div>\n' +
      '  <div class="dist" style="grid-template-columns:66mm 1fr">\n    <div class="card dn"><h3>Readiness distribution</h3><div class="dnc">' + donut() + '</div>\n' +
      '      <div class="leg2">' + ['Ready', 'Nearly ready', 'Needs work'].map(function (b) { return '<div><i style="background:' + COL[b] + '"></i><b>' + b + '</b><span>' + C.cnt[b] + ' · ' + pc(C.cnt[b]) + '</span></div>'; }).join('') + '</div></div>\n' +
      '    <div class="card"><h3>Score distribution <span style="font-weight:600;color:#6A7571;font-size:8pt">· one dot per student</span></h3>' + dotsSvg() + '\n      <p class="note">' + distNote + '</p></div></div>\n' +
      '  <div class="comp"><span class="k">Cohort mix</span><span>Specialisation</span>' + specChips + '</div>\n  <div class="ins">\n' +
      '    <div class="in"><h3>Build on</h3><b>' + SEC[strongPil] + '</b> is the strongest pillar: ' + C.p4[strongPar] + ' of ' + N + ' students ' + GOOD_PHRASE[strongPar] + '.</div>\n' +
      '    <div class="in o"><h3>Fix first</h3><b>' + lp[0] + '</b> ' + lp[1] + ' the lowest-rated skill: ' + C.plow[lowPar] + ' students were rated 2 or below.</div>\n' +
      '    <div class="in p"><h3>Institutional priority</h3>' + esc(prioText) + '</div></div>\n' +
      '  <div class="exec"><span class="k">Executive assessment</span><br>\n    ' + esc(nar.exec_assessment) + '</div>\n  ' + ftr(2, true) + '</section>';

    // ---------- PAGE 3
    function pillar(k, name) {
      var ps = Core.PARAMS.filter(function (x) { return x.sec === k; }).map(function (x) { return x.label; });
      var mx = Math.max.apply(null, ps.map(function (p) { return C.pav[p]; })), mn = Math.min.apply(null, ps.map(function (p) { return C.pav[p]; }));
      var best = ps.filter(function (p) { return Math.abs(C.pav[p] - mx) < 1e-9; }), worst = ps.filter(function (p) { return Math.abs(C.pav[p] - mn) < 1e-9; });
      var g = C.cat[k] - 80, gtxt = g >= 0 ? '+' + i0(g) + ' above 80' : i0(-g) + ' below 80';
      return '<div class="pil"><div class="top"><div class="v">' + i0(C.cat[k]) + '<small>/100</small></div><span class="gap">' + gtxt + '</span></div>\n      <div class="nm">' + name + '</div>\n' +
        '      <div class="r"><b>Strongest:</b> ' + best.map(nmp).join(' & ') + '</div>\n      <div class="r"><b>Develop:</b> ' + worst.map(nmp).join(' & ') + '</div>\n' +
        '      <div class="r"><b>Below 60:</b> ' + C.pilLow[k] + ' of ' + N + ' students</div></div>';
    }
    var prow = '<div class="hd">Competency</div><div class="hd">Cohort average (dashed line = 4 out of 5)</div><div class="hd" style="text-align:right">Avg /5</div><div class="hd" style="text-align:center">Rated ≤2</div><div class="hd">Ratings 1 → 5 (students)</div>';
    C.ranked.forEach(function (p) {
      var dd = C.pdist[p], stk = '';
      for (var i = 0; i < 5; i++) stk += '<span class="r' + (i + 1) + '" style="width:' + (100 * dd[i] / N).toFixed(2) + '%">' + (dd[i] ? dd[i] : '') + '</span>';
      prow += '<div class="n">' + plab(p) + '</div><div class="bw"><div class="b" style="width:' + fixed(C.pav[p] / 5 * 100, 1) + '%;background:' + pcol(C.pav[p]) + '"></div><div class="ref"></div></div>' +
        '<div class="num">' + d1(C.pav[p]) + '</div><div class="low ' + (!C.plow[p] ? 'z' : '') + '">' + C.plow[p] + '</div><div class="stk">' + stk + '</div>';
    });
    var maxP5 = Math.max.apply(null, Core.P.map(function (p) { return C.p5[p]; }));
    var uniqueMax5 = Core.P.filter(function (p) { return C.p5[p] === maxP5; }).length === 1;
    var strengths = C.ranked.slice(0, 3).map(function (p) {
      var most5 = uniqueMax5 && C.p5[p] === maxP5 && maxP5 > 0;
      return [nmp(p), most5 ? C.p5[p] + ' students rated 5' : C.p4[p] + ' of ' + N + ' rated 4–5', most5 ? 'The most top ratings of any skill.' : WHY_STRENGTH[p]];
    });
    var DA = devAreas(C);
    var devs = DA.list.map(function (p) { return [p, C.plow[p] + ' rated 2 or below', WHY_DEV[p]]; });
    var spread = Math.max.apply(null, Core.P.map(function (p) { return C.pav[p]; })) - Math.min.apply(null, Core.P.map(function (p) { return C.pav[p]; }));
    var mixed = Core.P.filter(function (p) { return C.pdist[p][0] + C.pdist[p][1] >= 2 && C.pdist[p][3] + C.pdist[p][4] >= 2; }).length;
    var p3note = (spread < 1.0 && mixed * 2 >= Core.P.length) ? 'Averages are close, but most skills have both a strong group and a struggling group.' : 'Averages range from ' + d1(C.pav[C.ranked[C.ranked.length - 1]]) + ' to ' + d1(C.pav[C.ranked[0]]) + ' out of 5.';
    var p3 = '<section class="page big p3">' + hdr('Competency assessment') + '\n  <h1>The skills that shape placement readiness</h1>\n  <p class="sub">How the cohort performed across the 12 interview competencies.</p>\n' +
      '  <div class="grid3">' + pillar('A', 'Presentation & Communication') + pillar('B', 'Thinking & Knowledge') + pillar('C', 'Interview Handling') + '</div>\n' +
      '  <div class="card mt"><h2>Twelve-competency profile</h2>\n    <div class="pchart">' + prow + '</div>\n' +
      '    <div class="keyrow"><span><i style="background:#073D32"></i>Stronger: 3.5+</span><span><i style="background:#D4AF7C"></i>Developing: 3.0–3.4</span><span><i style="background:#B4674D"></i>Priority: below 3.0</span>\n' +
      '      <span style="margin-left:auto">Ratings:</span>' + [1, 2, 3, 4, 5].map(function (i) { return '<span><i class="r' + i + '"></i>' + i + '</span>'; }).join('') + '</div>\n' +
      '    <p class="note">' + p3note + '</p></div>\n  <div class="sd mt">\n    <div class="sdc"><h3>Top three strengths</h3><div class="sdi">\n' +
      strengths.map(function (x, i) { return '      <div class="no">' + (i + 1) + '</div><div><b>' + esc(x[0]) + '</b> <span class="m">' + x[1] + '</span><br>' + esc(x[2]) + '</div>'; }).join('\n') + '</div></div>\n' +
      '    <div class="sdc o"><h3>Top three development areas</h3><div class="sdi">\n' +
      devs.map(function (x, i) { return '      <div class="no">' + (i + 1) + '</div><div><b>' + esc(nmp(x[0])) + '</b> <span class="m">' + x[1] + '</span><br>' + esc(x[2]) + '</div>'; }).join('\n') + '</div></div></div>\n' +
      (DA.setupNote ? '  <p class="note">Online setup is also low but quick to fix; it is in the 7-day plan.</p>\n' : '') + '  ' + ftr(3) + '</section>';

    // ---------- PAGE 4
    var jour = '';
    Core.STAGES.forEach(function (s, i) {
      var st = C.stg[s.name];
      var mx = s.ps.reduce(function (m, p) { return C.pav[p] > C.pav[m] ? p : m; }, s.ps[0]);
      var mn = s.ps.reduce(function (m, p) { return (C.pav[p] < C.pav[m] || (C.pav[p] === C.pav[m] && C.plow[p] > C.plow[m])) ? p : m; }, s.ps[0]);
      jour += '<div class="st ' + (s.name === C.minst ? 'w' : '') + '">' + (i < 3 ? '<span class="arrow"></span>' : '') + '<div class="sno">0' + (i + 1) + '</div><div class="snm">' + SN[s.name] + '</div>\n' +
        '      <div class="svv">' + i0(st.avg) + '<small>/100</small></div>\n      <div class="cnt"><span class="a"><b>' + st.hi + '</b>at 80+</span><span class="c"><b>' + st.lo + '</b>below 60</span></div>\n' +
        '      <div class="row"><b>Strongest</b>' + SHORT[mx] + '</div><div class="row"><b>Main challenge</b>' + SHORT[mn] + '</div></div>';
    });
    var weakSt = C.stg[C.minst], secondSt = C.stg[C.second];
    var wps = weakSt.ps.slice().sort(function (a, b) { return (C.pav[a] - C.pav[b]) || (Core.P.indexOf(a) - Core.P.indexOf(b)); });
    var sps = secondSt.ps.slice().sort(function (a, b) { return (C.pav[a] - C.pav[b]) || (Core.P.indexOf(a) - Core.P.indexOf(b)); });
    var close = (secondSt.avg - weakSt.avg) <= 3;
    var needs = []; [wps[0], wps[1], close ? sps[0] : null].forEach(function (p) { if (p && needs.indexOf(NEED_PHRASE[p]) < 0) needs.push(NEED_PHRASE[p]); });
    var bott = '<b>' + SN[C.minst] + ' is the weakest stage: ' + weakSt.lo + ' students are below 60.' + (close ? ' ' + SN[C.second] + ' is close behind.' : '') + '</b>\n      ' +
      (close ? 'Both depend on ' : 'It depends on ') + joinAnd(needs) + ', exactly where recruiters probe with follow-ups. <b>Fix:</b> ' + STAGE_FIX[C.minst];
    var bars = C.thm.map(function (k) {
      var v = C.themes[k].length;
      return '<div class="n">' + esc(Core.THEMES[k][0]) + '</div><div class="bw"><div class="b" style="width:' + fixed(100 * v / N, 1) + '%;background:' + (v === C.mxv ? '#073D32' : v >= 7 ? '#6F9C8B' : '#9FC0B2') + '"></div></div><div class="num">' + v + ' <small>· ' + pc(v) + '</small></div>';
    }).join('');
    var kvCls = ['', '', ' g1', ' g2'], kvS = ['ok', 'ok', 'mid', 'gap'], kvT = ['1 · Know', '2 · Explain', '3 · Apply', '4 · Defend'];
    var kva = nar.kva.map(function (x, i) { return '      <div class="kv' + kvCls[i] + '"><div class="t">' + kvT[i] + '</div><div class="s ' + kvS[i] + '">' + esc(x[0]) + '</div>' + esc(x[1]) + '</div>'; }).join('\n');
    var p4 = '<section class="page big p4">' + hdr('Interview stage analysis') + '\n  <h1>Where interviews become challenging</h1>\n  <p class="sub">The four stages of a personal interview (a skills view, not students dropping out).</p>\n' +
      '  <div class="journey">' + jour + '</div>\n  <div class="bott"><div class="bn">' + i0(weakSt.avg) + '<small>' + SN[C.minst] + '</small></div>\n' +
      '    <div><span class="k">The primary interview bottleneck</span><br>' + bott + '</div></div>\n' +
      '  <div class="card mt"><h2>Recurring interview challenges <span style="font-size:7.6pt;font-weight:600;color:#6A7571">· students affected, out of ' + N + '</span></h2>\n    <div class="bars">' + bars + '</div>\n' +
      '    <p class="note">Each student is counted once per theme.</p></div>\n  <div class="card mt"><h2>Knowledge versus application</h2>\n    <div class="kva">\n' + kva + '</div></div>\n' +
      '  <div class="impl"><b style="color:#073D32">Institutional implication.</b> ' + esc(nar.implication) + '</div>\n  ' + ftr(4, true) + '</section>';

    // ---------- PAGE 5 (continues onto extra pages for large cohorts)
    function cls(v) { return { 'Ready': 'p-r', 'Nearly ready': 'p-n', 'Needs work': 'p-w' }[v]; }
    var rowsAll = [];
    ['High', 'Moderate', 'Low'].forEach(function (k) {
      if (!C.pri[k].length) return;
      rowsAll.push({ grp: k, html: '<tr class="grp"><td colspan="8">' + k + ' priority <span>· ' + DESC[k] + ' · ' + C.pri[k].length + ' student' + (C.pri[k].length !== 1 ? 's' : '') + '</span></td></tr>' });
      C.pri[k].forEach(function (s) {
        var hc = ['A', 'B', 'C'].map(function (c) { var hh = heat(s.sec[c] * 20); return '<td class="hc" style="background:' + hh[0] + ';color:' + hh[1] + '">' + i0(s.sec[c] * 20) + '</td>'; }).join('');
        rowsAll.push({ html: '<tr><td class="nm">' + esc(s.name) + '</td><td style="text-align:right;font-weight:800;color:#073D32">' + i0(s.score) + '</td>' +
          '<td><span class="pill ' + cls(s.verdict) + '">' + s.verdict + '</span></td>' + hc + '<td>' + SHORT[s.strongest] + '</td><td>' + s.priorityImp.map(function (p) { return SHORT[p]; }).join(' · ') + '</td></tr>' });
      });
    });
    var FIRST = 16, NEXT = 18, chunks = [], cur = [], lim = FIRST;
    rowsAll.forEach(function (r) { if (cur.length >= lim) { chunks.push(cur); cur = []; lim = NEXT; } cur.push(r.html); });
    chunks.push(cur);
    var tableHead = '<table class="mx" style="table-layout:fixed"><colgroup><col style="width:46mm"><col style="width:11mm"><col style="width:20mm"><col style="width:12.5mm"><col style="width:12.5mm"><col style="width:12.5mm"><col style="width:25mm"><col></colgroup>\n' +
      '  <thead><tr><th>Student</th><th style="text-align:right">Score</th><th>Readiness</th><th class="hh">P&amp;C</th><th class="hh">T&amp;K</th><th class="hh">IH</th><th>Strongest</th><th>Priority improvement (panel-flagged)</th></tr></thead><tbody>';
    var key = '  <div class="hmk"><span>P&amp;C Presentation &amp; Communication · T&amp;K Thinking &amp; Knowledge · IH Interview Handling (scores out of 100)</span><span>' +
      [[80, '80+'], [70, '70–79'], [60, '60–69'], [45, '45–59'], [0, 'below 45']].map(function (x) { return '<i style="display:inline-block;width:3mm;height:3mm;border-radius:.7mm;margin:0 .8mm 0 2.4mm;vertical-align:-.5mm;background:' + heat(x[0])[0] + '"></i>' + x[1]; }).join('') + '</span></div>\n';
    var absText = absent.length ? absent.join(', ') + (absent.length === 1 ? ' was' : ' were') + ' absent and ' + (absent.length === 1 ? 'is' : 'are') + ' not included. ' :
      (nAbs ? nAbs + (nAbs === 1 ? ' student was' : ' students were') + ' absent and ' + (nAbs === 1 ? 'is' : 'are') + ' not included. ' : '');
    var regWord = registered > N ? (NUM_WORDS[registered] ? NUM_WORDS[registered].charAt(0).toUpperCase() + NUM_WORDS[registered].slice(1) : String(registered)) + ' students registered; ' : '';
    var meth = '  <div class="meth"><b>About this assessment.</b> One online mock personal interview of about 30 minutes per student with My Career Company panelists on ' + esc(inst.dateText) +
      ', followed by feedback. Twelve parameters were rated 1–5; score = average × 20. ' + regWord + absText + '<b>Limitations:</b> one interview per student, different panelists, small groups; the findings describe these ' + N + ' students only.</div>\n';
    var p5pages = chunks.map(function (rows, ci) {
      var last = ci === chunks.length - 1;
      return '<section class="page big p5">' + hdr('Student-level intervention map') + '\n  <h1>Student-level readiness &amp; intervention map' + (ci ? ' (continued)' : '') + '</h1>\n' +
        (ci ? '' : '  <p class="sub">To support faculty-led mentoring. Grouped by priority and listed alphabetically, not ranked.</p>\n  <div class="alloc">\n' +
          '    <div class="al h"><b>' + C.pri.High.length + '</b><span><strong>Immediate intervention</strong>Personalised mentoring</span></div>\n' +
          '    <div class="al m"><b>' + C.pri.Moderate.length + '</b><span><strong>Targeted development</strong>Focused skill sessions</span></div>\n' +
          '    <div class="al l"><b>' + C.pri.Low.length + '</b><span><strong>Refinement</strong>Polish and practice</span></div></div>\n') +
        '  ' + tableHead + rows.join('') + '</tbody></table>\n' + (last ? key + '  <p class="note"><b style="color:#073D32">Priority rule.</b> High: score below 60, or three or more ratings of 2 or below. Moderate: 60–79. Low: Ready. This is a support allocation, not a ranking or a hiring decision.</p>\n' + meth : '') +
        '  ' + ftr('§P5_' + ci + '§', true) + '</section>';
    });

    // ---------- PAGE 6
    function rbars(group, col) {
      return Core.RESUME_THEMES[group].map(function (x) { return [x[1], C.resume[group][x[0]].length]; })
        .sort(function (a, b) { return b[1] - a[1]; })
        .map(function (x) { return '<div class="n">' + esc(x[0]) + '</div><div class="bw"><div class="b" style="width:' + fixed(100 * x[1] / N, 1) + '%;background:' + col + '"></div></div><div class="num">' + x[1] + ' <small>· ' + pc(x[1]) + '</small></div>'; }).join('');
    }
    var underSell = C.resume.sub.missing_evidence.length * 3 >= N;
    var capRows = (inst.emphasiseEnglish ? '      <tr class="hlr"><td>Communication &amp; English</td><td><b>' + (C.engN * 2 >= N ? 'A big gap for about half the cohort:' : 'A gap for part of the cohort:') + '</b> ' + C.engN + ' of ' + N +
      ' need English fluency support, and several struggle to express ideas clearly</td><td>Daily English speaking practice, presentation drills and communication workshops</td></tr>\n' : '') +
      nar.capability_rows.map(function (r) { return '      <tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td><td>' + esc(r[2]) + '</td></tr>'; }).join('\n');
    var sg = specGroups(C);
    var specCards = sg.map(function (g) {
      var items = (nar.spec_cards && nar.spec_cards[g[0]]) || SPEC_DEFAULTS[g[0]] || ['Role-specific fundamentals', 'Applying concepts to cases', 'Recruiter research', 'Proposed: tool practice'];
      return '    <div class="spc"><div class="hd"><h3>' + esc(g[0]) + '</h3><span class="k">' + g[1] + ' students</span></div><ul>\n' +
        items.map(function (t) { return '      <li' + (/^Proposed:/.test(t) ? ' class="pr"' : '') + '>' + esc(t) + '</li>'; }).join('\n') + '</ul>' +
        (g[1] <= 3 ? '\n      <p class="note">Small group; not conclusive.</p>' : '') + '</div>';
    }).join('\n');
    var gridCols = sg.length === 2 ? '1.15fr .95fr 1.1fr' : (sg.length === 1 ? '2.1fr 1.1fr' : '1fr');
    var p6 = '<section class="page">' + hdr('Employability foundations') + '\n  <h1>Beyond the interview: employability gaps</h1>\n  <p class="sub">Resumes, applied knowledge and industry preparedness.</p>\n' +
      '  <div class="card rb"><h2>Most common resume development areas</h2>\n    <div class="grp">Substantive</div><div class="bars">' + rbars('sub', '#073D32') + '</div>\n' +
      '    <div class="grp">Formatting</div><div class="bars">' + rbars('fmt', '#D4AF7C') + '</div>\n    <p class="note">All ' + N + ' resumes reviewed.' + (underSell ? ' Students are under-selling evidence they already have.' : '') + '</p></div>\n' +
      '  <div class="card mt"><h2>Academic knowledge versus practical readiness</h2>\n    <table class="cap"><thead><tr><th>Capability</th><th>Observed gap</th><th>Recommended exposure</th></tr></thead><tbody>\n' + capRows + '</tbody></table></div>\n' +
      '  <div class="grid3 mt" style="grid-template-columns:' + gridCols + '">\n' + specCards + '\n    <div class="spc"><div class="hd"><h3>Industry preparedness</h3></div><ul>\n' +
      '      <li><b>Companies:</b> limited research for ' + C.themes.company_research.length + ' of ' + N + '</li>\n      <li><b>JDs:</b> link requirements to experience</li>\n' +
      '      <li><b>Tools:</b> ' + esc(nar.tools_phrase) + '</li>\n      <li><b>Goals:</b> not linked to the role for ' + C.themes.career_goals.length + ' of ' + N + '</li></ul></div></div>\n' +
      '  <div class="concl"><b>Most relevant exposure:</b> ' + esc(nar.concl) + '</div>\n  ' + ftr(6) + '</section>';

    // ---------- PAGE 7
    var TH = C.themes, RS = C.resume.sub, pH = C.pri.High.length;
    var acts = [];
    if (inst.emphasiseEnglish) {
      acts.push(['Communication skills workshops', 'Communication (' + C.commSet.length + ')', 'High', 'Medium', 'All ' + N, '7 days', true]);
      acts.push(['English practice circles', 'English fluency (' + C.engN + ')', 'High', 'Medium', 'All ' + N, '7 days', true]);
    }
    acts.push(['Structured-answer workshops', 'Structure (' + TH.structure.length + '); self-introduction (' + TH.self_intro.length + ')', 'High', 'Low', 'All ' + N, '7 days']);
    acts.push(['Resume improvement clinic', 'Results missing (' + RS.no_results.length + ')', 'High', 'Low', 'All ' + N, '7 days']);
    acts.push(['Mentoring and repeat mocks', 'Ratings of 2 or below (' + C.crit.length + ')', 'High', 'High', pH + ' High priority', '7–60 days']);
    acts.push(['Recruiter & JD research sprints', 'Company research (' + TH.company_research.length + ')', 'High', 'Low', 'All ' + N, '15 days']);
    acts.push(['Case-based application', 'Domain application (' + TH.domain_application.length + ')', 'High', 'Medium', 'By specialisation', '15–30 days']);
    if (!inst.emphasiseEnglish) acts.push(['English practice circles', 'English fluency (' + C.engN + ')', 'Medium', 'Medium', C.engN + ' students', '15 days on']);
    acts.push(['Online interview set-up check', 'Online setup (' + TH.online_setup.length + ')', 'Medium', 'Low', TH.online_setup.length + ' students', '7 days']);
    var atr = acts.map(function (a) { return '<tr class="' + (a[6] ? 'crit' : '') + '"><td>' + esc(a[0]) + '</td><td>' + a[1] + '</td><td>' + lv(a[2]) + '</td><td>' + lv(a[3]) + '</td><td>' + a[4] + '</td><td>' + a[5] + '</td></tr>'; }).join('');
    var tgtAvg = Math.max(70, Math.ceil((C.avg + 5) / 5) * 5), tgtReady = Math.min(N, C.cnt['Ready'] + Math.max(1, Math.round(N * 0.15)));
    var pavCo = C.pav['Company & industry awareness'], tgtCo = Math.min(5, Math.max(3.5, Math.ceil((pavCo + 0.3) * 2) / 2));
    var p7 = '<section class="page">' + hdr('Action plan') + '\n  <h1>From assessment to action</h1>\n  <p class="sub">A prioritised roadmap to improve placement preparedness.</p>\n' +
      '  <div class="card"><h2>Intervention priority matrix <span style="font-size:7.6pt;font-weight:600;color:#6A7571">· impact and effort are planning judgements' + (inst.emphasiseEnglish ? ' · highlighted rows are critical' : '') + '</span></h2>\n' +
      '    <table class="act" style="table-layout:fixed"><colgroup><col style="width:55mm"><col style="width:46mm"><col style="width:15mm"><col style="width:15mm"><col style="width:26mm"><col></colgroup>\n' +
      '    <thead><tr><th>Intervention</th><th>Gap addressed (students)</th><th>Impact</th><th>Effort</th><th>Segment</th><th>Timing</th></tr></thead><tbody>' + atr + '</tbody></table></div>\n' +
      '  <h2 class="mt">Phased action plan</h2>\n  <div class="road">\n' +
      '    <div class="rd"><div class="when">7 <small>days</small></div><div class="ttl">Immediate corrections</div><ul>' + (inst.emphasiseEnglish ? '<li><b>Daily English &amp; communication</b></li>' : '<li>Online set-up checks</li>') + '<li>Structured-answer workshops</li><li>Fix introductions &amp; resumes</li><li>Mentors for ' + pH + ' students</li></ul></div>\n' +
      '    <div class="rd"><div class="when">15 <small>days</small></div><div class="ttl">Skill development</div><ul><li>Recruiter research sheets</li><li>Domain revision with examples</li><li>Resume defence practice</li><li>Follow-up question drills</li></ul></div>\n' +
      '    <div class="rd"><div class="when">30 <small>days</small></div><div class="ttl">Practical application</div><ul><li>Industry expert interactions</li><li>Case and guesstimate practice</li><li>GD simulations' + (inst.emphasiseEnglish ? ' in English' : '') + '</li><li>Hands-on digital marketing tools</li></ul></div>\n' +
      '    <div class="rd"><div class="when">60 <small>days</small></div><div class="ttl">Apply &amp; reassess</div><ul><li>Short live projects</li><li>Continued 1:1 mentoring</li><li>Repeat mock interviews</li><li>Comparative readiness report</li></ul></div></div>\n' +
      (inst.emphasiseEnglish ? '  <div class="eng"><b>English, everywhere.</b> My Career Company urges the institution, its students and faculty to converse in English during classroom sessions and in all communication within the institute premises.</div>\n' : '') +
      '  <div class="card mt"><h2>Institutional success metrics</h2>\n    <table class="met" style="table-layout:fixed"><colgroup><col style="width:62mm"><col style="width:30mm"><col style="width:30mm"><col></colgroup>\n' +
      '    <thead><tr><th>Metric</th><th>Baseline (observed)</th><th>Target (proposed, not a promise)</th><th>Measured by</th></tr></thead><tbody>\n' +
      '      <tr><td>Average readiness score</td><td class="base">' + i0(C.avg) + '</td><td class="tgt">' + tgtAvg + '+</td><td>Repeat mock PI</td></tr>\n' +
      '      <tr><td>Students classified as Ready</td><td class="base">' + C.cnt['Ready'] + ' of ' + N + '</td><td class="tgt">' + tgtReady + ' of ' + N + '</td><td>Readiness assessment</td></tr>\n' +
      '      <tr><td>Students with a rating of 2 or below</td><td class="base">' + C.crit.length + ' of ' + N + '</td><td class="tgt">' + Math.floor(C.crit.length / 2) + ' or fewer</td><td>Parameter reassessment</td></tr>\n' +
      '      <tr><td>Students needing English support</td><td class="base">' + C.engN + ' of ' + N + '</td><td class="tgt">' + Math.floor(C.engN / 2) + ' or fewer</td><td>Communication reassessment</td></tr>\n' +
      '      <tr><td>Company &amp; industry awareness</td><td class="base">' + d1(pavCo) + ' / 5</td><td class="tgt">' + d1(tgtCo) + ' / 5</td><td>Interview evaluation</td></tr>\n' +
      '      <tr><td>Resumes revised with results</td><td class="base">Not tracked yet</td><td class="tgt">' + N + ' of ' + N + '</td><td>Resume review</td></tr>\n' +
      '      <tr><td>Priority mentoring completed</td><td class="base">0 of ' + pH + '</td><td class="tgt">' + pH + ' of ' + pH + '</td><td>Intervention tracking</td></tr></tbody></table>\n</div>\n' +
      '  <div class="own2 mt"><b>Owners</b><span><i>T&amp;P Cell</i> schedules, JDs, tracking</span><span><i>Faculty</i> domain refreshers, cases</span><span><i>Student mentors</i> peer mocks, English circles</span><span><i>Students</i> daily practice, resumes</span><span><i>Career partners</i> mocks, reassessment</span></div>\n' +
      '  <div class="first"><b>Start first:</b> ' + (inst.emphasiseEnglish ? 'English and communication practice, structured-answer workshops, and mentors for the ' : 'structured-answer workshops, the resume clinic and mentors for the ') + pH + ' high-priority students.</div>\n  ' + ftr(7) + '</section>';

    // ---------- PAGE 8
    var mp = [];
    if (inst.emphasiseEnglish) mp.push(['Communication &amp; English gaps (' + C.engN + ')', 'GDPI Accelerator', 'Confident, clear English articulation']);
    mp.push(['Unstructured answers (' + TH.structure.length + ')', 'GDPI Accelerator', 'Structured answers']);
    mp.push(['Limited company research (' + TH.company_research.length + ')', 'Industry expert-led sessions', 'Recruiter-specific preparedness']);
    mp.push(['Results missing from resumes (' + RS.no_results.length + ')', 'Resume & LinkedIn Masterclass', 'Evidence-led positioning']);
    mp.push(['Critical individual gaps (' + C.crit.length + ')', '1:1 Mentorship & mock interviews', 'Targeted improvement']);
    var mrows = '<div class="h">Observed challenge (students)</div><div></div><div class="h">Recommended intervention</div><div></div><div class="h">Intended outcome</div>' +
      mp.map(function (m) { return '<div class="c">' + m[0] + '</div><div class="ar">→</div><div class="c i">' + m[1] + '</div><div class="ar">→</div><div class="c o">' + m[2] + '</div>'; }).join('');
    var svcs = [['mic', '01', 'GDPI Accelerator', (inst.emphasiseEnglish ? 'Communication, English articulation, ' : '') + 'PI structure, GDs, HR questions and cases.', true],
      ['ind', '02', 'Industry Expert Sessions', 'Industry practices, workplace tools and recruiter expectations.', false],
      ['doc', '03', 'Resume & LinkedIn Masterclass', 'Quantified, role-aligned resumes and resume defence.', true],
      ['proj', '04', 'Live Projects & Business Simulations', 'Practical business problems, subject to project availability.', false],
      ['ment', '05', 'Personalised Mentorship', 'Individual plans and mock interviews for priority students.', true],
      ['re', '06', 'Placement Readiness Reassessment', 'Follow-up evaluations and progress reporting.', false]];
    var sv = svcs.map(function (s) { return '<div class="sv ' + (s[4] ? 'hi' : '') + '">' + (s[4] ? '<span class="tag">MOST SUPPORTED</span>' : '') + '<div class="ic">' + icon(s[0]) + '<div><span>' + s[1] + '</span><br><b>' + esc(s[2]) + '</b></div></div>' + esc(s[3]) + '</div>'; }).join('');
    var p8 = '<section class="page">' + hdr('Partnership roadmap') + '\n  <h1 style="font-size:18pt">Accelerating the journey to placement readiness</h1>\n  <p class="sub">A career development framework matched to the cohort\'s needs.</p>\n' +
      '  <div class="card"><h2>Connecting assessment to intervention</h2><div class="map">' + mrows + '</div></div>\n  <h2 class="mt">Recommended MCC interventions</h2>\n  <div class="svc">' + sv + '</div>\n' +
      '  <h2 class="mt">The MCC career development ecosystem</h2>\n  <div class="prod">\n    <div class="pd"><b>Career Readiness Score™</b>A student\'s current readiness and development needs.</div>\n' +
      '    <div class="pd"><b>Personal Placement Plan™</b>A roadmap aligned with capabilities and target roles.</div>\n    <div class="pd"><b>Resume Fit Score™</b>Resume alignment with targeted roles.</div>\n' +
      '    <div class="pd"><b>Get Referred™</b>Access to opportunities through referral pathways.</div></div>\n  <p class="note">Potential components of a future engagement; not part of this mock PI exercise.</p>\n' +
      '  <div class="cycw mt"><h3>A continuous development model</h3>\n    <div class="cyc"><div class="s b">Assess</div><span class="a">→</span><div class="s">Diagnose</div><span class="a">→</span><div class="s">Develop</div><span class="a">→</span><div class="s">Apply</div><span class="a">→</span><div class="s b">Reassess</div></div>\n' +
      '    <p class="note">This mock PI is the baseline for planning and measuring development.</p></div>\n  <div class="about">\n' +
      '    <div class="ab"><h3>About My Career Company</h3>My Career Company is a career development initiative founded by Tier-1 IIM alumni, focused on bridging the gap between academic education and industry expectations through personalised mentorship, practical exposure, intelligent career assessment tools and structured placement preparation.<div class="tl">Delivering the Last Mile of Placement Preparation.</div></div>\n' +
      '    <div class="close"><div class="q">The objective is not merely to prepare students for their next interview, but to build the capabilities that make them consistently industry-ready.</div>\n' +
      '      We look forward to supporting ' + esc(code) + ' in building a structured, measurable and continuous placement development ecosystem.\n' +
      '      <div class="ct">My Career Company<br>www.mycareercompany.com · support@mycareercompany.com<br>+91 8928998375</div></div></div>\n' +
      '  <p class="copy">© ' + (inst.year || new Date().getFullYear()) + ' My Career Company. All rights reserved. No part of this report may be reproduced or distributed without prior written permission, except for authorised institutional use.</p>\n  ' + ftr('§P8§') + '</section>';

    // page numbers
    var body = p1 + p2 + p3 + p4, pageNo = 5;
    p5pages.forEach(function (pg, i) { body += pg.replace('§P5_' + i + '§', String(pageNo++)); });
    body += p6.replace('<b>6</b></div></section>', '<b>' + (pageNo++) + '</b></div></section>');
    body += p7.replace('<b>7</b></div></section>', '<b>' + (pageNo++) + '</b></div></section>');
    body += p8.replace('§P8§', String(pageNo++));
    var fitCss = opts.fit ? INST_FIT[Math.min(opts.fit, INST_FIT.length - 1)] : '';
    return doc('Institutional Placement Readiness Report – ' + code, INST_CSS + fitCss, body, opts.fontHead);
  }
  var NUM_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
  var INST_FIT = ['', '.page{padding:10mm 13mm 12mm}.note,.spc,.ipc,table.cap,table.act,table.met{font-size:7.6pt!important}',
    '.page{padding:9mm 12mm 11mm}h1{font-size:18pt!important}.note,.spc,.ipc,table.cap,table.act,table.met,.exec,.in{font-size:7.2pt!important;line-height:1.25!important}'];

  /** Checks every .page in a rendered document for overflow; returns [{page, overflowPx}] (browser only). */
  function overflowReport(document) {
    var out = [];
    Array.prototype.forEach.call(document.querySelectorAll('.page'), function (pg, i) {
      var f = pg.querySelector('.ftr'), ft = f ? f.getBoundingClientRect().top : pg.getBoundingClientRect().bottom, mx = 0;
      Array.prototype.forEach.call(pg.querySelectorAll('*'), function (e) {
        if (f && (e === f || f.contains(e))) return;
        var r = e.getBoundingClientRect(); if (r.height > 0 && r.bottom > mx) mx = r.bottom;
      });
      if (mx > ft - 2) out.push({ page: i + 1, overflowPx: Math.round(mx - ft + 2) });
    });
    return out;
  }

  return { studentReport: studentReport, institutionalReport: institutionalReport, defaultInstNarrative: defaultInstNarrative, devAreas: devAreas,
    overflowReport: overflowReport, esc: esc, dateLong: dateLong, GOOGLE_FONT: GOOGLE_FONT, REPORT_CSS: REPORT_CSS, INST_CSS: INST_CSS };
});
