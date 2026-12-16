// Pure engines for the safety-science, RCA/FMEA and QI tools. No React.
import type { SelfTest } from './selftest';

/* ═════════════ Seeded RNG (mulberry32): same seed, same sequence */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ═════════════ 1. Swiss cheese simulator
   Hole size = probability that a hazard passes a defense. Numbers are illustrative teaching values, not measured rates. */
export type SwissFactor = 'fatigue' | 'lookAlike' | 'alertFatigue' | 'understaffing';
export type SwissFix = 'none' | 'retrain' | 'forcing';
export interface Layer { id: string; label: string; short: string; base: number; human: boolean }
export const SWISS_LAYERS: Layer[] = [
  { id: 'rx', label: 'Prescriber + CPOE dose alert', short: 'Prescribing', base: 0.4, human: true },
  { id: 'pharm', label: 'Pharmacist verification', short: 'Pharmacy', base: 0.3, human: true },
  { id: 'bcma', label: 'Barcode scan (BCMA)', short: 'Barcode', base: 0.25, human: false },
  { id: 'rn', label: 'Nurse double check', short: 'RN check', base: 0.5, human: true },
  { id: 'pt', label: 'Patient / parent speaks up', short: 'Family', base: 0.7, human: true },
];
/** A forcing function is a new design barrier: a hard-stop dose limit that does not depend on vigilance. */
export const FORCING_LAYER: Layer = { id: 'hard', label: 'Smart-pump hard-stop dose limit (forcing function)', short: 'Hard stop', base: 0.05, human: false };
export const SWISS_FACTORS: { id: SwissFactor; label: string; kind: 'active' | 'latent'; adds: Record<string, number>; why: string }[] = [
  { id: 'fatigue', label: 'Fatigue (end of a long shift)', kind: 'active', adds: { rx: 0.15, rn: 0.15 }, why: 'Fatigue raises slips and lapses at the sharp end: prescriber and bedside nurse.' },
  { id: 'lookAlike', label: 'Look-alike packaging', kind: 'latent', adds: { pharm: 0.1, rn: 0.15 }, why: 'A design decision made far from the bedside: two concentrations look the same to pharmacist and nurse.' },
  { id: 'alertFatigue', label: 'Alert fatigue (non-actionable alerts)', kind: 'latent', adds: { rx: 0.25, pharm: 0.1 }, why: 'Too many low-value alerts train people to override the one that matters.' },
  { id: 'understaffing', label: 'Understaffing', kind: 'latent', adds: { bcma: 0.35, rn: 0.2, pt: 0.1 }, why: 'Time pressure drives scanning workarounds, rushed checks and less family teaching.' },
];
export const RETRAIN_FACTOR = 0.9;

export function swissHoles(factors: SwissFactor[], fix: SwissFix): { layer: Layer; p: number }[] {
  const layers = SWISS_LAYERS.map((layer) => {
    let p = layer.base;
    for (const f of SWISS_FACTORS) if (factors.includes(f.id)) p += f.adds[layer.id] ?? 0;
    if (fix === 'retrain' && layer.human) p *= RETRAIN_FACTOR;
    return { layer, p: Math.min(0.98, Math.max(0.01, p)) };
  });
  if (fix === 'forcing') layers.splice(3, 0, { layer: FORCING_LAYER, p: FORCING_LAYER.base });
  return layers;
}
/** Probability a hazard passes every slice = product of hole sizes (slices assumed independent). */
export const swissExpected = (holes: { p: number }[]) => holes.reduce((acc, h) => acc * h.p, 1);

export interface SwissRun { reached: number; blockedAt: number[]; paths: number[] }
/** Monte Carlo: each hazard tries each slice in order. blockedAt[i] counts hazards stopped at slice i; paths holds the stop index of the first 60 hazards (stop = number of slices means it reached the patient). */
export function swissMonteCarlo(holes: { p: number }[], n: number, seed: number): SwissRun {
  const r = rng(seed);
  const blockedAt = holes.map(() => 0);
  const paths: number[] = [];
  let reached = 0;
  for (let k = 0; k < n; k++) {
    let stop = holes.length;
    for (let i = 0; i < holes.length; i++) {
      if (r() >= holes[i].p) { stop = i; break; }
    }
    if (stop === holes.length) reached++;
    else blockedAt[stop]++;
    if (k < 60) paths.push(stop);
  }
  return { reached, blockedAt, paths };
}

