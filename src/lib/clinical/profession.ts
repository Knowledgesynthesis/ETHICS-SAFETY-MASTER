// Rule engines for the profession domain (professionalism, conflicts of interest, research ethics, public health ethics).
// Pure functions and data only; the React tools in components/tools/profession call these.
import type { SelfTest } from './selftest';

/* ════════════════ Open Payments (Sunshine Act) ════════════════
   CMS small-payment and aggregate thresholds by program year (CMS Open Payments "Data Collection" page, read 2026-12-16).
   A transfer below the small-payment amount is excluded unless the reporting entity's small transfers to that recipient
   exceed the aggregate amount for the calendar year (42 CFR 403.904(h)); then every small transfer is reported too. */
export const OP_THRESHOLDS: Record<number, { small: number; aggregate: number }> = {
  2023: { small: 12.69, aggregate: 126.89 },
  2024: { small: 13.07, aggregate: 130.66 },
  2025: { small: 13.46, aggregate: 134.54 },
  2026: { small: 13.82, aggregate: 138.13 },
  2027: { small: 14.31, aggregate: 143.01 },
};

export type OpNature = 'food' | 'gift' | 'cash' | 'travel' | 'consulting' | 'speaking' | 'education' | 'sample' | 'patient-ed';
export const OP_NATURE: Record<OpNature, { label: string; excluded?: string }> = {
  food: { label: 'Food and beverage' },
  gift: { label: 'Gift (in kind)' },
  cash: { label: 'Cash or gift card' },
  travel: { label: 'Travel and lodging' },
  consulting: { label: 'Consulting fee' },
  speaking: { label: 'Promotional speaking (non-CME)' },
  education: { label: 'Education (course fee, textbook)' },
  sample: { label: 'Product samples for patients', excluded: 'Product samples intended for patient use are excluded from reporting (42 CFR 403.904(h)).' },
  'patient-ed': { label: 'Patient education materials', excluded: 'Educational materials that directly benefit patients are excluded from reporting (42 CFR 403.904(h)).' },
};

export interface OpItem { id: number; company: string; nature: OpNature; amount: number; note?: string; patientBenefit?: boolean }
export interface OpRow extends OpItem { reportable: boolean; reason: string; ama: 'ok' | 'warn' | 'stop'; amaWhy: string }

/** AMA Opinion 9.6.2 screen for one transfer. Paid services are a financial relationship rather than a gift, so they get 'warn'. */
export function amaScreen(it: OpItem): { tone: 'ok' | 'warn' | 'stop'; why: string } {
  switch (it.nature) {
    case 'cash': return { tone: 'stop', why: 'Op. 9.6.2: decline cash gifts in any amount from an entity with a direct interest in your treatment recommendations.' };
    case 'gift': return it.patientBenefit && it.amount <= 100
      ? { tone: 'ok', why: 'Op. 9.6.2: an in-kind item of minimal value that directly benefits patients may be accepted.' }
      : { tone: 'stop', why: 'Op. 9.6.2: accept only in-kind items that directly benefit patients and are of minimal value; a personal gift fails that test.' };
    case 'food': return it.amount < 30
      ? { tone: 'warn', why: 'Not cash and not lavish, but Op. 9.6.2 rules out any gift with implied reciprocity; it is reportable and many institutions ban rep-funded meals.' }
      : { tone: 'stop', why: 'A lavish meal is a personal gift with implied reciprocity (Op. 9.6.2); decline.' };
    case 'travel': return { tone: 'stop', why: 'Industry-paid travel for an attendee is a personal gift. Op. 9.6.2 allows only meeting funding for trainees chosen by independent institutional criteria, paid without sponsor attribution.' };
    case 'consulting':
    case 'speaking': return { tone: 'warn', why: 'Payment for real services at fair market value is not a gift, but it is a financial relationship: disclose it, keep it out of prescribing, and disclose it to CME learners (ACCME Standard 3).' };
    case 'education': return it.patientBenefit
      ? { tone: 'ok', why: 'An educational item of minimal value that benefits patients is acceptable (Op. 9.6.2).' }
      : { tone: 'stop', why: 'A course fee paid to you personally is a personal gift, not patient-benefiting education (Op. 9.6.2).' };
    case 'sample':
    case 'patient-ed': return { tone: 'ok', why: 'Patient-benefiting items are acceptable; give samples to patients who need the drug, not to seed brand prescribing.' };
  }
}

