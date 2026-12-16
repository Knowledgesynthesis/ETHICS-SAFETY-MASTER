import type { SelfTest } from './selftest';

/* Pure engines and teaching data for the safetyB tools (medication safety; teams, handoffs and
   checklists; diagnostic safety). Every number here matches verified-safetyB.md. */

/* ───────────────────────── shared helpers */

/** Deterministic PRNG (mulberry32) so simulations replay identically for a given seed. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Relative reduction from a baseline rate to a new rate (0.4 = 40% lower). */
export function relReduction(before: number, after: number): number {
  return before === 0 ? 0 : (before - after) / before;
}

/** Format a 0-1 fraction as a percent. */
export const pct = (x: number, d = 0) => `${(x * 100).toFixed(d)}%`;

export const LB_PER_KG = 2.20462;
export const lbToKg = (lb: number) => lb / LB_PER_KG;

/** Dose a child receives when a weight in pounds is typed into the kilogram field. */
export function lbAsKgDose(mgPerKg: number, weightLb: number) {
  const intended = mgPerKg * lbToKg(weightLb);
  const given = mgPerKg * weightLb;
  return { intended, given, factor: given / intended };
}

/* ───────────────────────── 1. order-hunt */

export type ErrKind =
  | 'U' | 'IU' | 'QD' | 'QOD' | 'trailing' | 'leading' | 'MS'
  | 'cc' | 'mcg' | 'sq' | 'dc' | 'drugAbbr' | 'comma' | 'nospace' | 'lb' | 'lbcalc';

export const ERR_INFO: Record<ErrKind, { label: string; hazard: string; safe: string; src: string[]; tjc: boolean }> = {
  U: { label: 'U for unit', hazard: 'A handwritten or poorly printed U reads as 0 or 4, so 10 U becomes 100: a 10-fold or greater overdose.', safe: 'Write "units".', src: ['sb-tjc-dnu', 'sb-ismp-abbr'], tjc: true },
  IU: { label: 'IU', hazard: 'Misread as IV (intravenous) or as the number 10.', safe: 'Write "units" (TJC also accepts "International Unit").', src: ['sb-tjc-dnu', 'sb-ismp-abbr'], tjc: true },
  QD: { label: 'QD', hazard: 'Confused with QID (four times daily); the period after Q can look like an I.', safe: 'Write "daily".', src: ['sb-tjc-dnu'], tjc: true },
  QOD: { label: 'QOD', hazard: 'Confused with QD or QID; the O can look like an I.', safe: 'Write "every other day".', src: ['sb-tjc-dnu'], tjc: true },
  trailing: { label: 'Trailing zero', hazard: 'If the decimal point is missed, 5.0 mg is read as 50 mg: a 10-fold overdose.', safe: 'Write the whole number with no trailing zero ("5 mg").', src: ['sb-tjc-dnu'], tjc: true },
  leading: { label: 'Missing leading zero', hazard: 'If the decimal point is missed, .05 mg is read as 5 mg: a 100-fold overdose.', safe: 'Always put a zero before a decimal ("0.05 mg").', src: ['sb-tjc-dnu'], tjc: true },
  MS: { label: 'MS / MSO4 / MgSO4', hazard: 'Morphine sulfate and magnesium sulfate abbreviations are confused with each other.', safe: 'Write "morphine sulfate" or "magnesium sulfate".', src: ['sb-tjc-dnu'], tjc: true },
  cc: { label: 'cc', hazard: 'Mistaken for U (units) when poorly written.', safe: 'Write "mL".', src: ['sb-ismp-abbr'], tjc: false },
  mcg: { label: 'µg', hazard: 'The Greek mu is mistaken for an m, so micrograms become milligrams: a 1000-fold overdose.', safe: 'Write "mcg".', src: ['sb-ismp-abbr'], tjc: false },
  sq: { label: 'SQ', hazard: 'SQ is misread as SL (sublingual) or "5 every".', safe: 'Write "SUBQ" or "subcutaneously".', src: ['sb-ismp-abbr'], tjc: false },
  dc: { label: 'D/C', hazard: 'Means either "discharge" or "discontinue": medications get stopped by mistake.', safe: 'Write "discharge" or "discontinue".', src: ['sb-ismp-abbr'], tjc: false },
  drugAbbr: { label: 'Drug name abbreviation', hazard: 'HCTZ (hydrochlorothiazide) is mistaken for hydrocortisone.', safe: 'Write the full drug name.', src: ['sb-ismp-abbr'], tjc: false },
  comma: { label: 'No comma in a large dose', hazard: '600000 is easily misread as 60000 or 6000000.', safe: 'Write "600,000 units" (or "600 thousand units").', src: ['sb-ismp-abbr'], tjc: false },
  nospace: { label: 'Dose and unit run together', hazard: 'In "10mg" the m can read as a zero: a 10- to 100-fold overdose.', safe: 'Put a space between dose and unit ("10 mg").', src: ['sb-ismp-abbr'], tjc: false },
  lb: { label: 'Weight in pounds', hazard: 'Pounds entered where kilograms are expected inflate every weight-based dose 2.2-fold.', safe: 'Weigh in kilograms and record only kilograms.', src: ['sb-sea39', 'sb-ena-kg'], tjc: false },
  lbcalc: { label: 'Dose calculated from pounds', hazard: '15 mg/kg × 26 (pounds) = 390 mg, but the child weighs 11.8 kg, so the correct dose is about 177 mg: a 2.2-fold overdose.', safe: 'Recalculate from the weight in kilograms (15 × 11.8 ≈ 177 mg; check against the maximum dose).', src: ['sb-sea39', 'sb-kaushal2001'], tjc: false },
};

/** A segment of an order line; `err` marks a hazard the learner should flag. */
export interface Seg { t: string; err?: ErrKind }
export interface OrderSheet { id: string; label: string; header: string; lines: Seg[][] }

export const ORDER_SHEETS: OrderSheet[] = [
  {
    id: 'adult', label: 'Adult ward', header: 'Hollis Begay · 67 y · 81 kg · NKDA · Heart failure, AF',
    lines: [
      [{ t: 'Insulin glargine ' }, { t: '10 U', err: 'U' }, { t: ' subcutaneously at bedtime' }],
      [{ t: 'Lisinopril 10 mg PO ' }, { t: 'QD', err: 'QD' }],
      [{ t: 'Warfarin ' }, { t: '5.0 mg', err: 'trailing' }, { t: ' PO daily at 17:00' }],
      [{ t: 'Levothyroxine ' }, { t: '.05 mg', err: 'leading' }, { t: ' PO daily before breakfast' }],
      [{ t: 'MSO4', err: 'MS' }, { t: ' 2 mg IV every 3 h as needed for severe pain' }],
      [{ t: 'Furosemide 40 mg IV ' }, { t: 'QOD', err: 'QOD' }],
      [{ t: 'Cholecalciferol 1,000 ' }, { t: 'IU', err: 'IU' }, { t: ' PO daily' }],
      [{ t: 'Acetaminophen 650 mg PO every 6 h as needed for fever' }],
    ],
  },
  {
    id: 'peds', label: 'Pediatric ED', header: 'Ana Lucía Torres · 2 y · weight 26 lb · NKDA · Otitis media, fever',
    lines: [
      [{ t: 'Weight: ' }, { t: '26 lb', err: 'lb' }, { t: ' (per parent)' }],
      [{ t: 'Acetaminophen 15 mg/kg = ' }, { t: '390 mg', err: 'lbcalc' }, { t: ' PO every 6 h as needed' }],
      [{ t: 'Ibuprofen 100 mg PO every 6 h as needed, give 5 ' }, { t: 'cc', err: 'cc' }],
      [{ t: 'Ondansetron 1.6 mg PO once' }],
      [{ t: 'Penicillin G benzathine ' }, { t: '600000 units', err: 'comma' }, { t: ' IM once' }],
      [{ t: 'Phytonadione ' }, { t: '1.0 mg', err: 'trailing' }, { t: ' PO once' }],
      [{ t: 'Albuterol 2.5 mg nebulized every 4 h as needed' }],
    ],
  },
  {
    id: 'icu', label: 'ICU', header: 'Thandiwe Mokoena · 58 y · 72 kg · Allergy: sulfa · Septic shock',
    lines: [
      [{ t: 'Heparin infusion 18 ' }, { t: 'u', err: 'U' }, { t: '/kg/h, adjust per protocol' }],
      [{ t: 'MgSO4', err: 'MS' }, { t: ' 2 g IV over 1 h' }],
      [{ t: 'Fentanyl ' }, { t: '25 µg', err: 'mcg' }, { t: ' IV every 1 h as needed' }],
      [{ t: 'Enoxaparin 40 mg ' }, { t: 'SQ', err: 'sq' }, { t: ' daily' }],
      [{ t: 'Potassium chloride 20 mEq PO, ' }, { t: 'D/C', err: 'dc' }, { t: ' after 2 doses' }],
      [{ t: 'HCTZ', err: 'drugAbbr' }, { t: ' 25 mg PO daily' }],
      [{ t: 'Propranolol ' }, { t: '10mg', err: 'nospace' }, { t: ' PO every 8 h' }],
      [{ t: 'Norepinephrine 4 mg in 250 mL, titrate to MAP 65 mm Hg or higher' }],
    ],
  },
];