/* ═════════════ 2. Event classifier (TJC / AHRQ taxonomy) */
export type Harm = 'none' | 'temporary' | 'severe' | 'permanent' | 'death';
export type EventCat = 'hazardous-condition' | 'near-miss' | 'no-harm' | 'adverse' | 'preventable-adverse' | 'sentinel';
export interface EventFacts {
  /** a circumstance only; no event has happened yet */
  conditionOnly?: boolean;
  reached: boolean;
  harm: Harm;
  /** an error (commission or omission) was involved */
  error: boolean;
  /** the outcome is primarily the natural course of the illness */
  naturalCourse?: boolean;
  /** on the TJC "regardless of harm" list (wrong site, retained object, ABO-incompatible transfusion...) */
  regardlessOfHarm?: boolean;
}
export function classifyEvent(f: EventFacts): EventCat {
  if (f.conditionOnly) return 'hazardous-condition';
  if (!f.reached) return 'near-miss';
  if (f.regardlessOfHarm) return 'sentinel';
  if (f.harm === 'none') return 'no-harm';
  if (!f.naturalCourse && (f.harm === 'severe' || f.harm === 'permanent' || f.harm === 'death')) return 'sentinel';
  return f.error ? 'preventable-adverse' : 'adverse';
}
export const EVENT_LABEL: Record<EventCat, string> = {
  'hazardous-condition': 'Hazardous (unsafe) condition',
  'near-miss': 'Near miss (close call)',
  'no-harm': 'No-harm event',
  adverse: 'Adverse event, not preventable',
  'preventable-adverse': 'Preventable adverse event',
  sentinel: 'Sentinel event',
};

/* ═════════════ 3. Just culture / Incident Decision Tree */
export interface JcAnswers {
  intendedHarm: boolean;
  /** impaired by illness, medication or a substance */
  impaired: boolean;
  /** knowingly chose to work impaired by alcohol or drugs */
  impairedKnowingly: boolean;
  /** a workable rule in routine use existed and the person knowingly departed from it */
  knowinglyDeparted: boolean;
  /** consciously disregarded a substantial, unjustifiable risk they recognized */
  consciousDisregard: boolean;
  /** substitution test: would comparable peers likely have done the same in the same situation? */
  peersSame: boolean;
}
export type JcVerdict = 'malicious' | 'health' | 'reckless' | 'at-risk' | 'human-error';
export interface JcStep { test: string; answer: boolean; note: string }
export function justCulture(a: JcAnswers): { verdict: JcVerdict; response: string; steps: JcStep[]; systemFlag: boolean } {
  const steps: JcStep[] = [];
  steps.push({ test: 'Deliberate harm test', answer: a.intendedHarm, note: a.intendedHarm ? 'Intent to harm is outside the learning system.' : 'No intent to harm.' });
  if (a.intendedHarm) return { verdict: 'malicious', response: 'Refer outside the just-culture process: HR, licensing board, law enforcement as policy requires.', steps, systemFlag: false };
  steps.push({ test: 'Health test', answer: a.impaired, note: a.impaired ? (a.impairedKnowingly ? 'Chose to work impaired by alcohol or drugs.' : 'Illness or an unrecognized medical problem.') : 'No impairment.' });
  if (a.impaired && a.impairedKnowingly) return { verdict: 'reckless', response: 'Reckless: knowingly practicing impaired is conscious disregard of a substantial risk. Remove from duty; remedial or disciplinary action and referral to a physician health program.', steps, systemFlag: false };
  if (a.impaired) return { verdict: 'health', response: 'Health issue: remove from duty for safety, refer to occupational health, support. Not discipline.', steps, systemFlag: true };
  steps.push({ test: 'Foresight test', answer: a.knowinglyDeparted, note: a.knowinglyDeparted ? 'Knowingly departed from a workable rule in routine use.' : 'Did not choose to deviate: the act was inadvertent.' });
  if (a.knowinglyDeparted) {
    steps.push({ test: 'Risk perception', answer: a.consciousDisregard, note: a.consciousDisregard ? 'Saw the substantial risk and took it anyway.' : 'Believed the risk was insignificant or justified (drift).' });
    if (a.consciousDisregard) return { verdict: 'reckless', response: 'Reckless behavior: remedial or disciplinary action, whatever the outcome.', steps, systemFlag: false };
  }
  steps.push({ test: 'Substitution test', answer: a.peersSame, note: a.peersSame ? 'Peers would likely do the same: the system shaped the act.' : 'Peers would likely not: look for training, experience or supervision gaps.' });
  if (a.knowinglyDeparted) return { verdict: 'at-risk', response: a.peersSame ? 'At-risk behavior that has become the norm: coach the person AND remove the reasons for the workaround (scanners, staffing, incentives).' : 'At-risk behavior: coach (make the risk visible), check training and supervision.', steps, systemFlag: a.peersSame };
  return { verdict: 'human-error', response: a.peersSame ? 'Human error: console the person and redesign the system; peers would have erred too.' : 'Human error: console, then check training, experience and supervision for this individual.', steps, systemFlag: true };
}