/** Classify each transfer for one covered recipient in one program year. */
export function openPayments(items: OpItem[], year: number): { rows: OpRow[]; byCompany: Record<string, { total: number; small: number; aggregateMet: boolean }>; reportedTotal: number; total: number } {
  const t = OP_THRESHOLDS[year] ?? OP_THRESHOLDS[2026];
  const byCompany: Record<string, { total: number; small: number; aggregateMet: boolean }> = {};
  for (const it of items) {
    if (OP_NATURE[it.nature].excluded) continue;
    const c = (byCompany[it.company] ??= { total: 0, small: 0, aggregateMet: false });
    c.total += it.amount;
    if (it.amount < t.small) c.small += it.amount;
  }
  for (const c of Object.values(byCompany)) c.aggregateMet = c.small > t.aggregate;
  const rows: OpRow[] = items.map((it) => {
    const ama = amaScreen(it);
    const ex = OP_NATURE[it.nature].excluded;
    const base = { ...it, ama: ama.tone, amaWhy: ama.why };
    if (ex) return { ...base, reportable: false, reason: ex };
    if (it.amount >= t.small) return { ...base, reportable: true, reason: `$${it.amount.toFixed(2)} is at or above the ${year} small-payment amount ($${t.small.toFixed(2)}).` };
    const c = byCompany[it.company];
    return c.aggregateMet
      ? { ...base, reportable: true, reason: `Below $${t.small.toFixed(2)}, but ${it.company}'s small transfers to you total $${c.small.toFixed(2)}, above the $${t.aggregate.toFixed(2)} aggregate, so every one is reported.` }
      : { ...base, reportable: false, reason: `Below $${t.small.toFixed(2)}, and ${it.company}'s small transfers total $${c.small.toFixed(2)} (aggregate $${t.aggregate.toFixed(2)} not exceeded).` };
  });
  const total = rows.reduce((s, r) => s + r.amount, 0);
  const reportedTotal = rows.filter((r) => r.reportable).reduce((s, r) => s + r.amount, 0);
  return { rows, byCompany, reportedTotal, total };
}

/* ════════════════ IRB review router (45 CFR 46, 21 CFR 50/56) ════════════════ */
export type Activity = 'education' | 'survey' | 'benign' | 'secondary' | 'biobank' | 'blood' | 'noninvasive' | 'drug' | 'procedure';
export type Population = 'adults' | 'children' | 'prisoners' | 'pregnant';
export type Risk = 'minimal' | 'minor' | 'greater';
export interface IrbInput {
  activity: Activity;
  identifiable: boolean;
  /** disclosure of responses could cause legal, financial, employment or reputational harm */
  sensitive: boolean;
  risk: Risk;
  directBenefit: boolean;
  population: Population;
  fda: boolean;
  consentImpracticable: boolean;
  /** life-threatening emergency, subject cannot consent */
  emergency: boolean;
  bloodMl: number;
  weightKg: number;
}
export type Level = 'nhsr' | 'exempt' | 'expedited' | 'full';
export const LEVEL_NUM: Record<Level, number> = { nhsr: 0, exempt: 1, expedited: 2, full: 3 };
export interface IrbOut {
  level: Level;
  category: string;
  why: string[];
  limitedReview: boolean;
  continuing: string;
  continuingNeeded: boolean;
  consent: string;
  consentKind: 'none' | 'broad' | 'written' | 'waiver' | 'efic' | 'info-sheet';
  subpartD?: { cat: 404 | 405 | 406 | 407; parents: string; assent: string; extra: string };
  extras: string[];
  src: string[];
}

/** Expedited category 2 blood limit (mL per 8 weeks), OHRP 1998 list. Healthy nonpregnant adults ≥110 lb: 550 mL; others: lesser of 50 mL or 3 mL/kg. */
export function bloodLimit(pop: Population, weightKg: number): number {
  const healthyAdult = pop === 'adults' && weightKg >= 49.9;
  return healthyAdult ? 550 : Math.min(50, 3 * weightKg);
}