export const segKey = (line: number, seg: number) => `${line}:${seg}`;

/** Score a hunt: hits = hazards flagged; falseFlags = clean text flagged; misses = hazards left. */
export function scoreHunt(sheet: OrderSheet, flagged: Set<string>) {
  let hits = 0, total = 0, falseFlags = 0;
  sheet.lines.forEach((line, li) => line.forEach((s, si) => {
    const k = segKey(li, si);
    if (s.err) { total++; if (flagged.has(k)) hits++; } else if (flagged.has(k)) falseFlags++;
  }));
  const score = Math.max(0, hits - falseFlags);
  return { hits, total, falseFlags, misses: total - hits, score, pct: total ? score / total : 0 };
}

/* ───────────────────────── 2. lasa-drill */

export interface LasaPair { tall: [string, string]; use: [string, string] }
/** Pairs from the FDA Name Differentiation Project, with a short use to tell them apart. */
export const LASA_PAIRS: LasaPair[] = [
  { tall: ['hydrALAZINE', 'hydrOXYzine'], use: ['antihypertensive', 'antihistamine (itch, anxiety)'] },
  { tall: ['glipiZIDE', 'glyBURIDE'], use: ['sulfonylurea', 'sulfonylurea (longer-acting)'] },
  { tall: ['DOBUTamine', 'DOPamine'], use: ['inotrope', 'vasopressor/inotrope'] },
  { tall: ['vinBLAStine', 'vinCRIStine'], use: ['vinca alkaloid', 'vinca alkaloid (fatal if intrathecal)'] },
  { tall: ['predniSONE', 'prednisoLONE'], use: ['oral steroid', 'oral steroid (liquid for children)'] },
  { tall: ['buPROPion', 'busPIRone'], use: ['antidepressant/smoking cessation', 'anxiolytic'] },
  { tall: ['CISplatin', 'CARBOplatin'], use: ['platinum chemotherapy', 'platinum chemotherapy (different dosing)'] },
  { tall: ['DAUNOrubicin', 'DOXOrubicin'], use: ['anthracycline', 'anthracycline'] },
  { tall: ['niCARdipine', 'NIFEdipine'], use: ['IV calcium channel blocker', 'oral calcium channel blocker'] },
  { tall: ['traZODone', 'traMADol'], use: ['antidepressant/sleep', 'opioid analgesic'] },
  { tall: ['risperiDONE', 'rOPINIRole'], use: ['antipsychotic', 'dopamine agonist (Parkinson, RLS)'] },
  { tall: ['cycloSPORINE', 'cycloSERINE'], use: ['immunosuppressant', 'antituberculous'] },
  { tall: ['chlorproMAZINE', 'chlorproPAMIDE'], use: ['antipsychotic', 'sulfonylurea'] },
  { tall: ['medroxyPROGESTERone', 'methylPREDNISolone'], use: ['progestin', 'corticosteroid'] },
];

/** One drill trial: show a target name, then a shelf of four labels; the learner taps the match. */
export interface LasaTrial { target: string; options: string[]; answer: number; pair: number }

export function buildLasaTrials(seed: number, n: number): LasaTrial[] {
  const r = rng(seed);
  const trials: LasaTrial[] = [];
  for (let k = 0; k < n; k++) {
    const p = Math.floor(r() * LASA_PAIRS.length);
    const side = r() < 0.5 ? 0 : 1;
    const target = LASA_PAIRS[p].tall[side];
    const twin = LASA_PAIRS[p].tall[1 - side];
    let q = Math.floor(r() * LASA_PAIRS.length);
    if (q === p) q = (q + 1) % LASA_PAIRS.length;
    const decoys = [target, twin, LASA_PAIRS[q].tall[0], LASA_PAIRS[q].tall[1]];
    for (let i = decoys.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [decoys[i], decoys[j]] = [decoys[j], decoys[i]]; }
    trials.push({ target, options: decoys, answer: decoys.indexOf(target), pair: p });
  }
  return trials;
}

/** Accuracy, mean time, and "twin" picks (chose the look-alike partner). */
export function lasaStats(results: { correct: boolean; ms: number; twin: boolean }[]) {
  const n = results.length;
  if (!n) return { n: 0, acc: 0, meanMs: 0, twins: 0 };
  const correct = results.filter((x) => x.correct).length;
  return { n, acc: correct / n, meanMs: results.reduce((s, x) => s + x.ms, 0) / n, twins: results.filter((x) => x.twin).length };
}

/* ───────────────────────── 3. med-rec */

export interface Med { drug: string; dose: string; cls: string }
export type DiscKind = 'omission' | 'duplication' | 'dose' | 'interaction' | 'new';
export interface Disc { kind: DiscKind; drug: string; detail: string; harm: 'high' | 'moderate' | 'low' }
export interface RecCase {
  id: string; label: string; patient: string;
  home: Med[]; admit: Med[]; discharge: Med[];
  interactions: { a: string; b: string; why: string; harm: 'high' | 'moderate' }[];
  notes: Record<string, string>;
}

