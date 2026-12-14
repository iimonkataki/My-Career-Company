/* My Career Company · Career Readiness Score™ · institutional report aggregation (v1.0, sample)
 * Input: the individual report JSONs that a co-founder selected (exactly what the private engine stored for each student),
 * plus each student's "share with institute" consent. Output: one institution JSON for the PDF builder.
 * Uses only report data (no answer keys). Every number is computed here, so the PDF only formats. */

export const INST_VERSION = 'crs-institution-1.0.0';
const DIMS = ['RP', 'CM', 'BK', 'GD', 'CS', 'PI', 'RR'];
const BANDS = ['PLACEMENT READY', 'STRONG', 'MODERATE', 'NEEDS WORK'];
const STATUSES = ['Strength', 'Developing', 'Priority Gap', 'Critical Gap'];
const BINS = [[0, 44, 'Below 45'], [45, 54, '45–54'], [55, 64, '55–64'], [65, 74, '65–74'], [75, 84, '75–84'], [85, 100, '85–100']];

const sum = (a) => { let t = 0, c = 0; for (const x of a) { const y = t + x; c += Math.abs(t) >= Math.abs(x) ? (t - y) + x : (x - y) + t; t = y; } return t + c; };
const mean = (a) => (a.length ? sum(a) / a.length : 0);
const quant = (a, q) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); const pos = (s.length - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos); return s[lo] + (s[hi] - s[lo]) * (pos - lo); };
const sd = (a) => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(sum(a.map((x) => (x - m) ** 2)) / (a.length - 1)); };
const pct = (n, d) => (d ? (n / d) * 100 : 0);
const r1 = (x) => Math.round(x * 10 + 1e-9) / 10;
const statusOf = (v) => { const s = Math.round(v); return s >= 75 ? 'Strength' : s >= 60 ? 'Developing' : s >= 45 ? 'Priority Gap' : 'Critical Gap'; };
const bandOf = (v) => { const s = Math.round(v); return s >= 85 ? 'PLACEMENT READY' : s >= 75 ? 'STRONG' : s >= 55 ? 'MODERATE' : 'NEEDS WORK'; };
const title = (b) => b.charAt(0) + b.slice(1).toLowerCase().replace('ready', 'Ready');

/** Generic institution-level actions (no programme references). */
export const DIM_ACTION = {
  RP: { what: 'Resume and LinkedIn clinic', how: 'Alumni-reviewed resumes (action + scope + result, a number in most bullets); LinkedIn headline, About and Featured; a weekly outreach target with tracking.', format: '2-hour workshop + peer review in pairs' },
  CM: { what: 'Business communication lab', how: 'Answer-first drills, professional email practice, grammar refreshers and recorded 60–90 second answers with feedback.', format: 'Two 90-minute sessions + weekly recorded drills' },
  BK: { what: 'Business numbers and current affairs', how: 'Weekly news circle with one "so what" per story; margin, growth and cash-flow drills; policy basics (RBI, rates).', format: 'Weekly 45-minute circle' },
  GD: { what: 'Observed GD rounds', how: 'Weekly GDs with a trained observer; practise entering with a fact-based point, handling dominant speakers and closing summaries.', format: 'Weekly 60-minute GD block (8–10 students per group)' },
  CS: { what: 'Case and guesstimate practice', how: 'Framing (objective and success metric first), hypothesis prioritisation and timed cases in pairs with a one-line recommendation.', format: 'Two timed cases a week in pairs + one faculty-led debrief' },
  PI: { what: 'Mock interview drive', how: 'Recorded mock interviews with seniors or alumni; a STAR story bank per student; practice on tough questions and on admitting a knowledge gap instead of bluffing.', format: 'One recorded mock per student per week for four weeks' },
  RR: { what: 'Role immersion by role family', how: 'Practitioner talks per role family, JD analysis sessions, role-knowledge refreshers and one small live project or teardown per student.', format: 'One practitioner session per role family + JD workshop' },
};

/**
 * @param {Array<{report:object, share:boolean, college?:string}>} items  selected reports
 * @param {{institution:string, cohort:string, preparedFor:string, preparedBy:string, reportId:string, dateLabel:string}} meta
 */