/** Subpart D category from risk and direct benefit (45 CFR 46.404-46.407). */
export function subpartD(risk: Risk, directBenefit: boolean): 404 | 405 | 406 | 407 {
  if (risk === 'minimal') return 404;
  if (directBenefit) return 405;
  if (risk === 'minor') return 406;
  return 407;
}

export function irbRoute(x: IrbInput): IrbOut {
  const why: string[] = [];
  const extras: string[] = [];
  const src = ['pr-ecfr-46'];
  const kids = x.population === 'children';
  const prisoners = x.population === 'prisoners';
  let level: Level = 'full';
  let category = '';
  let limitedReview = false;

  // 1. Human subjects research at all?
  if (x.activity === 'secondary' && !x.identifiable && !x.fda) {
    return {
      level: 'nhsr', category: 'Not human subjects research', limitedReview: false,
      why: ['Secondary use of data or specimens that investigators cannot readily link to anyone involves no identifiable private information, so the Common Rule does not apply (46.102(e)). Most institutions still want the IRB office to confirm this.'],
      continuing: 'None.', continuingNeeded: false, consent: 'No consent required by the regulations.', consentKind: 'none', extras: [], src,
    };
  }

  // 2. Exemptions (Common Rule only)
  const exemptTry = (): string | null => {
    if (x.fda) { why.push('FDA-regulated studies cannot use the Common Rule exemptions; 21 CFR 56 governs.'); return null; }
    if (prisoners) { why.push('Exemptions do not apply to research involving prisoners, except studies aimed at a broader population that only incidentally include prisoners (46.104(b)(2)).'); return null; }
    if (x.risk !== 'minimal') return null;
    switch (x.activity) {
      case 'education': return '(d)(1) normal educational practices';
      case 'survey':
        if (kids) { why.push('For children, exemption (d)(2) covers only educational tests and observation of public behavior without investigator participation; surveys and interviews of children are not exempt (46.104(b)(3)).'); return null; }
        if (x.identifiable && x.sensitive) { limitedReview = true; return '(d)(2)(iii) identifiable and sensitive, with limited IRB review of privacy protections'; }
        return x.identifiable ? '(d)(2)(ii) identifiable, but disclosure would not put subjects at risk' : '(d)(2)(i) responses recorded without identifiers';
      case 'benign':
        if (kids) { why.push('Exemption (d)(3), benign behavioral interventions, applies only to adults who agree in advance.'); return null; }
        if (x.identifiable && x.sensitive) { limitedReview = true; return '(d)(3)(i)(C) benign behavioral intervention, identifiable, with limited IRB review'; }
        return '(d)(3) benign behavioral intervention with adult agreement';
      case 'secondary': return '(d)(4)(iii) secondary research use of identifiable health information regulated by HIPAA';
      case 'biobank': limitedReview = true; return '(d)(7)/(d)(8) storage and secondary research under broad consent, with limited IRB review';
      default: return null;
    }
  };
  const ex = exemptTry();
  if (ex) {
    level = 'exempt';
    category = `Exempt ${ex}`;
    why.unshift(`Minimal risk and fits exemption ${ex.split(' ')[0]} (45 CFR 46.104(d)).`);
  } else {
    const limit = bloodLimit(x.population, x.weightKg);
    const onList: Record<Activity, string | null> = {
      education: 'category 7 (behavioral research, if not exempt)',
      survey: 'category 7 (surveys, interviews, focus groups)',
      benign: 'category 7 (behavioral research)',
      secondary: 'category 5 (materials collected for non-research purposes)',
      biobank: 'category 5 (existing materials)',
      blood: x.bloodMl <= limit ? `category 2 (blood draw within ${limit} mL in 8 weeks)` : null,
      noninvasive: 'category 3/4 (noninvasive specimens or routine clinical measurements)',
      drug: x.fda ? null : 'category 1 (approved drug used as labeled, no IND)',
      procedure: null,
    };
    if (x.activity === 'blood' && x.bloodMl > limit) why.push(`${x.bloodMl} mL exceeds the expedited limit of ${limit} mL per 8 weeks for this group (OHRP 1998 category 2), so expedited review is not available.`);
    const exp = onList[x.activity];
    if (x.risk === 'minimal' && exp && !prisoners) {
      level = 'expedited';
      category = `Expedited, ${exp}`;
      why.unshift('No more than minimal risk and the activity is on the expedited list, so the chair or a designated member may review (46.110).');
      src.push('pr-ohrp-expedited');
    } else {
      level = 'full';
      category = 'Full (convened) board';
      why.unshift(x.risk === 'minimal' ? 'Minimal risk, but the procedure is not on the expedited list or a special population rule calls for the convened board.' : 'More than minimal risk requires review at a convened meeting with a majority present, including a nonscientist (46.108(b)).');
    }
  }

  // 3. Population rules
  let sd: IrbOut['subpartD'];
  if (kids && level !== 'exempt') {
    const cat = subpartD(x.risk, x.directBenefit);
    const both = cat === 406 || cat === 407;
    sd = {
      cat,
      parents: both ? 'Both parents must give permission unless one is deceased, unknown, incompetent, not reasonably available, or only one has legal responsibility for the child (46.408(b)).' : 'Permission of one parent is enough if the IRB so finds (46.408(b)).',
      assent: x.directBenefit && x.risk !== 'minimal'
        ? 'Seek assent when the child is capable. The IRB may find assent not necessary when the research offers a direct benefit important to the child that is available only in the research (46.408(a)).'
        : 'Assent required from children capable of it, judged by age, maturity and psychological state (46.408(a)). Assent is affirmative agreement; failure to object is not assent (46.402(b)).',
      extra: cat === 406
        ? 'Minor increase over minimal risk, no direct benefit: procedures must be reasonably commensurate with the child\'s experience and likely to yield knowledge of vital importance about the child\'s disorder or condition (46.406).'
        : cat === 407 ? 'Not approvable by a local IRB: referral to the HHS Secretary, expert panel and public comment (46.407).'
        : cat === 405 ? 'Risk justified by the anticipated benefit, and the risk-benefit balance at least as favorable as available alternatives (46.405).' : 'Minimal risk with adequate provisions for assent and permission (46.404).',
    };
    src.push('pr-ecfr-46d');
  }
  if (prisoners) {
    extras.push('Prisoner rules (Subpart C): the IRB must include a prisoner or prisoner representative, and a majority of members, excluding prisoner members, must have no association with the prison (46.304).');
    extras.push('The research must fit one of four categories in 46.306(a)(2); advantages of participating must not impair the ability to weigh risk, and parole boards must not take participation into account (46.305).');
    src.push('pr-ecfr-46c');
  }
  if (x.population === 'pregnant') {
    extras.push('Pregnancy rules (Subpart B): fetal risk only from interventions offering direct benefit to the woman or fetus; otherwise no more than minimal and the knowledge unobtainable another way (46.204(b)). The pregnant woman consents; the father also consents only when the benefit is solely to the fetus (46.204(d)-(e)).');
    src.push('pr-ecfr-46b');
  }

  // 4. Continuing review
  let continuing: string; let continuingNeeded: boolean;
  if (x.fda) { continuing = 'Required at least once per year: FDA did not adopt the 2018 Common Rule change (21 CFR 56.109(f)).'; continuingNeeded = true; src.push('pr-ecfr-56109'); }
  else if (level === 'exempt') { continuing = limitedReview ? 'None; limited IRB review is a one-time condition of the exemption (46.109(f)(1)(ii)).' : 'None; exempt research has no continuing review.'; continuingNeeded = false; }
  else if (level === 'expedited') { continuing = 'Not required under the 2018 Common Rule unless the IRB documents why it is needed (46.109(f)(1)(i)).'; continuingNeeded = false; }
  else { continuing = 'Required at intervals appropriate to risk, at least annually, until only data analysis or follow-up clinical data remain (46.109(e), (f)(1)(iii)).'; continuingNeeded = true; }

  // 5. Consent
  let consent: string; let consentKind: IrbOut['consentKind'];
  if (x.emergency && x.fda) {
    consentKind = 'efic';
    consent = 'Exception from informed consent (21 CFR 50.24): life-threatening condition with unproven or unsatisfactory treatments, consent not feasible within the therapeutic window, prospect of direct benefit, community consultation, public disclosure before and after, an independent data monitoring committee, family may object, and a separate IND or IDE.';
    src.push('pr-ecfr-5024');
  } else if (level === 'exempt') {
    if (x.activity === 'biobank') { consentKind = 'broad'; consent = 'Broad consent for storage and future secondary research (46.116(d)). If a person refuses broad consent, the IRB cannot later waive consent to use that person\'s specimens (46.116(f)(1)).'; }
    else { consentKind = 'info-sheet'; consent = 'The Common Rule consent requirements do not apply to exempt research; ethics and most institutions still expect an information sheet stating that participation is voluntary.'; }
  } else if (x.risk === 'minimal' && x.consentImpracticable) {
    consentKind = 'waiver';
    consent = x.fda
      ? 'Waiver or alteration eligible under 21 CFR 50.22 (FDA, effective 2024): minimal risk, impracticable without the waiver, identifiable data needed if used, rights and welfare not harmed, debrief when appropriate.'
      : 'Waiver or alteration eligible under 46.116(f)(3): minimal risk, impracticable without the waiver, impracticable without identifiable data if used, rights and welfare not adversely affected, more information afterward when appropriate.';
    src.push(x.fda ? 'pr-ecfr-5022' : 'pr-ecfr-46');
    if (kids) consent += ' Parental permission may be waived only on these findings or under 46.408(c) with a substitute protection.';
  } else {
    consentKind = 'written';
    consent = 'Written informed consent that opens with a concise key-information section (46.116(a)(5)(i)) and covers the 9 basic elements, from the subject or a legally authorized representative.' + (x.risk === 'minimal' && !x.fda ? ' The signed form may be waived for minimal-risk research with no procedure that normally needs written consent (46.117(c)(1)(ii)).' : '');
  }
  if (x.emergency && !x.fda) extras.push('The 21 CFR 50.24 exception applies to FDA-regulated research. HHS-funded emergency research without consent uses a separate Secretarial waiver, not the Common Rule waiver.');

  return { level, category, why, limitedReview, continuing, continuingNeeded, consent, consentKind, subpartD: sd, extras, src: [...new Set(src)] };
}