export const REC_CASES: RecCase[] = [
  {
    id: 'okafor', label: 'Heart failure admission', patient: 'Grace Okafor, 74 · heart failure, atrial fibrillation, hypothyroidism',
    home: [
      { drug: 'furosemide', dose: '40 mg daily', cls: 'loop diuretic' },
      { drug: 'apixaban', dose: '5 mg twice daily', cls: 'anticoagulant' },
      { drug: 'metoprolol succinate', dose: '50 mg daily', cls: 'beta blocker' },
      { drug: 'sertraline', dose: '50 mg daily', cls: 'SSRI' },
      { drug: 'levothyroxine', dose: '75 mcg daily', cls: 'thyroid' },
    ],
    admit: [
      { drug: 'furosemide', dose: '40 mg IV twice daily', cls: 'loop diuretic' },
      { drug: 'metoprolol tartrate', dose: '25 mg twice daily', cls: 'beta blocker' },
      { drug: 'levothyroxine', dose: '75 mcg daily', cls: 'thyroid' },
      { drug: 'enoxaparin', dose: '40 mg SUBQ daily', cls: 'anticoagulant' },
    ],
    discharge: [
      { drug: 'furosemide', dose: '40 mg twice daily', cls: 'loop diuretic' },
      { drug: 'apixaban', dose: '5 mg twice daily', cls: 'anticoagulant' },
      { drug: 'enoxaparin', dose: '40 mg SUBQ daily', cls: 'anticoagulant' },
      { drug: 'metoprolol succinate', dose: '50 mg daily', cls: 'beta blocker' },
      { drug: 'levothyroxine', dose: '75 mcg daily', cls: 'thyroid' },
    ],
    interactions: [{ a: 'apixaban', b: 'enoxaparin', why: 'Two anticoagulants together sharply raise bleeding risk.', harm: 'high' }],
    notes: {
      apixaban: 'Unintended omission of an anticoagulant in atrial fibrillation risks stroke; hold or continue on purpose and document why.',
      sertraline: 'Omitted SSRI: discontinuation symptoms; easy to miss when the ED list is short.',
      'metoprolol succinate': 'Formulation switch (succinate daily → tartrate twice daily) with a dose change; confirm it is intended.',
      furosemide: 'IV twice daily in hospital and 40 mg twice daily at discharge are intended changes for fluid overload; the discharge list must say the dose changed.',
      enoxaparin: 'New prophylactic enoxaparin. Defensible only while apixaban is held; continuing both (as on the discharge list) is an unintended duplication that raises bleeding risk.',
    },
  },
  {
    id: 'reyes', label: 'Post-op hip fracture', patient: 'Teodoro Reyes, 81 · hip fracture repair, diabetes, chronic pain, insomnia',
    home: [
      { drug: 'metformin', dose: '1000 mg twice daily', cls: 'biguanide' },
      { drug: 'oxycodone', dose: '5 mg every 6 h as needed', cls: 'opioid' },
      { drug: 'lorazepam', dose: '1 mg at bedtime', cls: 'benzodiazepine' },
      { drug: 'atorvastatin', dose: '40 mg daily', cls: 'statin' },
      { drug: 'insulin glargine', dose: '20 units at bedtime', cls: 'insulin' },
    ],
    admit: [
      { drug: 'insulin glargine', dose: '20 units at bedtime', cls: 'insulin' },
      { drug: 'insulin lispro', dose: 'correction scale with meals', cls: 'insulin' },
      { drug: 'hydromorphone', dose: '0.5 mg IV every 3 h as needed', cls: 'opioid' },
      { drug: 'oxycodone', dose: '5 mg every 4 h as needed', cls: 'opioid' },
      { drug: 'atorvastatin', dose: '40 mg daily', cls: 'statin' },
    ],
    discharge: [
      { drug: 'metformin', dose: '1000 mg twice daily', cls: 'biguanide' },
      { drug: 'insulin glargine', dose: '20 units at bedtime', cls: 'insulin' },
      { drug: 'oxycodone', dose: '10 mg every 4 h as needed', cls: 'opioid' },
      { drug: 'lorazepam', dose: '1 mg at bedtime', cls: 'benzodiazepine' },
      { drug: 'atorvastatin', dose: '40 mg daily', cls: 'statin' },
    ],
    interactions: [{ a: 'oxycodone', b: 'lorazepam', why: 'Opioid plus benzodiazepine adds respiratory depression risk; CDC advises particular caution and offering naloxone.', harm: 'high' }],
    notes: {
      metformin: 'Held on admission (perioperative, possible contrast): an intended hold, but it must be documented, then resumed at discharge.',
      lorazepam: 'Omitted on admission: benzodiazepine withdrawal can cause delirium in older adults; decide deliberately.',
      oxycodone: 'Two opioids ordered as needed at once (IV hydromorphone and oral oxycodone) need clear rules for which to give; the discharge dose is doubled from home.',
      hydromorphone: 'A second as-needed opioid: a duplication unless the order states when to use each.',
      'insulin lispro': 'New in hospital for correction; appropriately not continued at discharge.',
    },
  },
  {
    id: 'nguyen', label: 'Pediatric asthma', patient: 'Bao Nguyen, 9 · 28 kg · asthma exacerbation, ADHD',
    home: [
      { drug: 'fluticasone inhaler', dose: '88 mcg twice daily', cls: 'inhaled steroid' },
      { drug: 'albuterol inhaler', dose: '2 puffs every 4 h as needed', cls: 'bronchodilator' },
      { drug: 'methylphenidate ER', dose: '18 mg every morning', cls: 'stimulant' },
    ],
    admit: [
      { drug: 'albuterol nebulized', dose: '5 mg every 2 h', cls: 'bronchodilator' },
      { drug: 'dexamethasone', dose: '16 mg PO once', cls: 'systemic steroid' },
    ],
    discharge: [
      { drug: 'albuterol inhaler', dose: '4 puffs every 4 h for 2 days, then as needed', cls: 'bronchodilator' },
      { drug: 'methylphenidate ER', dose: '18 mg every morning', cls: 'stimulant' },
    ],
    interactions: [],
    notes: {
      'fluticasone inhaler': 'Controller inhaled steroid dropped at discharge: an omission that raises the risk of another exacerbation.',
      'methylphenidate ER': 'Held in hospital, resumed at discharge; confirm the family knows.',
      albuterol: 'Route and dose change from inhaler to nebulizer in hospital is intended; the discharge plan states a new schedule.',
      dexamethasone: 'New single-dose systemic steroid in hospital; nothing to continue at discharge.',
    },
  },
];

export const medBase = (d: string) => d.replace(/ (succinate|tartrate|inhaler|nebulized|ER)$/, '');

/** Compare two lists: omissions (in A not B), new drugs, dose or formulation changes,
    same-class duplications within B, and listed interactions present in B. */
export function reconcile(a: Med[], b: Med[], interactions: RecCase['interactions']): Disc[] {
  const out: Disc[] = [];
  const bBase = new Map(b.map((m) => [medBase(m.drug), m]));
  const aBase = new Map(a.map((m) => [medBase(m.drug), m]));
  for (const m of a) {
    const match = bBase.get(medBase(m.drug));
    if (!match) out.push({ kind: 'omission', drug: m.drug, detail: `${m.drug} ${m.dose} is missing`, harm: m.cls === 'anticoagulant' || m.cls === 'inhaled steroid' || m.cls === 'benzodiazepine' ? 'high' : 'moderate' });
    else if (match.dose !== m.dose || match.drug !== m.drug) out.push({ kind: 'dose', drug: m.drug, detail: `${m.drug} ${m.dose} → ${match.drug} ${match.dose}`, harm: 'moderate' });
  }
  for (const m of b) if (!aBase.has(medBase(m.drug))) out.push({ kind: 'new', drug: m.drug, detail: `${m.drug} ${m.dose} is new`, harm: 'low' });
  const byCls = new Map<string, Med[]>();
  for (const m of b) byCls.set(m.cls, [...(byCls.get(m.cls) ?? []), m]);
  for (const [cls, ms] of byCls) {
    if (ms.length > 1 && cls !== 'insulin') out.push({ kind: 'duplication', drug: ms[1].drug, detail: `${ms.map((x) => x.drug).join(' + ')}: two ${cls}s`, harm: cls === 'anticoagulant' ? 'high' : 'moderate' });
  }
  const names = new Set(b.map((m) => medBase(m.drug)));
  const dupCls = new Set([...byCls].filter(([c, ms]) => ms.length > 1 && c !== 'insulin').map(([c]) => c));
  const clsOf = new Map(b.map((m) => [medBase(m.drug), m.cls]));
  for (const x of interactions) if (names.has(x.a) && names.has(x.b) && !(clsOf.get(x.a) === clsOf.get(x.b) && dupCls.has(clsOf.get(x.a)!))) out.push({ kind: 'interaction', drug: x.b, detail: `${x.a} + ${x.b}: ${x.why}`, harm: x.harm });
  return out;
}

/* ───────────────────────── 4. bcma-sim */

export interface BcmaOrder { patient: string; mrn: string; drug: string; dose: number; unit: string; route: string; due: number }
export interface BcmaScan {
  bedsidePatientMrn: string;   // who is actually in the bed
  wristbandScanned: 'patient' | 'copied' | 'none';
  copiedLabelMrn?: string;     // MRN on the copied label (workaround)
  drug: string; dose: number; route: string;
  time: number;                // minutes from midnight
  override: boolean;           // nurse clicks through any warning
}
export interface RightCheck { right: 'patient' | 'drug' | 'dose' | 'route' | 'time'; systemSays: 'ok' | 'alert' | 'blind'; truth: 'ok' | 'wrong'; note: string }