/* ═════════════ 4. Action hierarchy grading */
export type Strength = 'stronger' | 'intermediate' | 'weaker' | 'blame';
export const STRENGTH_PTS: Record<Strength, number> = { stronger: 3, intermediate: 2, weaker: 1, blame: 0 };
export function gradeActions(strengths: Strength[]) {
  const counts = { stronger: 0, intermediate: 0, weaker: 0, blame: 0 };
  strengths.forEach((s) => counts[s]++);
  const score = strengths.reduce((a, s) => a + STRENGTH_PTS[s], 0);
  const meetsStandard = counts.stronger + counts.intermediate >= 1;
  const mean = strengths.length ? score / strengths.length : 0;
  return { counts, score, mean, meetsStandard };
}

/* ═════════════ 5. FMEA / HFMEA */
export const rpn = (s: number, o: number, d: number) => s * o * d;
export interface FailureMode { id: string; label: string; s: number; o: number; d: number }
export function paretoRpn(modes: FailureMode[]) {
  const rows = modes.map((m) => ({ ...m, rpn: rpn(m.s, m.o, m.d) })).sort((a, b) => b.rpn - a.rpn);
  const total = rows.reduce((a, r) => a + r.rpn, 0) || 1;
  let cum = 0;
  return rows.map((r) => { cum += r.rpn; return { ...r, cumPct: (cum / total) * 100 }; });
}
export const hazardScore = (severity: number, probability: number) => severity * probability;
/** VA HFMEA decision tree: proceed (develop actions and outcome measures) or stop (document rationale). */
export function hfmeaDecision(score: number, singlePointWeakness: boolean, effectiveControl: boolean, obvious: boolean) {
  const path: string[] = [];
  if (score >= 8) path.push(`Hazard score ${score} ≥ 8: warrants action`);
  else {
    path.push(`Hazard score ${score} < 8`);
    if (!singlePointWeakness) { path.push('Not a single-point weakness'); return { proceed: false, path }; }
    path.push('Single-point weakness: analyze anyway');
  }
  if (effectiveControl) { path.push('Effective control measure already in place'); return { proceed: false, path }; }
  path.push('No effective control measure in place');
  if (obvious) { path.push('So obvious that no control is needed'); return { proceed: false, path }; }
  path.push('Not obvious or readily detected');
  return { proceed: true, path };
}