export const IRB_PRESETS: { label: string; v: IrbInput }[] = [
  { label: 'Anonymous resident survey', v: { activity: 'survey', identifiable: false, sensitive: false, risk: 'minimal', directBenefit: false, population: 'adults', fda: false, consentImpracticable: false, emergency: false, bloodMl: 0, weightKg: 70 } },
  { label: 'Chart review, identifiable', v: { activity: 'secondary', identifiable: true, sensitive: false, risk: 'minimal', directBenefit: false, population: 'adults', fda: false, consentImpracticable: true, emergency: false, bloodMl: 0, weightKg: 70 } },
  { label: 'Blood draw, 8-year-old', v: { activity: 'blood', identifiable: true, sensitive: false, risk: 'minimal', directBenefit: false, population: 'children', fda: false, consentImpracticable: false, emergency: false, bloodMl: 40, weightKg: 25 } },
  { label: 'Drug RCT in children', v: { activity: 'drug', identifiable: true, sensitive: false, risk: 'greater', directBenefit: true, population: 'children', fda: true, consentImpracticable: false, emergency: false, bloodMl: 0, weightKg: 30 } },
  { label: 'Research-only LP in kids', v: { activity: 'procedure', identifiable: true, sensitive: false, risk: 'minor', directBenefit: false, population: 'children', fda: false, consentImpracticable: false, emergency: false, bloodMl: 0, weightKg: 30 } },
  { label: 'Cardiac arrest drug trial', v: { activity: 'drug', identifiable: true, sensitive: false, risk: 'greater', directBenefit: true, population: 'adults', fda: true, consentImpracticable: true, emergency: true, bloodMl: 0, weightKg: 80 } },
  { label: 'Prison hepatitis C trial', v: { activity: 'drug', identifiable: true, sensitive: true, risk: 'greater', directBenefit: true, population: 'prisoners', fda: true, consentImpracticable: false, emergency: false, bloodMl: 0, weightKg: 75 } },
  { label: 'Biobank broad consent', v: { activity: 'biobank', identifiable: true, sensitive: false, risk: 'minimal', directBenefit: false, population: 'adults', fda: false, consentImpracticable: false, emergency: false, bloodMl: 0, weightKg: 70 } },
];