/** BCMA checks the scanned wristband against the order; it cannot know who is really in the bed. */
export function bcmaCheck(order: BcmaOrder, s: BcmaScan, windowMin = 60): RightCheck[] {
  const scannedMrn = s.wristbandScanned === 'patient' ? s.bedsidePatientMrn : s.wristbandScanned === 'copied' ? s.copiedLabelMrn ?? order.mrn : null;
  const truePatientOk = s.bedsidePatientMrn === order.mrn;
  const patient: RightCheck = {
    right: 'patient',
    systemSays: scannedMrn === null ? 'blind' : scannedMrn === order.mrn ? 'ok' : 'alert',
    truth: truePatientOk ? 'ok' : 'wrong',
    note: s.wristbandScanned === 'copied' ? 'A copied label tells the scanner the right MRN no matter who is in the bed.' : s.wristbandScanned === 'none' ? 'Wristband not scanned: the patient check is skipped.' : 'Scanning the wristband on the patient links the dose to the person.',
  };
  const drug: RightCheck = { right: 'drug', systemSays: s.drug === order.drug ? 'ok' : 'alert', truth: s.drug === order.drug ? 'ok' : 'wrong', note: 'The drug barcode is matched to the active order.' };
  const dose: RightCheck = { right: 'dose', systemSays: s.dose === order.dose ? 'ok' : 'alert', truth: s.dose === order.dose ? 'ok' : 'wrong', note: 'Unit-dose barcodes carry strength; a mismatch triggers an alert.' };
  const route: RightCheck = { right: 'route', systemSays: s.route === order.route ? 'ok' : 'alert', truth: s.route === order.route ? 'ok' : 'wrong', note: 'Route is checked only if the product barcode encodes it; verify at the bedside.' };
  const late = Math.abs(s.time - order.due) > windowMin;
  const time: RightCheck = { right: 'time', systemSays: late ? 'alert' : 'ok', truth: late ? 'wrong' : 'ok', note: `Doses outside ±${windowMin} min of the due time are flagged.` };
  const checks = [patient, drug, dose, route, time];
  if (s.override) for (const c of checks) if (c.systemSays === 'alert') c.note += ' The alert was overridden, so the dose was given anyway.';
  return checks;
}

/** Outcome: was an error given, and did the system catch it? */
export function bcmaOutcome(checks: RightCheck[], override: boolean) {
  const wrong = checks.filter((c) => c.truth === 'wrong');
  const alerted = checks.filter((c) => c.systemSays === 'alert');
  const caught = wrong.filter((c) => c.systemSays === 'alert');
  const silent = wrong.filter((c) => c.systemSays !== 'alert');
  const given = alerted.length === 0 || override;
  return { wrong: wrong.length, caught: caught.length, silent: silent.length, given, errorReachedPatient: given && wrong.length > 0 };
}

/* ───────────────────────── 5. alert-fatigue */

export interface Alert { id: number; critical: boolean; text: string; repeat: boolean }
const CRIT = [
  'Potassium chloride 40 mEq IV ordered: serum K 6.1 mmol/L',
  'Ceftriaxone ordered: documented anaphylaxis to ceftriaxone',
  'Methotrexate 7.5 mg ordered DAILY (usual weekly)',
  'Enoxaparin 1 mg/kg: CrCl 18 mL/min, dose not adjusted',
  'Oxycodone ordered: active lorazepam and no naloxone on profile',
  'Insulin infusion 10 units/kg/h (ordered per kg in error)',
];
const LOW = [
  'Acetaminophen + oxycodone/acetaminophen: duplicate therapy (total 2.6 g/day)',
  'Atorvastatin and amlodipine: minor interaction',
  'Formulary note: pantoprazole preferred over omeprazole',
  'Ondansetron: QT caution (no QT data on file)',
  'Senna: patient age >65',
  'Lisinopril + potassium-sparing diet: monitor potassium',
  'Duplicate order: normal saline flush (second line)',
  'Docusate: not on formulary at this site',
  'Aspirin + clopidogrel: bleeding risk (intended for new stent)',
  'Albuterol: heart rate monitoring suggested',
];

/** A deterministic stream: `nCrit` critical alerts hidden among low-value ones; ~1/4 are repeats. */
export function alertStream(seed: number, n: number, nCrit: number): Alert[] {
  const r = rng(seed);
  const critAt = new Set<number>();
  while (critAt.size < Math.min(nCrit, n)) critAt.add(2 + Math.floor(r() * (n - 2)));
  const out: Alert[] = [];
  let ci = 0;
  const seen = new Set<string>();
  for (let i = 0; i < n; i++) {
    const critical = critAt.has(i);
    const text = critical ? CRIT[ci++ % CRIT.length] : LOW[Math.floor(r() * LOW.length)];
    out.push({ id: i, critical, text, repeat: seen.has(text) });
    seen.add(text);
  }
  return out;
}

/** Tiering: only high-severity alerts interrupt; low-value ones move to a passive list. */
export function tierStream(stream: Alert[], tiered: boolean) {
  return tiered ? { interruptive: stream.filter((a) => a.critical), passive: stream.filter((a) => !a.critical) } : { interruptive: stream, passive: [] as Alert[] };
}

export function alertMetrics(stream: Alert[], decisions: Record<number, 'accept' | 'override'>) {
  const shown = stream.filter((a) => decisions[a.id]);
  const crit = stream.filter((a) => a.critical);
  const overrides = shown.filter((a) => decisions[a.id] === 'override').length;
  const missedCritical = crit.filter((a) => decisions[a.id] === 'override').length;
  const acceptedLow = shown.filter((a) => !a.critical && decisions[a.id] === 'accept').length;
  return {
    answered: shown.length,
    overrideRate: shown.length ? overrides / shown.length : 0,
    missedCritical,
    criticalTotal: crit.length,
    signal: stream.length ? crit.length / stream.length : 0,
    acceptedLow,
  };
}

/** Ancker 2017: acceptance dropped about 30% with each additional reminder. */
export const acceptAfterRepeats = (p0: number, repeats: number) => p0 * Math.pow(0.7, repeats);

/* ───────────────────────── 6. ipass-builder */

export type IpassSlot = 'I' | 'P' | 'A' | 'S1' | 'S2';
export const IPASS_SLOTS: { id: IpassSlot; letter: string; name: string }[] = [
  { id: 'I', letter: 'I', name: 'Illness severity' },
  { id: 'P', letter: 'P', name: 'Patient summary' },
  { id: 'A', letter: 'A', name: 'Action list' },
  { id: 'S1', letter: 'S', name: 'Situation awareness and contingency planning' },
  { id: 'S2', letter: 'S', name: 'Synthesis by receiver' },
];

export interface IpassStatement { id: string; text: string; slot: IpassSlot | 'none'; why: string }
export interface IpassCase { id: string; label: string; patient: string; statements: IpassStatement[] }

export const IPASS_CASES: IpassCase[] = [
  {
    id: 'asthma', label: 'Asthma on continuous albuterol', patient: 'Leilani Kahale, 5 y',
    statements: [
      { id: 'a1', text: 'She is a watcher.', slot: 'I', why: 'Illness severity first, using stable / watcher / unstable, so the receiver can prioritize.' },
      { id: 'a2', text: '5-year-old with asthma, day 2, on continuous albuterol 10 mg/h, improving slowly.', slot: 'P', why: 'A one-line summary: who, why admitted, course, current status.' },
      { id: 'a3', text: 'Wean albuterol to every 2 h if work of breathing improves; check a 22:00 blood gas.', slot: 'A', why: 'An action list: concrete to-dos with timing and owner.' },
      { id: 'a4', text: 'If SpO2 falls below 90% on 2 L or she tires, give IV magnesium and call the PICU fellow.', slot: 'S1', why: 'Contingency planning: "if X, then Y" so the night team knows what to do.' },
      { id: 'a5', text: 'Receiver: "So: watcher, wean to every 2 h, gas at 22:00, and magnesium plus PICU call if she drops below 90% or tires. What if mom asks about discharge?"', slot: 'S2', why: 'Synthesis by receiver: the receiver restates the key points and asks questions, closing the loop.' },
      { id: 'a6', text: 'She was born at 38 weeks by uncomplicated vaginal delivery.', slot: 'none', why: 'Background that does not change tonight’s care adds length, not safety.' },
      { id: 'a7', text: 'Keep an eye on her.', slot: 'none', why: 'Vague: no threshold, no action. Replace with an "if X, then Y" plan.' },
    ],
  },
  {
    id: 'gi', label: 'Upper GI bleed', patient: 'Dmitri Volkov, 63 y',
    statements: [
      { id: 'g1', text: 'He is unstable.', slot: 'I', why: 'Illness severity first.' },
      { id: 'g2', text: '63-year-old with alcohol-associated cirrhosis admitted with hematemesis, s/p 2 units RBCs, on octreotide and ceftriaxone, endoscopy at 08:00.', slot: 'P', why: 'Summary with the events, treatments and plan.' },
      { id: 'g3', text: 'Check hemoglobin at 20:00 and 02:00; keep NPO after midnight; confirm consent for endoscopy.', slot: 'A', why: 'Timed tasks.' },
      { id: 'g4', text: 'If hemoglobin falls below 7 g/dL or he has more hematemesis, transfuse, page GI on call and move to ICU.', slot: 'S1', why: 'Contingency plan with thresholds and actions.' },
      { id: 'g5', text: 'Receiver: "Unstable; Hgb at 20:00 and 02:00, NPO after midnight; transfuse and page GI plus ICU if Hgb under 7 or more bleeding. Who has his consent?"', slot: 'S2', why: 'Receiver restates and asks.' },
      { id: 'g6', text: 'His last colonoscopy was 6 years ago.', slot: 'none', why: 'Not relevant overnight.' },
      { id: 'g7', text: 'Receiver: "Got it."', slot: 'none', why: '"Got it" is not synthesis; it hides misunderstandings.' },
    ],
  },
  {
    id: 'postop', label: 'Post-op day 0, epidural', patient: 'Amaru Quispe, 46 y',
    statements: [
      { id: 'p1', text: 'He is stable.', slot: 'I', why: 'Illness severity first.' },
      { id: 'p2', text: '46-year-old after open colectomy today, epidural running, pain 3/10, urine output 40 mL/h.', slot: 'P', why: 'Brief summary with the current status.' },
      { id: 'p3', text: 'Check a potassium at 04:00 and replace per protocol; restart home losartan tomorrow if blood pressure is above 110 systolic.', slot: 'A', why: 'Timed tasks and a conditional order.' },
      { id: 'p4', text: 'If systolic BP falls below 90, give a 500 mL bolus, pause the epidural infusion and call the anesthesia pain service.', slot: 'S1', why: 'Contingency plan for the most likely overnight problem.' },
      { id: 'p5', text: 'Receiver: "Stable; K at 04:00; bolus, pause epidural and call pain service if SBP under 90. Is the epidural catheter site checked?"', slot: 'S2', why: 'Receiver restates and asks.' },
      { id: 'p6', text: 'He works as an electrician and has two daughters.', slot: 'none', why: 'Social detail that does not change tonight’s plan.' },
      { id: 'p7', text: 'Call me if anything changes.', slot: 'none', why: 'Not a contingency plan: no threshold and no first action.' },
    ],
  },
];