export function buildInstitution(items, meta) {
  if (!items.length) throw new Error('Select at least one report.');
  const reps = items.map((x) => x.report), n = reps.length;
  const crs = reps.map((r) => r.crs.raw), crsD = reps.map((r) => r.crs.display);
  const dates = reps.map((r) => r.createdAt).sort();
  const mins = reps.map((r) => r.student.minutes).filter((m) => typeof m === 'number');
  const bandCounts = BANDS.map((b) => ({ band: b, title: title(b), n: reps.filter((r) => r.crs.band === b).length }));
  bandCounts.forEach((b) => { b.pct = pct(b.n, n); });
  const bins = BINS.map(([lo, hi, label]) => ({ label, lo, hi, n: crsD.filter((v) => v >= lo && v <= hi).length }));
  const crsMean = mean(crs);

  const dims = DIMS.map((code, di) => {
    const ds = reps.map((r) => r.dims[di]);
    const v = ds.map((d) => d.score), gaps = ds.map((d) => d.gap);
    const status = STATUSES.map((s) => ({ status: s, n: ds.filter((d) => d.status === s).length }));
    status.forEach((s) => { s.pct = pct(s.n, n); });
    // evidence areas: pooled points / pooled maximum across students (RR knowledge labels normalised across role families)
    const groups = ds[0].groups.map((g, gi) => {
      const label = code === 'RR' && gi === 0 ? 'Primary role knowledge' : code === 'RR' && gi === 1 ? 'Second-track knowledge' : g.label;
      const p = sum(ds.map((d) => d.groups[gi].pts)), m = sum(ds.map((d) => d.groups[gi].max));
      return { dim: code, label, pct: pct(p, m), pts: p, max: m };
    });
    const m = mean(v);
    return { code, name: ds[0].name, weight: ds[0].weight, mean: m, display: Math.round(m), status: statusOf(m), median: quant(v, 0.5), p25: quant(v, 0.25), p75: quant(v, 0.75),
      min: Math.min(...v), max: Math.max(...v), statusCounts: status, selfMean: mean(ds.map((d) => d.selfValue)), gapMean: mean(gaps),
      blind: gaps.filter((g) => g > 15).length, hidden: gaps.filter((g) => g < -15).length, stake: mean(ds.map((d) => d.stake)),
      gainTo75: mean(ds.map((d) => d.to75)), groups };
  });
  // Plain-language percentages: share of the cohort's total room for improvement (gap to 100) held by each dimension
  // (these add up to 100%), and the % rise in the cohort's average overall score if every student reached 75 in it.
  dims.forEach((d) => { d.gapShare = pct(d.stake, 100 - crsMean); d.upliftPct = pct(d.gainTo75, crsMean); });
  const byMean = dims.slice().sort((a, b) => b.mean - a.mean);
  const byStake = dims.slice().sort((a, b) => b.stake - a.stake);
  const areas = [].concat(...dims.map((d) => d.groups));
  const weakAreas = areas.slice().sort((a, b) => a.pct - b.pct).slice(0, 10);
  const strongAreas = areas.slice().sort((a, b) => b.pct - a.pct).slice(0, 5);

  const funnel = reps[0].funnel.map((f, fi) => {
    const vals = reps.map((r) => r.funnel[fi].value);
    const cnt = (s) => reps.filter((r) => r.funnel[fi].status === s).length;
    return { stage: f.stage, sub: f.sub, mix: f.mix, mean: mean(vals), onTrack: cnt('On track'), watch: cnt('Watch'), risk: cnt('Risk') };
  });
  const weakestStage = funnel.slice().sort((a, b) => b.risk - a.risk || a.mean - b.mean)[0];

  const lens = reps[0].lens.rows.map((row, li) => {
    const v = reps.map((r) => r.lens.rows[li].pct); const m = mean(v);
    return { comp: row.comp, where: row.where, mean: m, label: m >= 75 ? 'Strong' : m >= 60 ? 'Developing' : 'Gap', below60: v.filter((x) => x < 60).length };
  });
  const relCounts = ['High', 'Medium', 'Low'].map((l) => ({ level: l, n: reps.filter((r) => r.reliability.level === l).length }));

  const groupBy = (keyFn, labelFn) => {
    const g = {}; reps.forEach((r) => { const k = keyFn(r); (g[k] = g[k] || []).push(r); });
    return Object.keys(g).map((k) => ({ key: k, label: labelFn ? labelFn(g[k][0]) : k, n: g[k].length, crs: mean(g[k].map((r) => r.crs.raw)),
      rr: mean(g[k].map((r) => r.dims[6].score)), pi: mean(g[k].map((r) => r.dims[5].score)), roleKnow: mean(g[k].map((r) => r.lens.rows[0].pct)) }))
      .sort((a, b) => b.n - a.n || b.crs - a.crs);
  };
  const byFamily = groupBy((r) => r.student.primary.code, (r) => r.student.primary.code + ' · ' + r.student.primary.name);
  const wxOrder = (k) => (/^none/i.test(k) ? 0 : parseInt((k.match(/\d+/) || ['999'])[0], 10));
  const byWorkex = groupBy((r) => r.student.workex).sort((a, b) => wxOrder(a.key) - wxOrder(b.key));
  const byStage = groupBy((r) => r.student.stageShort);
  const count = (arr) => { const c = {}; arr.forEach((x) => { c[x] = (c[x] || 0) + 1; }); return Object.keys(c).map((k) => ({ key: k, n: c[k] })).sort((a, b) => b.n - a.n || a.key.localeCompare(b.key)); };
  const industries = count([].concat(...reps.map((r) => r.student.industries.map((i) => i.code + ' ' + i.name)))).slice(0, 8);
  const worries = count(reps.map((r) => r.student.worry));

  // students who need support: CRS below 55 OR final-interview readiness below 60. Named only with consent.
  const needs = items.filter((x) => x.report.crs.display < 55 || x.report.funnel[3].value < 60);
  const row = (x) => { const r = x.report; const w = r.dims.slice().sort((a, b) => a.score - b.score)[0];
    return { name: r.student.name, crs: r.crs.display, band: r.crs.band, weakest: w.name, finalInterview: r.funnel[3].value, reliability: r.reliability.level, primary: r.student.primary.short }; };
  const supportNamed = needs.filter((x) => x.share).map(row).sort((a, b) => a.crs - b.crs);
  const ready = items.filter((x) => x.report.crs.display >= 75);
  const readyNamed = ready.filter((x) => x.share).map(row).sort((a, b) => b.crs - a.crs);

  const allGain = mean(reps.map((r) => r.allTo75 - r.crs.raw));
  const fmtList = (a) => (a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
  const strongPlus = bandCounts[0].n + bandCounts[1].n;
  const summary = `The cohort's average Career Readiness Score™ is ${r1(crsMean).toFixed(1)} (${title(bandOf(crsMean))}). ${strongPlus} of ${n} students (${Math.round(pct(strongPlus, n))}%) are Strong or above, and ${bandCounts[3].n} (${Math.round(pct(bandCounts[3].n, n))}%) need foundational work. ` +
    `The cohort is strongest in ${fmtList(byMean.slice(0, 2).map((d) => d.name))}. ${fmtList(byStake.slice(0, 2).map((d) => d.name))} hold back the overall score the most.`;
  const funnelMsg = `The ${weakestStage.stage.toLowerCase()} is where most students would drop out today: ${weakestStage.risk} of ${n} (${Math.round(pct(weakestStage.risk, n))}%) are at risk, with an average readiness of ${r1(weakestStage.mean).toFixed(1)}.`;

  const priorities = byStake.slice(0, 3).map((d) => ({ code: d.code, name: d.name, mean: d.mean, stake: d.stake, gainTo75: d.gainTo75, gapShare: d.gapShare, upliftPct: d.upliftPct,
    weakest: d.groups.slice().sort((a, b) => a.pct - b.pct)[0], action: DIM_ACTION[d.code], studentsBelow60: d.statusCounts[2].n + d.statusCounts[3].n }));

  return {
    version: INST_VERSION, meta, n, consented: items.filter((x) => x.share).length,
    assessed: { from: dates[0], to: dates[dates.length - 1] },
    minutes: { mean: mean(mins), median: quant(mins, 0.5), n: mins.length },
    crs: { mean: crsMean, display: Math.round(crsMean), band: bandOf(crsMean), bandTitle: title(bandOf(crsMean)), median: quant(crs, 0.5), sd: sd(crs), p25: quant(crs, 0.25), p75: quant(crs, 0.75), min: Math.min(...crs), max: Math.max(...crs) },
    bandCounts, bins, dims, strongest: byMean.slice(0, 2).map((d) => d.code), byStake: byStake.map((d) => d.code),
    weakAreas, strongAreas, funnel, weakestStage: weakestStage.stage, funnelMsg, lens, reliability: relCounts,
    byFamily, byWorkex, byStage, industries, worries,
    support: { criteria: 'CRS below 55, or final-interview readiness below 60', total: needs.length, named: supportNamed, unnamed: needs.length - supportNamed.length },
    ready: { total: ready.length, named: readyNamed, unnamed: ready.length - readyNamed.length },
    allGain, allUpliftPct: pct(allGain, crsMean), priorities, summary,
    smallSample: n < 30,
  };
}