/* ═════════════ 6. Run chart and control chart (Perla 2011; Mohammed 2008) */
export function median(xs: number[]) {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
/** Perla, Provost, Murray 2011, Table 1: [lower, upper] limits for the number of runs, by points not on the median. */
export const RUNS_TABLE: Record<number, [number, number]> = {
  10: [3, 9], 11: [3, 10], 12: [3, 11], 13: [4, 11], 14: [4, 12], 15: [5, 12], 16: [5, 13], 17: [5, 13], 18: [6, 14], 19: [6, 15], 20: [6, 16],
  21: [7, 16], 22: [7, 17], 23: [7, 17], 24: [8, 18], 25: [8, 18], 26: [9, 19], 27: [10, 19], 28: [10, 20], 29: [10, 20], 30: [11, 21],
  31: [11, 22], 32: [11, 23], 33: [12, 23], 34: [12, 24], 35: [12, 24], 36: [13, 25], 37: [13, 25], 38: [14, 26], 39: [14, 26], 40: [15, 27],
};
export interface RunAnalysis {
  center: number;
  useful: number;
  runs: number;
  limits: [number, number] | null;
  runsSignal: 'too-few' | 'too-many' | 'ok' | 'n/a';
  /** index ranges [start, end] of shifts (≥6 consecutive on one side; points on the median skipped) */
  shifts: [number, number][];
  /** index ranges of trends (≥5 consecutive points all rising or all falling; repeats skipped) */
  trends: [number, number][];
  astronomical: number[];
}
export function analyzeRun(data: number[], baselineN?: number): RunAnalysis {
  const base = data.slice(0, baselineN && baselineN >= 1 ? Math.min(baselineN, data.length) : data.length);
  const center = median(base);
  const sides = data.map((v) => (v > center ? 1 : v < center ? -1 : 0));
  const useful = sides.filter((s) => s !== 0).length;
  let runs = 0;
  let prev = 0;
  for (const s of sides) { if (s === 0) continue; if (s !== prev) runs++; prev = s; }
  const limits = RUNS_TABLE[useful] ?? null;
  const runsSignal: RunAnalysis['runsSignal'] = !limits ? 'n/a' : runs < limits[0] ? 'too-few' : runs > limits[1] ? 'too-many' : 'ok';
  const shifts: [number, number][] = [];
  let side = 0, count = 0, start = -1, last = -1;
  const closeShift = () => { if (count >= 6) shifts.push([start, last]); };
  sides.forEach((s, i) => {
    if (s === 0) return;
    if (s === side) { count++; last = i; } else { closeShift(); side = s; count = 1; start = i; last = i; }
  });
  closeShift();
  const trends: [number, number][] = [];
  let dir = 0, tStart = 0, tCount = 1, tLast = 0;
  const closeTrend = () => { if (tCount >= 5) trends.push([tStart, tLast]); };
  for (let i = 1; i < data.length; i++) {
    const diff = data[i] - data[tLast];
    if (diff === 0) continue;
    const d = diff > 0 ? 1 : -1;
    if (d === dir) { tCount++; tLast = i; } else { closeTrend(); dir = d; tStart = tLast; tCount = 2; tLast = i; }
  }
  closeTrend();
  // Rule 4 is a judgment call; the engine only suggests candidates far from the rest of the data (robust z > 3.5 using all points).
  const allMed = median(data);
  const mad = median(data.map((v) => Math.abs(v - allMed))) * 1.4826;
  const astronomical = mad > 0 ? data.map((v, i) => (Math.abs(v - allMed) / mad > 3.5 ? i : -1)).filter((i) => i >= 0) : [];
  return { center, useful, runs, limits, runsSignal, shifts, trends, astronomical };
}
export interface ControlAnalysis { mean: number; sigma: number; ucl: number; lcl: number; outside: number[]; runOf8: [number, number][]; twoOfThree: number[] }
/** Individuals (XmR) chart: sigma = mean moving range / 1.128; limits = mean ± 3 sigma; all from the baseline points. */
export function analyzeControl(data: number[], baselineN?: number): ControlAnalysis {
  const base = data.slice(0, baselineN && baselineN >= 2 ? Math.min(baselineN, data.length) : data.length);
  const mean = base.reduce((a, b) => a + b, 0) / (base.length || 1);
  let mr = 0;
  for (let i = 1; i < base.length; i++) mr += Math.abs(base[i] - base[i - 1]);
  const mrBar = base.length > 1 ? mr / (base.length - 1) : 0;
  const sigma = mrBar / 1.128;
  const ucl = mean + 3 * sigma, lcl = mean - 3 * sigma;
  const outside = data.map((v, i) => (v > ucl || v < lcl ? i : -1)).filter((i) => i >= 0);
  const runOf8: [number, number][] = [];
  let side = 0, count = 0, start = 0;
  data.forEach((v, i) => {
    const s = v > mean ? 1 : v < mean ? -1 : 0;
    if (s !== 0 && s === side) count++;
    else { if (count >= 8) runOf8.push([start, i - 1]); side = s; count = s === 0 ? 0 : 1; start = i; }
  });
  if (count >= 8) runOf8.push([start, data.length - 1]);
  const twoOfThree: number[] = [];
  for (let i = 2; i < data.length; i++) {
    const w = [data[i - 2], data[i - 1], data[i]];
    const hi = w.filter((v) => v > mean + 2 * sigma).length;
    const lo = w.filter((v) => v < mean - 2 * sigma).length;
    if (hi >= 2 || lo >= 2) twoOfThree.push(i);
  }
  return { mean, sigma, ucl, lcl, outside, runOf8, twoOfThree };
}

/* ═════════════ 7. PDSA ramp */
export const PDSA_SCALES = [
  { id: 'one', label: '1 patient', n: 1 },
  { id: 'five', label: 'Next 5 patients', n: 5 },
  { id: 'shift', label: '1 shift (12)', n: 12 },
  { id: 'week', label: '1 week (40)', n: 40 },
  { id: 'all', label: 'All shifts, 1 month (160)', n: 160 },
] as const;
export type PdsaChange = 'screen' | 'premix' | 'email' | 'signoff';
export const PDSA_BASELINE = 45;
/** Illustrative true effect of each change on the % of patients given antibiotics within 60 minutes. */
export const PDSA_EFFECT: Record<PdsaChange, number> = { screen: 25, premix: 15, email: 2, signoff: -12 };
/** Deterministic observed result: true rate plus sampling noise that shrinks as the test grows. */
export function pdsaResult(changes: PdsaChange[], scaleIdx: number, cycle: number) {
  const trueRate = Math.min(98, Math.max(5, PDSA_BASELINE + changes.reduce((a, c) => a + PDSA_EFFECT[c], 0)));
  const n = PDSA_SCALES[scaleIdx].n;
  const r = rng(1000 + cycle * 37 + scaleIdx * 11 + changes.length * 101);
  let hits = 0;
  for (let i = 0; i < n; i++) if (r() * 100 < trueRate) hits++;
  return { observed: Math.round((hits / n) * 100), n, trueRate };
}
export type PdsaAct = 'adapt' | 'adopt' | 'abandon';
export function judgeAct(act: PdsaAct, observed: number, prediction: number, scaleIdx: number, n: number) {
  const worse = observed < PDSA_BASELINE - 5;
  const better = observed >= PDSA_BASELINE + 10;
  if (n <= 5 && act === 'abandon' && !worse) return { ok: false, msg: `n = ${n} is too small to give up on: a small test is for learning, not proof. Adapt and test again.` };
  if (worse) return act === 'adopt'
    ? { ok: false, msg: 'Do not scale a change that made things worse.' }
    : { ok: true, msg: `Result fell below the ${PDSA_BASELINE}% baseline. ${act === 'abandon' ? 'Abandoning is reasonable.' : 'Adapting is reasonable if you learned why it failed.'}` };
  if (act === 'adopt' && scaleIdx < 3) return { ok: false, msg: `Adopting after a test on ${PDSA_SCALES[scaleIdx].label.toLowerCase()} skips the ramp. Run the next, larger test first.` };
  if (act === 'adopt' && !better) return { ok: false, msg: 'No clear improvement yet: adapt before you implement.' };
  if (act === 'adopt') return { ok: true, msg: `Tested on ${PDSA_SCALES[scaleIdx].label.toLowerCase()} with ${observed}% (prediction ${prediction}%). Ready to implement; keep watching the balancing measure.` };
  if (act === 'abandon') return better ? { ok: false, msg: 'It worked: abandoning throws away a real gain.' } : { ok: true, msg: 'Little effect: abandoning is defensible, or adapt the idea.' };
  return { ok: true, msg: `Adapt: use what the gap between prediction (${prediction}%) and result (${observed}%) taught you, then test larger.` };
}

/* ═════════════ Hand-worked checks */
const baseHoles = swissHoles([], 'none');
const allBad = swissHoles(['fatigue', 'lookAlike', 'alertFatigue', 'understaffing'], 'none');
const mc1 = swissMonteCarlo(baseHoles, 1000, 42);
const mc2 = swissMonteCarlo(baseHoles, 1000, 42);
const mcBig = swissMonteCarlo(allBad, 10000, 7);
const shiftData = [10, 12, 11, 13, 9, 12, 11, 10, 18, 19, 17, 20, 18, 21, 19, 22];
const ra = analyzeRun(shiftData, 8);
const ctl = analyzeControl([10, 12, 10, 12, 10, 12, 10, 12, 10, 12, 30], 10);
const trendRa = analyzeRun([5, 6, 6, 7, 8, 9, 3, 4, 5, 4, 5]);

export const TESTS: SelfTest[] = [
  ['Swiss baseline: hazards per 1000 reaching patient = .4×.3×.25×.5×.7×1000', swissExpected(baseHoles) * 1000, 10.5, 1e-9],
  ['Swiss + forcing function: per 1000 = 10.5 × 0.05', swissExpected(swissHoles([], 'forcing')) * 1000, 0.525, 1e-9],
  ['Swiss all latent + fatigue: per 1000 = .8×.5×.6×.98×.8×1000', swissExpected(allBad) * 1000, 188.16, 1e-6],
  ['Swiss Monte Carlo reproducible with seed 42 (difference)', Math.abs(mc1.reached - mc2.reached) + Math.abs(mc1.blockedAt[0] - mc2.blockedAt[0]), 0, 0],
  ['Swiss Monte Carlo n = 10,000 within 4 SD (SD ≈ 39) of expected 1881.6', mcBig.reached, 1881.6, 160],
  ['FMEA RPN S9 O3 D6', rpn(9, 3, 6), 162, 0],
  ['FMEA maximum RPN', rpn(10, 10, 10), 1000, 0],
  ['HFMEA hazard score catastrophic (4) × occasional (3)', hazardScore(4, 3), 12, 0],
  ['HFMEA score 6, not a single-point weakness → stop (0)', Number(hfmeaDecision(6, false, false, false).proceed), 0, 0],
  ['HFMEA score 12, no control, not obvious → proceed (1)', Number(hfmeaDecision(12, false, false, false).proceed), 1, 0],
  ['Run chart: baseline median of first 8 points', ra.center, 11, 0],
  ['Run chart: one shift (8 points above median) after week 8', ra.shifts.length, 1, 0],
  ['Run chart: runs (crossings + 1) for the shift dataset', ra.runs, 6, 0],
  ['Run chart: useful observations (2 points on the median dropped)', ra.useful, 14, 0],
  ['Runs table: lower limit for 20 useful points', RUNS_TABLE[20][0], 6, 0],
  ['Run chart: trend of 5 with a repeated value counted once', trendRa.trends.length, 1, 0],
  ['Control chart: mean of alternating 10/12 baseline', ctl.mean, 11, 1e-9],
  ['Control chart: UCL = 11 + 3 × (2 / 1.128)', ctl.ucl, 11 + 6 / 1.128, 1e-9],
  ['Control chart: value 30 flagged outside 3 sigma (count)', ctl.outside.length, 1, 0],
  ['Event: error caught before reaching patient = near miss (1)', Number(classifyEvent({ reached: false, harm: 'none', error: true }) === 'near-miss'), 1, 0],
  ['Event: wrong-site surgery with no lasting harm = sentinel (1)', Number(classifyEvent({ reached: true, harm: 'temporary', error: true, regardlessOfHarm: true }) === 'sentinel'), 1, 0],
  ['Just culture: knowingly skipped scan, peers do it, risk not perceived = at-risk (1)', Number(justCulture({ intendedHarm: false, impaired: false, impairedKnowingly: false, knowinglyDeparted: true, consciousDisregard: false, peersSame: true }).verdict === 'at-risk'), 1, 0],
  ['Action grade: forcing function + training + memo = 3 + 1 + 1', gradeActions(['stronger', 'weaker', 'weaker']).score, 5, 0],
];