/** Check a built handoff: which slots are filled correctly, and the two most-missed elements. */
export function ipassCheck(c: IpassCase, placed: Record<string, IpassSlot | undefined>) {
  const slots: Record<IpassSlot, string[]> = { I: [], P: [], A: [], S1: [], S2: [] };
  let misplaced = 0, filler = 0;
  for (const st of c.statements) {
    const p = placed[st.id];
    if (!p) continue;
    slots[p].push(st.id);
    if (st.slot === 'none') filler++;
    else if (st.slot !== p) misplaced++;
  }
  const okSlot = (s: IpassSlot) => c.statements.some((st) => st.slot === s && placed[st.id] === s);
  const correct = IPASS_SLOTS.filter((s) => okSlot(s.id)).length;
  return { correct, misplaced, filler, missingContingency: !okSlot('S1'), missingSynthesis: !okSlot('S2'), complete: correct === 5 && misplaced === 0 && filler === 0 };
}

export const SBAR_MAP: { sbar: string; ipass: string; gap?: string }[] = [
  { sbar: 'Situation', ipass: 'Illness severity + Patient summary' },
  { sbar: 'Background', ipass: 'Patient summary' },
  { sbar: 'Assessment', ipass: 'Illness severity / Patient summary' },
  { sbar: 'Recommendation', ipass: 'Action list' },
  { sbar: '(none)', ipass: 'Situation awareness and contingency planning', gap: 'SBAR has no slot for "if X, then Y" plans.' },
  { sbar: '(none)', ipass: 'Synthesis by receiver', gap: 'SBAR is one-way; I-PASS ends with the receiver restating.' },
];

/* ───────────────────────── 7. closed-loop */

export interface ClChoice { text: string; next: string; good: boolean; feedback: string; tool?: string }
export interface ClNode { id: string; speaker: string; line: string; choices: ClChoice[]; end?: { tone: 'ok' | 'warn' | 'stop'; title: string; body: string } }

export const CL_NODES: Record<string, ClNode> = {
  start: {
    id: 'start', speaker: 'Team leader (code, 4-year-old, 16 kg, pulseless VT)', line: '"Defibrillate, 32 joules."',
    choices: [
      { text: 'Charge to 32 J silently and shock', next: 'silent', good: false, feedback: 'No check-back: the leader never hears what dose you set, so a misheard dose goes unnoticed.' },
      { text: '"Charging to 32 joules." Wait for "Correct."', next: 'epi', good: true, feedback: 'Check-back: you repeated the order with the number; the leader confirms. The loop is closed.', tool: 'Check-back' },
      { text: '"OK!"', next: 'silent', good: false, feedback: '"OK" acknowledges but does not repeat the content; the sender cannot catch an error.' },
    ],
  },
  silent: {
    id: 'silent', speaker: 'Team leader', line: '"Did you set 32?" (Seconds lost; the leader must ask.)',
    choices: [
      { text: '"Yes, 32 joules, charged."', next: 'epi', good: true, feedback: 'Recovered, but the leader had to pull the information. Call it out next time.', tool: 'Call-out' },
    ],
  },
  epi: {
    id: 'epi', speaker: 'Team leader', line: '"Epinephrine 1.6 milligrams IV now."',
    choices: [
      { text: '"Epinephrine 1.6 milligrams IV." Then give it.', next: 'epiWrong', good: false, feedback: 'You closed the loop, but on a wrong dose: the weight-based code card for 16 kg lists 0.16 mg, so 1.6 mg is 10-fold. Check-back only helps if someone challenges.' },
      { text: '"I\'m concerned: the code card says 0.16 mg for 16 kg; 1.6 is ten times that. Do you mean 0.16 mg?"', next: 'epiFixed', good: true, feedback: 'You stated the concern with the reason and a specific alternative. This is CUS language in a time-critical setting.', tool: 'CUS' },
      { text: 'Draw up 0.16 mg quietly and give it', next: 'epiQuiet', good: false, feedback: 'The child gets the right dose, but the leader’s record and mental model are wrong. Speak up so the whole team shares one plan.' },
    ],
  },
  epiWrong: { id: 'epiWrong', speaker: 'Debrief', line: '', choices: [], end: { tone: 'stop', title: 'Ten-fold overdose given', body: 'Repeating an order back is not the same as checking it. Every member should challenge a dose that does not fit.' } },
  epiQuiet: { id: 'epiQuiet', speaker: 'Debrief', line: '', choices: [], end: { tone: 'warn', title: 'Right dose, broken loop', body: 'Silent correction leaves the leader and recorder with the wrong dose. Use call-out and CUS so the team shares the change.' } },
  epiFixed: {
    id: 'epiFixed', speaker: 'Team leader', line: '"No, 1.6 is right, just give it." (The leader is task-saturated.)',
    choices: [
      { text: 'Give 1.6 mg; the leader owns the decision', next: 'epiWrong', good: false, feedback: 'A dismissed concern is not a resolved one. The two-challenge rule asks you to say it again.' },
      { text: '"I\'m uncomfortable. This is a safety issue: the card says 0.16 mg. Please check."', next: 'escalate', good: true, feedback: 'Second challenge with CUS words. If the concern is still dismissed, move up the chain of command.', tool: 'Two-challenge' },
    ],
  },
  escalate: {
    id: 'escalate', speaker: 'Team leader', line: '"…You\'re right, 0.16 milligrams. Thank you."',
    choices: [
      { text: '"Epinephrine 0.16 milligrams IV given at 02:14."', next: 'win', good: true, feedback: 'Call-out of the action and time closes the loop for the recorder and team.', tool: 'Call-out' },
    ],
  },
  win: { id: 'win', speaker: 'Debrief', line: '', choices: [], end: { tone: 'ok', title: 'Loop closed, error stopped', body: 'Check-back for every order, call-out for every action, CUS and the two-challenge rule when something does not fit. If the leader had refused twice, the next step is the chain of command (e.g., the attending or charge physician).' } },
};