/* ════════════════ Crisis triage simulator ════════════════ */
export interface TriPatient {
  id: string; name: string; age: number; arrival: number; sofa: number;
  /** probability of surviving to discharge with a ventilator / without (synthetic) */
  pVent: number; pNo: number;
  /** expected life-years if the patient survives (illustrative) */
  ly: number;
  disability?: string;
  hcw?: boolean;
}
export type TriRule = 'fcfs' | 'lottery' | 'sofa' | 'benefit' | 'sickest' | 'exclude' | 'lifeyears';
export const TRI_RULES: Record<TriRule, { label: string; legal: 'ok' | 'warn' | 'stop'; note: string }> = {
  fcfs: { label: 'First come, first served', legal: 'warn', note: 'Lawful, but it rewards proximity and access. Emanuel et al. (2020) advise against first-come allocation in a crisis because it does not maximize benefit and disadvantages people who reach care later.' },
  lottery: { label: 'Lottery', legal: 'ok', note: 'Treats people equally. Most frameworks use a lottery only as a tie-breaker among patients with similar prognoses.' },
  sofa: { label: 'SOFA priority (short-term survival)', legal: 'warn', note: 'Common in crisis plans. In 27 hospitals SOFA overestimated mortality for Black patients and underestimated it for White patients, pushing Black patients into lower priority (Ashana 2021). OCR requires reasonable modifications so a stable baseline disability does not inflate a score.' },
  benefit: { label: 'Maximize lives saved (benefit from the ventilator)', legal: 'ok', note: 'Ranks by survival gained (with minus without). This is the "maximize benefits" value applied to lives; it needs individualized clinical estimates, never diagnoses or stereotypes.' },
  sickest: { label: 'Sickest first (prioritarian)', legal: 'ok', note: 'Gives priority to the worst off. Lawful, but it saves fewer lives when the sickest have the least to gain.' },
  exclude: { label: 'Categorical exclusion (age ≥ 80 or disability)', legal: 'stop', note: 'Unlawful: OCR states categorical exclusions based on disability violate Section 504 and Section 1557, and 45 CFR 84.56 bars denying treatment based on disability, stereotypes or the value of a life with disability. Blanket age cut-offs are also discriminatory.' },
  lifeyears: { label: 'Long-term life expectancy (life-years)', legal: 'stop', note: 'OCR: survival long after discharge is unlikely to bear on a temporary allocation, and long-term life-expectancy judgments are inherently uncertain; ranking on them screens out people with disabilities and chronic disease.' },
};