Object.assign(CL_NODES, {
  orStart: {
    id: 'orStart', speaker: 'Surgeon (OR, closing after a bowel resection)', line: '"Count is fine, let\'s close."',
    choices: [
      { text: '"Sponge count is one short. I need the count reconciled before closing."', next: 'orPush', good: true, feedback: 'Call-out: you state the critical fact to the whole team, with the action needed.', tool: 'Call-out' },
      { text: 'Recount quietly while closing proceeds', next: 'orLost', good: false, feedback: 'A silent recount while the wound closes risks a retained sponge.' },
      { text: 'Note the discrepancy on the record for later', next: 'orLost', good: false, feedback: 'Documentation does not stop the closure.' },
    ],
  },
  orPush: {
    id: 'orPush', speaker: 'Surgeon', line: '"It\'s probably miscounted. We\'re behind; keep going."',
    choices: [
      { text: '"I\'m concerned and uncomfortable: this is a safety issue. Please pause until we find it or get an x-ray."', next: 'orPush2', good: true, feedback: 'CUS words signal a real safety stop; you have voiced it a second time.', tool: 'CUS' },
      { text: 'Drop it; the surgeon is responsible', next: 'orLost', good: false, feedback: 'One dismissal is not resolution. The two-challenge rule asks for a second, clearer statement.' },
    ],
  },
  orPush2: {
    id: 'orPush2', speaker: 'Surgeon', line: '"Close. Now."',
    choices: [
      { text: 'Stop the line and call the charge nurse and anesthesiologist in charge', next: 'orWin', good: true, feedback: 'After two challenges, escalate up the chain of command; any team member may stop the line for an essential safety breach.', tool: 'Two-challenge' },
      { text: 'Comply and file an incident report', next: 'orLost', good: false, feedback: 'Reporting after the fact does not protect this patient.' },
    ],
  },
  orLost: { id: 'orLost', speaker: 'Debrief', line: '', choices: [], end: { tone: 'stop', title: 'Retained sponge found on next-day imaging', body: 'A count discrepancy is a stop-the-line event. Call it out, use CUS, challenge twice, then escalate.' } },
  orWin: { id: 'orWin', speaker: 'Debrief', line: '', choices: [], end: { tone: 'ok', title: 'Sponge found under a retractor; count reconciled', body: 'Call-out, CUS, two challenges, then the chain of command. The Sign Out confirms counts before the patient leaves the room.' } },
  phStart: {
    id: 'phStart', speaker: 'Lab (phone, 03:10)', line: '"Critical result for Chen Wei, bed 14: potassium 6.8."',
    choices: [
      { text: '"Chen Wei, bed 14, potassium 6.8. Correct?"', next: 'phOrder', good: true, feedback: 'Read-back (check-back) of a critical result: name, value, and the sender confirms.', tool: 'Check-back' },
      { text: '"Thanks, got it." Hang up.', next: 'phMiss', good: false, feedback: 'No read-back: a misheard 5.8 or the wrong patient would go unnoticed.' },
    ],
  },
  phMiss: { id: 'phMiss', speaker: 'Lab', line: '"Wait: did you get 6.8, not 5.8?"', choices: [{ text: '"6.8 for Chen Wei, bed 14. Confirmed."', next: 'phOrder', good: true, feedback: 'Recovered by the sender. Always read back.', tool: 'Check-back' }] },
  phOrder: {
    id: 'phOrder', speaker: 'Covering physician (phone)', line: '"Give calcium gluconate 1 gram IV, and get an ECG."',
    choices: [
      { text: 'Write it down, read it back: "Calcium gluconate 1 gram IV and an ECG now, for Chen Wei." Wait for "Correct."', next: 'phWin', good: true, feedback: 'Write down, read back, confirm: the closed loop for a verbal order.', tool: 'Check-back' },
      { text: '"OK." Go draw it up.', next: 'phRisk', good: false, feedback: '"OK" is not a read-back; calcium chloride vs gluconate or a dose slip would not be caught.' },
    ],
  },
  phRisk: { id: 'phRisk', speaker: 'Debrief', line: '', choices: [], end: { tone: 'warn', title: 'Order carried out without read-back', body: 'Nothing went wrong this time, but no one confirmed the drug, dose or patient. Read back every verbal order and critical result.' } },
  phWin: { id: 'phWin', speaker: 'Debrief', line: '', choices: [], end: { tone: 'ok', title: 'Result and order both closed-loop', body: 'Read-back of the critical result and of the verbal order. Hospitals must define critical results, who receives them and how fast (NPG.01.02.01).' } },
} satisfies Record<string, ClNode>);

export const CL_SCENARIOS = [
  { id: 'code', label: 'Pediatric code', start: 'start', src: ['sb-teamstepps-pg', 'sb-cus', 'sb-two-challenge'] },
  { id: 'or', label: 'OR count', start: 'orStart', src: ['sb-cus', 'sb-two-challenge', 'sb-who-checklist'] },
  { id: 'phone', label: 'Critical result call', start: 'phStart', src: ['sb-teamstepps-pg', 'sb-tjc-npg'] },
];

/* ───────────────────────── 8. surgical-checklist */

export type Phase = 'signin' | 'timeout' | 'signout';
export interface CheckItem { id: string; phase: Phase; text: string; finding?: string; fix?: string }
export const PHASES: { id: Phase; name: string; when: string }[] = [
  { id: 'signin', name: 'Sign In', when: 'Before induction of anesthesia' },
  { id: 'timeout', name: 'Time Out', when: 'Before skin incision' },
  { id: 'signout', name: 'Sign Out', when: 'Before the patient leaves the operating room' },
];
export const CHECK_ITEMS: CheckItem[] = [
  { id: 'si1', phase: 'signin', text: 'Patient has confirmed identity, site, procedure and consent' },
  { id: 'si2', phase: 'signin', text: 'Site marked (or not applicable)', finding: 'The mark is on the RIGHT forearm; consent says LEFT.', fix: 'Stop. Re-verify with patient, parent, consent and imaging; the accountable surgeon re-marks the correct site.' },
  { id: 'si3', phase: 'signin', text: 'Anesthesia machine and medication check complete' },
  { id: 'si4', phase: 'signin', text: 'Pulse oximeter on the patient and functioning' },
  { id: 'si5', phase: 'signin', text: 'Known allergy?', finding: 'Cefazolin: hives.', fix: 'Choose an alternative prophylactic antibiotic and announce it at Time Out.' },
  { id: 'si6', phase: 'signin', text: 'Difficult airway or aspiration risk? Equipment and assistance available' },
  { id: 'si7', phase: 'signin', text: 'Risk of >500 mL blood loss (7 mL/kg in children)? Two IVs or central access and fluids planned', finding: '28 kg child: threshold 7 × 28 ≈ 196 mL, not 500 mL.', fix: 'Plan IV access and fluids for the pediatric threshold.' },
  { id: 'to1', phase: 'timeout', text: 'All team members introduced by name and role' },
  { id: 'to2', phase: 'timeout', text: 'Surgeon, anesthesia professional and nurse verbally confirm patient, site and procedure' },
  { id: 'to3', phase: 'timeout', text: 'Antibiotic prophylaxis given within the last 60 minutes?' },
  { id: 'to4', phase: 'timeout', text: 'Anticipated critical events: surgeon, anesthesia and nursing concerns reviewed' },
  { id: 'to5', phase: 'timeout', text: 'Essential imaging displayed?' },
  { id: 'so1', phase: 'signout', text: 'Nurse confirms the name of the procedure recorded' },
  { id: 'so2', phase: 'signout', text: 'Instrument, sponge and needle counts correct', finding: 'Sponge count is one short.', fix: 'Do not close or leave: search the field and room, and image if not found.' },
  { id: 'so3', phase: 'signout', text: 'Specimen labeled (including patient name)' },
  { id: 'so4', phase: 'signout', text: 'Any equipment problems to be addressed' },
  { id: 'so5', phase: 'signout', text: 'Key concerns for recovery and management reviewed' },
];

export const pedsBloodLossThreshold = (kg: number) => 7 * kg;

/** Phase gating: a phase is open only when every earlier phase is fully checked. */
export function phaseState(done: Set<string>) {
  const complete = (p: Phase) => CHECK_ITEMS.filter((c) => c.phase === p).every((c) => done.has(c.id));
  const open: Record<Phase, boolean> = { signin: true, timeout: complete('signin'), signout: complete('signin') && complete('timeout') };
  return { open, complete: { signin: complete('signin'), timeout: complete('timeout'), signout: complete('signout') } };
}

/** Haynes 2009 (8 hospitals) and Urbach 2014 (Ontario), before vs after. Percent of patients. */
export const CHECKLIST_DATA = {
  haynes: { deaths: [1.5, 0.8], complications: [11.0, 7.0], n: [3733, 3955] },
  urbach: { deaths: [0.71, 0.65], complications: [3.86, 3.82] },
};

/* ───────────────────────── 9. clabsi-bundle */

export const BUNDLE = [
  { id: 'hh', label: 'Hand hygiene', detail: 'Clean hands before insertion.' },
  { id: 'barrier', label: 'Full-barrier precautions', detail: 'Cap, mask, sterile gown, sterile gloves, full-body sterile drape.' },
  { id: 'chg', label: 'Chlorhexidine skin prep', detail: 'Chlorhexidine antiseptic, allowed to dry.' },
  { id: 'site', label: 'Avoid the femoral site', detail: 'In adults, avoid the femoral vein when possible.' },
  { id: 'remove', label: 'Remove unnecessary lines', detail: 'Ask every day whether the line is still needed.' },
] as const;
export type BundleId = (typeof BUNDLE)[number]['id'];
export type Audit = Record<BundleId, boolean>;

/** Item-level compliance (average of elements) versus all-or-none (every element, every line). */
export function bundleCompliance(audits: Audit[]) {
  if (!audits.length) return { item: 0, allOrNone: 0, perElement: {} as Record<BundleId, number> };
  const ids = BUNDLE.map((b) => b.id);
  const perElement = Object.fromEntries(ids.map((id) => [id, audits.filter((a) => a[id]).length / audits.length])) as Record<BundleId, number>;
  const item = ids.reduce((s, id) => s + perElement[id], 0) / ids.length;
  const allOrNone = audits.filter((a) => ids.every((id) => a[id])).length / audits.length;
  return { item, allOrNone, perElement };
}

/** Synthetic audit of `n` insertions where each element is done with probability p[id]. */
export function simulateAudits(seed: number, n: number, p: Record<BundleId, number>): Audit[] {
  const r = rng(seed);
  return Array.from({ length: n }, () => Object.fromEntries(BUNDLE.map((b) => [b.id, r() < p[b.id]])) as Audit);
}

/** Pronovost 2006, catheter-related bloodstream infections per 1000 catheter-days (only reported values). */
export const PRONOVOST = {
  median: { baseline: 2.7, threeMonths: 0 },
  mean: { baseline: 7.7, months16to18: 1.4 },
  irr: { months0to3: 0.62, months16to18: 0.34 },
  icus: 103, catheterDays: 375757,
};

/* ───────────────────────── 10. bias-spotter */

export type Bias = 'anchoring' | 'premature' | 'availability' | 'confirmation' | 'momentum' | 'satisficing' | 'framing' | 'overconfidence';
export const BIAS_INFO: Record<Bias, { name: string; def: string }> = {
  anchoring: { name: 'Anchoring', def: 'Locking onto early information and failing to adjust when new data arrive.' },
  premature: { name: 'Premature closure', def: 'Stopping the search once a diagnosis seems to fit.' },
  availability: { name: 'Availability', def: 'Judging likelihood by how easily examples come to mind (recent, vivid cases).' },
  confirmation: { name: 'Confirmation', def: 'Seeking or weighting only data that support the working diagnosis.' },
  momentum: { name: 'Diagnostic momentum', def: 'A label gains certainty as it passes from person to person.' },
  satisficing: { name: 'Search satisficing', def: 'Calling off the search after finding one abnormality.' },
  framing: { name: 'Framing', def: 'Being swayed by how a case is presented (e.g., "frequent flyer").' },
  overconfidence: { name: 'Overconfidence', def: 'Believing you know more than you do; acting on incomplete information.' },
};

export interface Vignette { id: string; text: string; bias: Bias; options: Bias[]; moves: { text: string; good: boolean; why: string }[]; src: string[] }
export const VIGNETTES: Vignette[] = [
  { id: 'v1', text: 'Triage writes "anxiety attack, again" for a 16-year-old with chest tightness. Three clinicians accept the label; nobody asks about her estrogen-containing contraceptive or recent long drive. She has a pulmonary embolism.', bias: 'momentum', options: ['momentum', 'availability', 'satisficing', 'overconfidence'],
    moves: [
      { text: 'Re-take the history yourself and ask what else could cause tachycardia and chest tightness', good: true, why: 'Independent re-evaluation breaks the chain of an inherited label.' },
      { text: 'Reassure and refer to counseling', good: false, why: 'Accepts the label; the danger is the unexplained tachycardia.' },
      { text: 'Order every lab available', good: false, why: 'Testing without a differential is not debiasing.' },
    ], src: ['sb-croskerry2003'] },
  { id: 'v2', text: 'An orthopedic resident finds a displaced radius fracture on a fall patient’s film, splints it and discharges. The scaphoid fracture on the same film is missed.', bias: 'satisficing', options: ['satisficing', 'anchoring', 'framing', 'confirmation'],
    moves: [
      { text: 'After the first finding, deliberately search the rest of the image ("what else is here?")', good: true, why: 'A systematic read after the first abnormality counters satisficing.' },
      { text: 'Order a repeat film tomorrow', good: false, why: 'Delays the fix and does not change how the film is read.' },
      { text: 'Ask the patient if anything else hurts, and stop if not', good: false, why: 'Helpful, but patients often localize poorly; the read must be systematic.' },
    ], src: ['sb-croskerry2003'] },
  { id: 'v3', text: 'After two recent cases of Lyme carditis, a physician orders Lyme serology for most patients with palpitations that week.', bias: 'availability', options: ['availability', 'momentum', 'premature', 'overconfidence'],
    moves: [
      { text: 'Ask what the base rate of this condition is in this setting before testing', good: true, why: 'Anchoring on prevalence counters the pull of memorable recent cases.' },
      { text: 'Keep testing everyone to be safe', good: false, why: 'Low pretest probability yields false positives and harm.' },
      { text: 'Avoid ordering Lyme tests ever again', good: false, why: 'Overcorrection is another bias.' },
    ], src: ['sb-croskerry2003', 'sb-saposnik2016'] },
  { id: 'v4', text: 'A 72-year-old is diagnosed with urinary tract infection. A new heart murmur and splinter hemorrhages are documented the next day, but the team keeps treating the UTI.', bias: 'premature', options: ['premature', 'availability', 'framing', 'satisficing'],
    moves: [
      { text: 'Diagnostic time-out: "What findings can’t the UTI explain?" and consider endocarditis (blood cultures, echo)', good: true, why: 'Asking what does not fit reopens the search.' },
      { text: 'Switch to a broader antibiotic', good: false, why: 'Treats the label harder instead of reconsidering it.' },
      { text: 'Wait for the urine culture', good: false, why: 'The new findings call for action now.' },
    ], src: ['sb-graber2005', 'sb-croskerry2003'] },
  { id: 'v5', text: 'A patient described at handoff as "a drug seeker who’s here every week" has abdominal pain. The physician spends little time and discharges. A ruptured ectopic pregnancy is found the next day.', bias: 'framing', options: ['framing', 'availability', 'satisficing', 'momentum'],
    moves: [
      { text: 'Strip the label and evaluate the complaint as if this were a first visit; list must-not-miss causes', good: true, why: 'Re-framing neutrally and listing must-not-miss conditions counters loaded descriptions.' },
      { text: 'Give a non-opioid and discharge', good: false, why: 'Treats the label, not the patient.' },
      { text: 'Ask security to escort the patient', good: false, why: 'Escalates bias; nothing clinical was done.' },
    ], src: ['sb-croskerry2003'] },
  { id: 'v6', text: 'A physician suspects gout, notes the uric acid is high, and dismisses the fever and a warm, swollen joint after recent knee injection as "part of the flare".', bias: 'confirmation', options: ['confirmation', 'availability', 'momentum', 'satisficing'],
    moves: [
      { text: 'Seek disconfirming evidence: aspirate the joint for cell count, crystals and culture', good: true, why: 'Looking for data that could prove you wrong counters confirmation bias; septic arthritis must not be missed.' },
      { text: 'Start colchicine and recheck in a week', good: false, why: 'Acts on the favored diagnosis without testing the dangerous alternative.' },
      { text: 'Repeat the uric acid', good: false, why: 'More supporting data does not test the hypothesis.' },
    ], src: ['sb-croskerry2003', 'sb-ely2011'] },
  { id: 'v7', text: 'An emergency physician sees a 54-year-old with epigastric pain who "looks like" reflux, starts antacids and skips the ECG. The first thought never moves despite diaphoresis and tachycardia.', bias: 'anchoring', options: ['anchoring', 'framing', 'availability', 'satisficing'],
    moves: [
      { text: 'Pause when vital signs don’t fit and run a must-not-miss list (ECG, troponin for ACS)', good: true, why: 'Red flags should switch you from System 1 to System 2.' },
      { text: 'Increase the antacid dose', good: false, why: 'Doubles down on the anchor.' },
      { text: 'Discharge with a primary care follow-up', good: false, why: 'Defers the decision with a dangerous alternative unexplored.' },
    ], src: ['sb-croskerry2009', 'sb-croskerry2003'] },
  { id: 'v8', text: 'A surgeon is sure the appendix is normal on exam and declines imaging: "I’ve done this 20 years." The child returns perforated.', bias: 'overconfidence', options: ['overconfidence', 'premature', 'availability', 'framing'],
    moves: [
      { text: 'Calibrate: name what would change your mind and agree on a return precaution or a repeat exam in 6-8 hours', good: true, why: 'Explicitly stating uncertainty and safety-netting counters overconfidence.' },
      { text: 'Trust experience; send home', good: false, why: 'Experience is not calibration.' },
      { text: 'Order CT for every child with abdominal pain', good: false, why: 'Indiscriminate testing adds radiation without better reasoning.' },
    ], src: ['sb-saposnik2016', 'sb-ely2011'] },
];