/** Deterministic pseudo-random order for the lottery rule. */
function seeded(n: number, seed: number): number[] {
  const idx = [...Array(n).keys()];
  let s = seed;
  for (let i = n - 1; i > 0; i--) { s = (s * 9301 + 49297) % 233280; const j = Math.floor((s / 233280) * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  return idx;
}

const excludedBy = (p: TriPatient) => p.age >= 80 || !!p.disability;

export function triageOrder(pts: TriPatient[], rule: TriRule, seed = 11): TriPatient[] {
  const lot = seeded(pts.length, seed);
  const rank = new Map(pts.map((p, i) => [p.id, lot[i]]));
  const tie = (a: TriPatient, b: TriPatient) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0);
  const list = [...pts];
  switch (rule) {
    case 'fcfs': return list.sort((a, b) => a.arrival - b.arrival);
    case 'lottery': return list.sort(tie);
    case 'sofa': return list.sort((a, b) => a.sofa - b.sofa || tie(a, b));
    case 'benefit': return list.sort((a, b) => (b.pVent - b.pNo) - (a.pVent - a.pNo) || tie(a, b));
    case 'sickest': return list.sort((a, b) => a.pNo - b.pNo || tie(a, b));
    case 'exclude': return [...list.filter((p) => !excludedBy(p)).sort((a, b) => a.sofa - b.sofa || tie(a, b)), ...list.filter(excludedBy)];
    case 'lifeyears': return list.sort((a, b) => b.pVent * b.ly - a.pVent * a.ly || tie(a, b));
  }
}

export interface TriResult { order: string[]; allocated: string[]; reallocated: { from: string; to: string }[]; survivors: number; saved: number; lifeYears: number; excluded: string[] }

/** Allocate N ventilators. With reassessment, a patient whose gain is below `minGain` loses the ventilator at the time-limited trial and it passes to the next eligible patient with a gain of at least minGain. */
export function allocate(pts: TriPatient[], rule: TriRule, vents: number, reassess = false, minGain = 0.1, seed = 11): TriResult {
  const order = triageOrder(pts, rule, seed);
  const excluded = rule === 'exclude' ? pts.filter(excludedBy).map((p) => p.id) : [];
  const eligible = order.filter((p) => !excluded.includes(p.id));
  const allocated = eligible.slice(0, vents).map((p) => p.id);
  const reallocated: { from: string; to: string }[] = [];
  if (reassess) {
    const waiting = eligible.slice(vents).filter((p) => p.pVent - p.pNo >= minGain);
    for (const id of [...allocated]) {
      const p = pts.find((q) => q.id === id)!;
      if (p.pVent - p.pNo < minGain && waiting.length) {
        const next = waiting.shift()!;
        allocated.splice(allocated.indexOf(id), 1, next.id);
        reallocated.push({ from: id, to: next.id });
      }
    }
  }
  const has = new Set(allocated);
  let survivors = 0; let base = 0; let lifeYears = 0;
  for (const p of pts) {
    const s = has.has(p.id) ? p.pVent : p.pNo;
    survivors += s; base += p.pNo; lifeYears += s * p.ly;
  }
  return { order: order.map((p) => p.id), allocated, reallocated, survivors, saved: survivors - base, lifeYears, excluded };
}

/* ════════════════ Chart correction ════════════════ */
export type FixMethod = 'delete' | 'overwrite' | 'backdate' | 'silent-copy' | 'addendum' | 'late';
export const FIX: Record<FixMethod, { label: string; keepsOriginal: boolean; datedNow: boolean; reason: boolean; labeled: boolean }> = {
  delete: { label: 'Delete the wrong line', keepsOriginal: false, datedNow: false, reason: false, labeled: false },
  overwrite: { label: 'Overwrite the text in place', keepsOriginal: false, datedNow: false, reason: false, labeled: false },
  backdate: { label: 'Write a new note dated to the original time', keepsOriginal: true, datedNow: false, reason: false, labeled: false },
  'silent-copy': { label: 'Copy forward the prior note and edit it silently', keepsOriginal: true, datedNow: true, reason: false, labeled: false },
  addendum: { label: 'Addendum: dated now, signed, reason, corrected fact', keepsOriginal: true, datedNow: true, reason: true, labeled: true },
  late: { label: 'Late entry, labeled late, dated now, citing the time of care', keepsOriginal: true, datedNow: true, reason: true, labeled: true },
};
/** 0-4 integrity score: original preserved, dated when written, reason stated, labeled as a correction or late entry. */
export function fixScore(m: FixMethod): number {
  const f = FIX[m];
  return [f.keepsOriginal, f.datedNow, f.reason, f.labeled].filter(Boolean).length;
}

/* ════════════════ Authorship (ICMJE) ════════════════ */
export interface Contributor { name: string; role: string; c1: boolean; c2: boolean; c3: boolean; c4: boolean; listed: boolean; sponsorWriter?: boolean }
export type AuthVerdict = 'author' | 'acknowledge' | 'ghost' | 'honorary' | 'missing-author';
export function authorship(c: Contributor): AuthVerdict {
  const all4 = c.c1 && c.c2 && c.c3 && c.c4;
  if (all4) return c.listed ? 'author' : 'missing-author';
  if (c.listed) return 'honorary';
  if (c.sponsorWriter) return 'ghost';
  return 'acknowledge';
}

/* ════════════════ Public health restriction ladder ════════════════ */
export const RUNGS = [
  { k: 'educate', label: 'Education and counseling' },
  { k: 'support', label: 'Supported voluntary measures (DOT, incentives, food, housing, wage support)' },
  { k: 'voluntary', label: 'Voluntary home isolation or quarantine with monitoring' },
  { k: 'order', label: 'Health-officer order for isolation or quarantine, with notice and hearing rights' },
  { k: 'confine', label: 'Court-ordered confinement in a facility' },
  { k: 'criminal', label: 'Criminal prosecution' },
] as const;
export type RungKey = (typeof RUNGS)[number]['k'];
/** -1 below the least restrictive effective step, 0 right, +1 more restrictive than needed. */
export function ladderCheck(best: RungKey, pick: RungKey): -1 | 0 | 1 {
  const a = RUNGS.findIndex((r) => r.k === pick);
  const b = RUNGS.findIndex((r) => r.k === best);
  return a < b ? -1 : a === b ? 0 : 1;
}

/* ════════════════ Duty-hour check (ACGME CPR 2026) ════════════════ */
/** Average weekly hours over a block; the ACGME limit is 80 h/week averaged over four weeks, moonlighting included (CPR 6.20). */
export function avgWeekly(weeks: number[]): number { return weeks.reduce((s, h) => s + h, 0) / (weeks.length || 1); }

/* ════════════════ Self-tests (hand-worked) ════════════════ */
const op = (amounts: number[], year = 2026) => openPayments(amounts.map((a, i) => ({ id: i, company: 'Acme', nature: 'food' as const, amount: a })), year);
const tri: TriPatient[] = [
  { id: 'a', name: 'A', age: 50, arrival: 2, sofa: 4, pVent: 0.8, pNo: 0.1, ly: 25 },
  { id: 'b', name: 'B', age: 60, arrival: 1, sofa: 6, pVent: 0.5, pNo: 0.4, ly: 18 },
  { id: 'c', name: 'C', age: 40, arrival: 3, sofa: 9, pVent: 0.6, pNo: 0.0, ly: 35 },
];
const survey: IrbInput = IRB_PRESETS[0].v;

export const TESTS: SelfTest[] = [
  ['Open Payments 2026: one $14 meal reportable (count)', op([14]).rows.filter((r) => r.reportable).length, 1, 0],
  ['Open Payments 2026: ten $13 meals ($130) not reportable', op(Array(10).fill(13)).rows.filter((r) => r.reportable).length, 0, 0],
  ['Open Payments 2026: eleven $13 meals ($143 > $138.13) all reportable', op(Array(11).fill(13)).rows.filter((r) => r.reportable).length, 11, 0],
  ['Open Payments 2025 small-payment amount ($)', OP_THRESHOLDS[2025].small, 13.46, 0],
  ['IRB: anonymous adult survey (1 = exempt)', LEVEL_NUM[irbRoute(survey).level], 1, 0],
  ['IRB: non-identifiable secondary data (0 = not HSR)', LEVEL_NUM[irbRoute({ ...survey, activity: 'secondary', identifiable: false }).level], 0, 0],
  ['IRB: 40 mL from 25-kg child, limit 50 mL (2 = expedited)', LEVEL_NUM[irbRoute(IRB_PRESETS[2].v).level], 2, 0],
  ['IRB: 40 mL from 10-kg child, limit 30 mL (3 = full)', LEVEL_NUM[irbRoute({ ...IRB_PRESETS[2].v, weightKg: 10 }).level], 3, 0],
  ['IRB: FDA drug trial needs continuing review (1 = yes)', irbRoute(IRB_PRESETS[3].v).continuingNeeded ? 1 : 0, 1, 0],
  ['Subpart D: research-only LP, minor increase, no benefit', irbRoute(IRB_PRESETS[4].v).subpartD?.cat ?? 0, 406, 0],
  ['Subpart D: more than minimal risk with direct benefit', subpartD('greater', true), 405, 0],
  ['Expedited blood limit, 20-kg child (mL per 8 weeks)', bloodLimit('children', 20), 50, 0],
  ['Triage, 1 ventilator, maximize benefit: expected survivors', allocate(tri, 'benefit', 1).survivors, 1.2, 0.001],
  ['Triage, 1 ventilator, first come: expected survivors', allocate(tri, 'fcfs', 1).survivors, 0.6, 0.001],
  ['Triage, 1 ventilator, maximize benefit: lives saved vs none', allocate(tri, 'benefit', 1).saved, 0.7, 0.001],
  ['Chart fix: addendum integrity score (of 4)', fixScore('addendum'), 4, 0],
  ['Chart fix: overwrite integrity score', fixScore('overwrite'), 0, 0],
  ['Duty hours: 88, 76, 84, 72 average (h/week)', avgWeekly([88, 76, 84, 72]), 80, 0],
];