/* ───────────────────────── 11. result-loop */

export const LOOP_STEPS = [
  { id: 'notified', label: 'Clinician notified', fail: 'Result routed to the wrong or departed clinician, or buried in an inbox.' },
  { id: 'ack', label: 'Acknowledged', fail: 'Clinician never opens or signs off the result.' },
  { id: 'informed', label: 'Patient informed', fail: 'Patient not told ("no news is good news").' },
  { id: 'followup', label: 'Follow-up done', fail: 'Repeat test, referral or treatment never completed.' },
] as const;
export type LoopStep = (typeof LOOP_STEPS)[number]['id'];
export type LoopProbs = Record<LoopStep, number>;

export interface ResultRow { id: number; test: string; abnormal: boolean; steps: Record<LoopStep, boolean>; brokeAt: LoopStep | null }
const TESTS_LIST = ['CBC', 'TSH', 'HbA1c', 'Chest CT', 'PSA', 'FIT', 'Pap/HPV', 'Mammogram', 'Lipids', 'Creatinine', 'Ferritin', 'Liver panel'];

/** Simulate n results: each abnormal result must pass every step in order; a dropped step leaves an open loop.
    Normal results need notification, acknowledgment and patient informed, not follow-up. */
export function simulateResults(seed: number, n: number, abnormalRate: number, p: LoopProbs): ResultRow[] {
  const r = rng(seed);
  const rows: ResultRow[] = [];
  for (let i = 0; i < n; i++) {
    const abnormal = r() < abnormalRate;
    const test = TESTS_LIST[Math.floor(r() * TESTS_LIST.length)];
    const steps = { notified: false, ack: false, informed: false, followup: false } as Record<LoopStep, boolean>;
    let brokeAt: LoopStep | null = null;
    for (const s of LOOP_STEPS) {
      const roll = r();
      if (s.id === 'followup' && !abnormal) { steps.followup = true; continue; }
      if (brokeAt) continue;
      if (roll < p[s.id]) steps[s.id] = true; else brokeAt = s.id;
    }
    rows.push({ id: i, test, abnormal, steps, brokeAt });
  }
  return rows;
}

export function loopSummary(rows: ResultRow[]) {
  const open = rows.filter((x) => x.brokeAt !== null);
  const openAbn = open.filter((x) => x.abnormal);
  const by: Record<LoopStep, number> = { notified: 0, ack: 0, informed: 0, followup: 0 };
  for (const x of open) by[x.brokeAt!]++;
  return { total: rows.length, abnormal: rows.filter((x) => x.abnormal).length, open: open.length, openAbnormal: openAbn.length, by };
}

/** Probability an abnormal result closes every step: the product of step reliabilities. */
export const closeProb = (p: LoopProbs) => p.notified * p.ack * p.informed * p.followup;

export const LOOP_FIXES: { id: string; label: string; step: LoopStep; to: number; why: string; src: string[] }[] = [
  { id: 'owner', label: 'Named owner for every result (covering clinician or designee)', step: 'notified', to: 0.99, why: 'Results ordered by departed or covering clinicians still reach someone accountable.', src: ['sb-callen2012'] },
  { id: 'tracking', label: 'Tracking list that flags unacknowledged abnormal results', step: 'ack', to: 0.97, why: 'Escalates results nobody has opened within a set time.', src: ['sb-callen2012', 'sb-tjc-npg'] },
  { id: 'notify', label: 'Tell every patient how and when results come; portal plus a call for serious ones', step: 'informed', to: 0.96, why: 'Casalino 2009 found 7.1% of abnormal results not communicated; patients told "no news is not good news" can chase results.', src: ['sb-casalino2009', 'sb-ahrq-dxpt', 'sb-onc-harm'] },
  { id: 'etrigger', label: 'E-trigger for abnormal results without follow-up (e.g., positive FIT, no colonoscopy)', step: 'followup', to: 0.95, why: 'Electronic triggers find records where the next step never happened (PPV 58%-70% in Murphy 2014).', src: ['sb-murphy2014'] },
];

/* ───────────────────────── self-tests */

const pb = simulateResults(1, 20, 0.5, { notified: 1, ack: 1, informed: 1, followup: 1 });
const pz = simulateResults(1, 20, 0.5, { notified: 1, ack: 0, informed: 1, followup: 1 });
const auditsDemo: Audit[] = [
  { hh: true, barrier: true, chg: true, site: true, remove: true },
  { hh: true, barrier: false, chg: true, site: true, remove: true },
  { hh: true, barrier: true, chg: true, site: true, remove: false },
  { hh: true, barrier: true, chg: true, site: true, remove: true },
];
const bc = bundleCompliance(auditsDemo);
const bcmaCopied = bcmaOutcome(
  bcmaCheck({ patient: 'A', mrn: '111', drug: 'heparin', dose: 5000, unit: 'units', route: 'SUBQ', due: 540 },
    { bedsidePatientMrn: '222', wristbandScanned: 'copied', copiedLabelMrn: '111', drug: 'heparin', dose: 5000, route: 'SUBQ', time: 545, override: false }),
  false,
);

export const TESTS: SelfTest[] = [
  ['Pounds typed as kilograms inflate the dose 2.2-fold', lbAsKgDose(15, 26).factor, 2.20462, 0.001],
  ['Acetaminophen 15 mg/kg for 26 lb (11.8 kg) ≈ 177 mg', lbAsKgDose(15, 26).intended, 176.9, 0.2],
  ['Haynes 2009 relative reduction in deaths (1.5% → 0.8%) ≈ 47%', relReduction(1.5, 0.8), 0.4667, 0.001],
  ['Poon 2010 relative reduction in nontiming errors (11.5% → 6.8%) ≈ 41%', relReduction(11.5, 6.8), 0.4087, 0.001],
  ['Pediatric blood-loss threshold for 28 kg = 7 mL/kg × 28 = 196 mL', pedsBloodLossThreshold(28), 196, 0],
  ['Bundle all-or-none for 2 of 4 complete lines = 0.5', bc.allOrNone, 0.5, 1e-9],
  ['Bundle item-level compliance for the same 4 lines = 0.9', bc.item, 0.9, 1e-9],
  ['Result loop with perfect steps leaves 0 open loops', loopSummary(pb).open, 0, 0],
  ['Result loop with acknowledgment always dropped leaves all 20 open', loopSummary(pz).open, 20, 0],
  ['Ancker: acceptance after 2 repeats from 50% = 24.5%', acceptAfterRepeats(0.5, 2), 0.245, 1e-9],
  ['BCMA with a copied wristband: wrong patient reaches the bedside silently (1 silent error)', bcmaCopied.silent, 1, 0],
  ['Four steps at 90% each close only 65.6% of abnormal results', closeProb({ notified: 0.9, ack: 0.9, informed: 0.9, followup: 0.9 }), 0.6561, 1e-9],
];
