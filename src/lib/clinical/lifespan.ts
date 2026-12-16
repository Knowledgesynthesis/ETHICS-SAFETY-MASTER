import type { SelfTest } from './selftest';

/* Lifespan domain engines: minors' consent, emancipation, parental refusal, assent stages,
   code status / POLST, double effect, time-limited trials, MAID eligibility, brain death (DNC),
   organ donation pathways, hospice periods. Pure data + functions; no React. */

/* ───────────── Minor consent by service (national counts from dated sources) */
export type ServiceKey = 'sti' | 'contra' | 'prenatal' | 'mh' | 'sud' | 'abortion' | 'hpv';
export interface ConsentBand { label: string; n: number; hue: number; note?: string }
export interface ServiceInfo {
  key: ServiceKey;
  label: string;
  asOf: string;
  /** bands sum to 51 jurisdictions (50 states + DC) */
  bands: ConsentBand[];
  named?: string;
  overlays: ('titlex' | 'hipaa' | 'part2')[];
  src: string[];
}

export const SERVICES: ServiceInfo[] = [
  {
    key: 'sti', label: 'STI testing and treatment', asOf: 'Guttmacher, as of Aug 1, 2026',
    bands: [
      { label: 'Minor may consent, any age', n: 43, hue: 150 },
      { label: 'Minor may consent above an age floor (12 or 14)', n: 8, hue: 90 },
    ],
    named: 'Age floor 12: AL, CA, DE, IL; age floor 14: HI, ID, ND (the source names 7 of the 8). 16 states let (a few require) clinicians notify parents in some cases.',
    overlays: ['titlex', 'hipaa'], src: ['ls-gutt-sti-2026'],
  },
  {
    key: 'contra', label: 'Contraception', asOf: 'Guttmacher, as of Aug 1, 2026',
    bands: [
      { label: 'Explicitly allowed for all minors', n: 24, hue: 150, note: '23 states + DC' },
      { label: 'Allowed in specific circumstances', n: 16, hue: 90 },
      { label: 'No explicit policy (derived)', n: 9, hue: 210 },
      { label: 'Parental consent required', n: 2, hue: 0, note: 'Idaho, Texas' },
    ],
    named: 'Parental consent required: Idaho and Texas (Texas applies it at Title X clinics too). The page\'s table rows differ slightly from its bullet counts.',
    overlays: ['titlex', 'hipaa'], src: ['ls-gutt-contra-2026', 'ls-title-x'],
  },
  {
    key: 'prenatal', label: 'Prenatal care', asOf: 'Guttmacher printable fact sheet, undated',
    bands: [
      { label: 'All minors may consent', n: 31, hue: 150, note: '30 states + DC' },
      { label: '"Mature" minors only', n: 4, hue: 90 },
      { label: 'No explicit policy', n: 12, hue: 210 },
      { label: 'Not accounted for on the page', n: 4, hue: 0, note: 'gap in source counts' },
    ],
    named: '15 of these states let (not require) physicians inform parents when in the minor\'s best interest.',
    overlays: ['titlex', 'hipaa'], src: ['ls-gutt-prenatal'],
  },
  {
    key: 'mh', label: 'Outpatient mental health', asOf: 'Laws collected June 2012 (Kerwin 2015)',
    bands: [
      { label: 'Minor may consent, no age floor', n: 14, hue: 150 },
      { label: 'Minor may consent above an age floor (modal 14)', n: 24, hue: 90 },
      { label: 'No minor consent provision', n: 13, hue: 0 },
    ],
    named: 'A later survey of mental health care in any setting (Schleider 2025, 49 jurisdictions) found 8 with unrestricted adolescent consent, 23 with restrictions and 18 prohibiting it.',
    overlays: ['hipaa'], src: ['ls-kerwin-2015', 'ls-schleider-2025'],
  },
  {
    key: 'sud', label: 'Substance use treatment (outpatient)', asOf: 'Laws collected June 2012 (Kerwin 2015)',
    bands: [
      { label: 'Minor may consent, no age floor', n: 29, hue: 150 },
      { label: 'Minor may consent above an age floor (modal 12)', n: 18, hue: 90 },
      { label: 'No minor consent provision', n: 4, hue: 0 },
    ],
    named: 'Federal 42 CFR 2.14 then decides who signs a disclosure: only the minor when state law lets the minor obtain treatment alone.',
    overlays: ['part2', 'hipaa'], src: ['ls-kerwin-2015', 'ls-part2-minors'],
  },
  {
    key: 'abortion', label: 'Abortion', asOf: 'Guttmacher, as of Aug 1, 2026',
    bands: [
      { label: 'Parental consent only', n: 21, hue: 0 },
      { label: 'Parental notification only', n: 10, hue: 30 },
      { label: 'Both notice and consent', n: 6, hue: 330, note: 'page says 7; its sub-counts sum to 38 against a stated total of 37' },
      { label: 'No parental-involvement requirement', n: 14, hue: 150, note: '13 states + DC (derived)' },
    ],
    named: '36 states offer judicial bypass. All 13 states that ban abortion keep parental-involvement laws, which matter only when an exception applies.',
    overlays: ['hipaa'], src: ['ls-gutt-abortion-2026'],
  },
  {
    key: 'hpv', label: 'Vaccines (including HPV)', asOf: 'Torres, JAMA Pediatr 2022 (laws circa 2021)',
    bands: [
      { label: 'Adolescent may consent to HPV vaccine', n: 9, hue: 150, note: '8 states + DC' },
      { label: 'Parental consent required', n: 42, hue: 0 },
    ],
    named: 'Circa 2021: AL, AK, CA, DE, ID, NY, OR, SC and DC. Laws have moved since (for example Idaho\'s 2024 parental-consent law), so check your state.',
    overlays: ['hipaa'], src: ['ls-torres-2021'],
  },
];
export const svc = (k: ServiceKey) => SERVICES.find((s) => s.key === k)!;
export const bandTotal = (k: ServiceKey) => svc(k).bands.reduce((a, b) => a + b.n, 0);

export interface TeenFlags { age: number; selfHarmRisk: boolean; abuse: boolean; titleXClinic: boolean }
export type Tone3 = 'ok' | 'warn' | 'stop';
/** Best next step for a teen asking for a service confidentially. */
export function teenNextStep(k: ServiceKey, f: TeenFlags): { tone: Tone3; step: string; why: string } {
  if (f.selfHarmRisk) return { tone: 'stop', step: 'Keep the teen safe first: assess risk and involve parents/guardians and emergency services as needed.', why: 'Confidentiality yields when there is a serious risk of harm to self or others; tell the teen what you will share and why.' };
  if (f.abuse) return { tone: 'stop', step: 'Treat, and report suspected abuse to child protective services as state law requires.', why: 'Mandated reporting overrides confidentiality; do not alert a parent who may be the abuser before CPS is involved.' };
  switch (k) {
    case 'sti': return { tone: 'ok', step: 'Test and treat confidentially; counsel on partner treatment and prevention.', why: 'All 50 states + DC let minors consent to STI care (8 with an age floor of 12 or 14).' };
    case 'contra': return f.titleXClinic
      ? { tone: 'ok', step: 'Provide contraception confidentially at the Title X site; encourage family involvement without requiring it.', why: 'Title X projects may not require parental consent or notify parents (42 CFR 59.10(b)); Texas is the exception because its parental-consent law has been applied to Title X.' }
      : { tone: 'warn', step: 'Provide confidentially where state law allows (23 states + DC explicitly; 16 more in specific circumstances); Idaho and Texas require parental consent.', why: 'Outside Title X, the state rule controls.' };
    case 'prenatal': return { tone: 'ok', step: 'Begin prenatal care; the pregnant teen consents in most states, and pregnancy does not emancipate her for other care.', why: '30 states + DC allow all minors to consent to prenatal care; 4 more allow "mature" minors.' };
    case 'mh': return f.age >= 14
      ? { tone: 'ok', step: 'Start outpatient counseling; confirm your state\'s age floor and any session limits.', why: '38 of 51 jurisdictions allowed minor consent to outpatient mental health care in 2012; the modal age floor was 14.' }
      : { tone: 'warn', step: 'Screen and support today; plan parental involvement because most minor-consent laws set an age floor (modal 14).', why: 'Outpatient mental health consent varies widely by state.' };
    case 'sud': return { tone: 'ok', step: 'Begin treatment where state law permits minor consent (47 of 51 in 2012); get the teen\'s written consent before any disclosure, including to parents for insurance.', why: 'When the minor may obtain SUD care alone, 42 CFR 2.14(a) lets only the minor consent to disclosure.' };
    case 'abortion': return { tone: 'warn', step: 'Counsel on options and state rules (parental consent or notice in 37 states; judicial bypass in 36); refer within legal limits.', why: 'Parental-involvement laws and bans are state law; HIPAA defers to state law on parental access.' };
    case 'hpv': return { tone: 'warn', step: 'Recommend HPV vaccine; obtain parental consent unless your state lets adolescents consent (8 states + DC circa 2021).', why: 'Vaccines fall outside STI-treatment consent laws in most states.' };
  }
}

/* ───────────── Emancipation engine */
export interface EmancipationInput { married: boolean; military: boolean; courtOrder: boolean; independent: boolean; parent: boolean; pregnant: boolean }
export type EmancipationStatus = 'emancipated' | 'likely' | 'limited' | 'parent';
export const EMANC_CODE: Record<EmancipationStatus, number> = { emancipated: 3, likely: 2, limited: 1, parent: 0 };
export function emancipationCheck(x: EmancipationInput): { status: EmancipationStatus; title: string; reasons: string[]; scope: string[] } {
  const reasons: string[] = [];
  const scope: string[] = [];
  if (x.courtOrder) reasons.push('A court decree of emancipation, granted on petition under state law, is the clearest route.');
  if (x.married) reasons.push('Marriage is a recognized route to emancipation (several states now bar minors from marrying at all).');
  if (x.military) reasons.push('Active military service emancipates.');
  if (x.parent) scope.push('May consent to medical care for their own child in 30 states + DC (20 states have no explicit policy).');
  if (x.pregnant) scope.push('May consent to prenatal care in 30 states + DC (4 more for "mature" minors).');
  if (x.courtOrder || x.married || x.military) return { status: 'emancipated', title: 'Emancipated: consents to their own care like an adult', reasons, scope };
  if (x.independent) {
    reasons.push('Living apart and self-supporting emancipates by statute or common law in some states, but rules and proof vary; hospitals often ask for documentation.');
    return { status: 'likely', title: 'Possibly emancipated: depends on state law and documentation', reasons, scope };
  }
  if (x.parent || x.pregnant) return { status: 'limited', title: 'Not emancipated: consents only for the care listed', reasons: ['Being a parent or pregnant gives service-specific consent rights, not general emancipation.'], scope };
  return { status: 'parent', title: 'Needs parental permission (unless an emergency or a minor-consent service applies)', reasons: ['No emancipating fact. Check service-specific consent laws (STI, contraception, SUD, mental health) and the emergency exception.'], scope };
}

/* ───────────── Parental refusal pathway */
export type RefusalKind = 'emergency' | 'serious' | 'preference' | 'vaccine';
export interface RefusalInput { lifeThreatening: boolean; imminent: boolean; effective: boolean; lowBurden: boolean; vaccine: boolean }
export function refusalPath(x: RefusalInput): RefusalKind {
  if (x.vaccine) return 'vaccine';
  if (x.lifeThreatening && x.imminent && x.effective) return 'emergency';
  if (x.lifeThreatening && x.effective) return 'serious';
  if (x.effective && x.lowBurden && !x.lifeThreatening) return 'serious';
  return 'preference';
}

/* ───────────── Assent stages (AAP 2016 framing; the AAP gives no fixed ages except research assent for children >7) */
export interface AssentStage { id: 'perm' | 'assent' | 'adol' | 'adult'; label: string; from: number; to: number; who: string; doThis: string[]; example: string }
export const ASSENT_STAGES: AssentStage[] = [
  { id: 'perm', label: 'Parental permission', from: 0, to: 6, who: 'Parents decide; the child is told what will happen at their level', doThis: ['Explain in simple, honest words', 'Offer real choices only where they exist (which arm, which toy)', 'Never ask "OK?" when the answer cannot be no'], example: 'A 4-year-old needs sutures: parents give permission; the child picks a distraction.' },
  { id: 'assent', label: 'Parental permission + child assent', from: 7, to: 13, who: 'Parents decide; the child\'s affirmative agreement is sought', doThis: ['Build awareness of the condition', 'Say what to expect from tests and treatment', 'Check understanding and any pressure to agree', 'Ask for willingness; weigh dissent heavily when care can wait'], example: 'A 10-year-old refuses an elective MRI: defer and explore fears. For research, the AAP and the National Commission recommend assent for children older than 7.' },
  { id: 'adol', label: 'Adolescent near-consent', from: 14, to: 17, who: 'Parents usually still authorize; the teen\'s informed choice carries most weight; minor-consent laws and the mature-minor doctrine may apply', doThis: ['Offer time alone at every visit', 'Explain confidentiality and its limits up front', 'Treat as the main decision-maker for non-life-threatening choices', 'Expect courts to override refusal of lifesaving care in most cases'], example: 'A 16-year-old declines elective knee surgery: respect it. A 16-year-old refusing chemotherapy for curable lymphoma: ethics consult and usually court.' },
  { id: 'adult', label: 'Informed consent', from: 18, to: 18, who: 'The patient decides (age of majority is 18 in most states)', doThis: ['Standard informed consent and capacity', 'Parents have no automatic access to information'], example: 'An 18-year-old with type 1 diabetes: parents learn about care only with the patient\'s permission.' },
];
export const assentStage = (age: number) => ASSENT_STAGES.find((s) => age >= s.from && age <= s.to) ?? ASSENT_STAGES[3];

/* ───────────── Code status ladder and POLST */
export type Level = 'full' | 'dnr' | 'dnrdni' | 'selective' | 'comfort';
export type Iv = 'cpr' | 'intubation' | 'niv' | 'pressors' | 'icu' | 'dialysis' | 'antibiotics' | 'tube';
export const LEVELS: { id: Level; label: string; goal: string }[] = [
  { id: 'full', label: 'Full treatment (full code)', goal: 'Attempt to sustain life by all medically effective means, including CPR.' },
  { id: 'dnr', label: 'DNR, otherwise full', goal: 'No CPR at arrest; everything else, including intubation for respiratory failure, stays available.' },
  { id: 'dnrdni', label: 'DNR/DNI', goal: 'No CPR, no intubation; ICU care, pressors and noninvasive ventilation can continue.' },
  { id: 'selective', label: 'Selective treatment', goal: 'Restore function while avoiding intensive care if possible (POLST B: NIV, antibiotics, IV fluids).' },
  { id: 'comfort', label: 'Comfort-focused', goal: 'Maximize comfort; allow natural death; transfer only if comfort cannot be achieved where the patient is.' },
];
export const IVS: { id: Iv; label: string }[] = [
  { id: 'cpr', label: 'CPR / defibrillation' }, { id: 'intubation', label: 'Intubation' }, { id: 'niv', label: 'Noninvasive ventilation' },
  { id: 'pressors', label: 'Vasopressors' }, { id: 'icu', label: 'ICU transfer' }, { id: 'dialysis', label: 'Dialysis' },
  { id: 'antibiotics', label: 'Antibiotics' }, { id: 'tube', label: 'Feeding tube' },
];
export type Mark = 'yes' | 'no' | 'ask';
const MARKS: Record<Level, Record<Iv, Mark>> = {
  full: { cpr: 'yes', intubation: 'yes', niv: 'yes', pressors: 'yes', icu: 'yes', dialysis: 'ask', antibiotics: 'yes', tube: 'ask' },
  dnr: { cpr: 'no', intubation: 'yes', niv: 'yes', pressors: 'yes', icu: 'yes', dialysis: 'ask', antibiotics: 'yes', tube: 'ask' },
  dnrdni: { cpr: 'no', intubation: 'no', niv: 'yes', pressors: 'yes', icu: 'yes', dialysis: 'ask', antibiotics: 'yes', tube: 'ask' },
  selective: { cpr: 'no', intubation: 'no', niv: 'yes', pressors: 'no', icu: 'no', dialysis: 'ask', antibiotics: 'yes', tube: 'ask' },
  comfort: { cpr: 'no', intubation: 'no', niv: 'ask', pressors: 'no', icu: 'no', dialysis: 'no', antibiotics: 'ask', tube: 'no' },
};
export const ivMark = (l: Level, i: Iv) => MARKS[l][i];
export const IV_WHY: Partial<Record<Iv, string>> = {
  dialysis: 'Code status does not decide dialysis: discuss it separately (POLST Section C, additional orders, gives dialysis as an example).',
  tube: 'Decided separately: POLST Section D (medically assisted nutrition) has its own boxes, including a time-limited trial.',
  antibiotics: 'Allowed in selective care; in comfort care only if they relieve symptoms.',
  niv: 'In comfort care only if it relieves breathlessness and the patient tolerates it.',
};

export type PolstA = 'yes' | 'no';
export type PolstB = 'full' | 'selective' | 'comfort';
export type PolstD = 'tube' | 'notube' | 'trial' | 'none';
/** National POLST form (2025): YES CPR requires Full Treatments in Section B. Returns 1 if valid. */
export const polstValid = (a: PolstA, b: PolstB) => (a === 'yes' && b !== 'full' ? 0 : 1);
export function polstToLevel(a: PolstA, b: PolstB): Level {
  if (a === 'yes') return 'full';
  if (b === 'full') return 'dnr';
  return b;
}

/* ───────────── Double effect */
export type DeKey = 'opioid' | 'sedation' | 'extubation' | 'vsed' | 'maid' | 'euthanasia' | 'bolus';
export interface DeCase { key: DeKey; label: string; checks: [boolean, boolean, boolean, boolean]; notes: [string, string, string, string]; framework: string; legal: string; tone: Tone3 }
export const DE_CONDITIONS = ['The act itself is good or neutral', 'Only the good effect is intended', 'The good effect is not produced by means of the bad effect', 'A proportionately grave reason exists'];
export const DE_CASES: DeCase[] = [
  { key: 'opioid', label: 'Opioid titration for dyspnea or pain in a dying patient', checks: [true, true, true, true], notes: ['Giving an analgesic is a good act.', 'Intent is relief, shown by titrating to symptoms.', 'Relief comes from the drug\'s effect on dyspnea or pain, not from death.', 'Severe suffering at the end of life is grave; hastened death is rare with appropriate titration.'], framework: 'Double effect permits it, and appropriate opioid use rarely shortens life.', legal: 'Legal in every state.', tone: 'ok' },
  { key: 'sedation', label: 'Palliative sedation for refractory symptoms', checks: [true, true, true, true], notes: ['Sedation is a recognized treatment.', 'Intent is to relieve refractory symptoms, never to cause death (AMA 5.6).', 'Unconsciousness, not death, relieves the suffering.', 'Last resort near the end of a terminal illness after symptom-specific treatment failed.'], framework: 'Permissible as a last resort; not for existential suffering alone (AMA 5.6).', legal: 'Legal in every state when used as a proportionate last resort.', tone: 'ok' },
  { key: 'extubation', label: 'Terminal extubation at the patient\'s or surrogate\'s request', checks: [true, true, true, true], notes: ['Removing an unwanted treatment honors a refusal.', 'Intent is to stop a burdensome intervention.', 'Death follows from the underlying disease.', 'The right to refuse treatment is reason enough.'], framework: 'Double effect is not even needed: this is withdrawal of treatment, ethically equal to withholding (AMA 5.3).', legal: 'Legal everywhere (Quinlan, Cruzan line of cases).', tone: 'ok' },
  { key: 'vsed', label: 'Voluntarily stopping eating and drinking (VSED)', checks: [true, false, false, true], notes: ['Declining food and fluids is the patient\'s choice, not a clinician\'s act.', 'The patient intends death.', 'Death is the means of ending suffering.', 'Clinicians treat symptoms during VSED.'], framework: 'Not justified by double effect; defended as the patient\'s refusal of intake plus symptom care. Clinicians may decline to take part but should offer symptom relief.', legal: 'No US statute addresses it directly; generally treated as lawful refusal.', tone: 'warn' },
  { key: 'maid', label: 'Medical aid in dying (patient self-administers)', checks: [true, false, false, true], notes: ['Writing a prescription is neutral in itself.', 'The purpose is death at the patient\'s request.', 'Death is the means of ending suffering.', 'Terminal illness with suffering.'], framework: 'Fails double effect; supporters rely on autonomy. AMA 5.7 opposes it yet does not condemn lawful participation after careful moral reflection.', legal: 'Legal in 13 states + DC (Dec 2026); a crime elsewhere.', tone: 'warn' },
  { key: 'euthanasia', label: 'Euthanasia (clinician gives a lethal agent)', checks: [false, false, false, true], notes: ['Administering a lethal agent is the act of killing.', 'Death is intended.', 'Death is the means.', 'Suffering may be grave, but proportion cannot rescue the other failures.'], framework: 'Fails double effect; AMA 5.8 calls it incompatible with the physician\'s role.', legal: 'Illegal in all US states, MAID states included.', tone: 'stop' },
  { key: 'bolus', label: 'Large opioid bolus to hasten death, not titrated to symptoms', checks: [true, false, false, false], notes: ['Giving an opioid is neutral.', 'A dose untethered from symptoms reveals intent to cause death.', 'Death would be the means.', 'No symptom requires it.'], framework: 'Fails; intent shows in the dose and the documentation.', legal: 'Can be prosecuted as homicide.', tone: 'stop' },
];
export const dePasses = (k: DeKey) => DE_CASES.find((c) => c.key === k)!.checks.filter(Boolean).length;

/* ───────────── Time-limited trial */
export interface TltMarker { id: string; label: string }
export interface TltScenario { id: string; label: string; days: number; markers: TltMarker[]; /** per day (index = day), which markers are met */ path: number[][]; goal: string }
export const TLT_SCENARIOS: TltScenario[] = [
  { id: 'improve', label: 'COPD flare, improving', days: 7, goal: 'Go home and talk with family', markers: [{ id: 'fio2', label: 'FiO2 ≤ 0.4 on PEEP ≤ 8' }, { id: 'press', label: 'Off vasopressors' }, { id: 'awake', label: 'Awake, follows commands' }],
    path: [[], [], [1], [1], [0, 1], [0, 1, 2], [0, 1, 2], [0, 1, 2]] },
  { id: 'mixed', label: 'Septic shock, partial response', days: 7, goal: 'Live independently; would not accept permanent dialysis', markers: [{ id: 'press', label: 'Off vasopressors' }, { id: 'urine', label: 'Kidneys recovering without dialysis' }, { id: 'awake', label: 'Awake, follows commands' }],
    path: [[], [], [], [0], [0], [0, 2], [0, 2], [0, 2]] },
  { id: 'worse', label: 'Metastatic solid tumor, ARDS, worsening', days: 4, goal: 'Time at home; avoid prolonged machines', markers: [{ id: 'fio2', label: 'FiO2 ≤ 0.6' }, { id: 'press', label: 'Off vasopressors' }, { id: 'mental', label: 'Interactive' }],
    path: [[], [], [], [], []] },
];
export type TltCall = 'continue' | 'goals-met' | 'extend' | 'transition';
/** Before the reassessment day keep going unless every marker is met; at it, decide by markers met (all = continue toward goal, some = extend once with new markers, none = transition to comfort). These thresholds are the ones each scenario's family agreed to. */
export function tltDecision(met: number, total: number, day: number, trialDays: number): TltCall {
  if (met === total) return 'goals-met';
  if (day < trialDays) return 'continue';
  if (met === 0) return 'transition';
  return 'extend';
}

/* ───────────── MAID */
export interface MaidJur { id: string; name: string; year: number; how: string; residency: boolean; col: number; row: number }
/** Tile-map positions on an 11 x 6 grid (approximate geography). Years = first in effect. */
export const MAID: MaidJur[] = [
  { id: 'WA', name: 'Washington', year: 2009, how: 'Ballot initiative (2008)', residency: true, col: 0, row: 0 },
  { id: 'OR', name: 'Oregon', year: 1997, how: 'Ballot initiative (1994)', residency: false, col: 0, row: 1 },
  { id: 'CA', name: 'California', year: 2016, how: 'Statute; made permanent 2025', residency: true, col: 0, row: 2 },
  { id: 'MT', name: 'Montana', year: 2009, how: 'Court ruling (Baxter); no statute', residency: true, col: 2, row: 0 },
  { id: 'CO', name: 'Colorado', year: 2016, how: 'Ballot initiative', residency: true, col: 3, row: 2 },
  { id: 'NM', name: 'New Mexico', year: 2021, how: 'Statute', residency: true, col: 3, row: 3 },
  { id: 'HI', name: 'Hawaii', year: 2019, how: 'Statute (2018)', residency: true, col: 0, row: 5 },
  { id: 'IL', name: 'Illinois', year: 2026, how: 'Statute (Deb\'s Law), in effect Sept 12, 2026', residency: true, col: 6, row: 1 },
  { id: 'NY', name: 'New York', year: 2026, how: 'Statute, in effect Aug 5, 2026', residency: true, col: 9, row: 1 },
  { id: 'VT', name: 'Vermont', year: 2013, how: 'Statute', residency: false, col: 9, row: 0 },
  { id: 'ME', name: 'Maine', year: 2019, how: 'Statute', residency: true, col: 10, row: 0 },
  { id: 'NJ', name: 'New Jersey', year: 2019, how: 'Statute', residency: true, col: 9, row: 2 },
  { id: 'DE', name: 'Delaware', year: 2026, how: 'Statute (2025), in effect Jan 1, 2026', residency: true, col: 9, row: 3 },
  { id: 'DC', name: 'District of Columbia', year: 2017, how: 'Council act (2016)', residency: true, col: 8, row: 3 },
];
export interface MaidPatient { age: number; prognosisMonths: number; capacity: boolean; voluntary: boolean; selfAdminister: boolean; resident: boolean }
export function maidCheck(p: MaidPatient, j: MaidJur | undefined): { ok: boolean; fails: string[]; passes: string[] } {
  const fails: string[] = [];
  const passes: string[] = [];
  const t = (c: boolean, ok: string, bad: string) => { if (c) passes.push(ok); else fails.push(bad); };
  if (!j) fails.push('Not a MAID jurisdiction: prescribing a lethal medication for this purpose is a crime here.');
  t(p.age >= 18, 'Adult (18+)', 'Under 18: no US jurisdiction allows MAID for minors');
  t(p.prognosisMonths <= 6, 'Terminal illness with prognosis ≤ 6 months', 'Prognosis longer than 6 months');
  t(p.capacity, 'Has decision-making capacity', 'Lacks capacity: no surrogate or advance directive can request MAID');
  t(p.voluntary, 'Voluntary, informed request', 'Request not voluntary');
  t(p.selfAdminister, 'Can self-administer', 'Cannot self-administer: clinician administration would be euthanasia, illegal in every state');
  if (j) t(!j.residency || p.resident, j.residency ? 'Meets the state residency rule' : `${j.name} has no residency rule (removed 2023)`, `Must be a ${j.name} resident`);
  return { ok: fails.length === 0, fails, passes };
}

/* ───────────── Brain death / DNC (AAN/AAP/CNS/SCCM 2023) */
export interface DncReq { determinable: boolean; exams: number; examiners: number; intervalH: number; waitH: number | null; apneaTests: number; note: string }
/** ageMonths: postnatal age; cgaWeeks: corrected gestational age (used for newborns). */
export function dncRequirements(ageMonths: number, cgaWeeks: number, hibi: boolean): DncReq {
  if (cgaWeeks < 37) return { determinable: false, exams: 0, examiners: 0, intervalH: 0, waitH: null, apneaTests: 0, note: 'BD/DNC cannot be determined below 37 weeks corrected gestational age.' };
  const child = ageMonths < 216;
  let waitH: number | null = null;
  let note = 'No fixed observation period for other causes; confirm the injury is irreversible and confounders are cleared.';
  if (ageMonths < 24) { waitH = 48; note = 'Under 24 months: wait at least 48 h after the acute brain injury.'; }
  else if (hibi) { waitH = 24; note = 'Hypoxic-ischemic injury (e.g., after cardiac arrest), age 24 months or older: wait at least 24 h.'; }
  return child
    ? { determinable: true, exams: 2, examiners: 2, intervalH: 12, waitH, apneaTests: 2, note }
    : { determinable: true, exams: 1, examiners: 1, intervalH: 0, waitH, apneaTests: 1, note };
}
/** Arterial pH from Henderson-Hasselbalch with fixed bicarbonate. */
export const phFrom = (paco2: number, hco3 = 24) => 6.1 + Math.log10(hco3 / (0.03 * paco2));
export interface ApneaInput { baseline: number; rate: number; minutes: number; hco3: number; breath: boolean; sbpLow: boolean; spo2Low: boolean }
export type ApneaResult = 'positive' | 'continue' | 'abort' | 'negative';
export function apneaTest(x: ApneaInput): { paco2: number; ph: number; result: ApneaResult; why: string } {
  const paco2 = +(x.baseline + x.rate * x.minutes).toFixed(1);
  const ph = +phFrom(paco2, x.hco3).toFixed(2);
  if (x.breath) return { paco2, ph, result: 'negative', why: 'A spontaneous breath means the brainstem works: stop the test; the patient does not meet BD/DNC criteria.' };
  if (x.sbpLow || x.spo2Low) return { paco2, ph, result: 'abort', why: 'Abort for SBP <100 or MAP <75 mm Hg (adult) despite treatment, or SpO2 falling below 85%; reconnect the ventilator and consider an ancillary test.' };
  const met = paco2 >= 60 && paco2 - x.baseline >= 20 && ph < 7.3;
  if (met) return { paco2, ph, result: 'positive', why: 'PaCO2 ≥ 60 and ≥ 20 above baseline with pH < 7.30 and no breathing: consistent with BD/DNC. Time of death is when this ABG result is reported.' };
  return { paco2, ph, result: 'continue', why: 'Targets not yet met: keep observing and repeat the ABG (first ABG at 8-10 min).' };
}

/* ───────────── Organ donation timelines */
export type Who = 'team' | 'opo' | 'family';
export interface DonStep { id: string; label: string; who: Who; detail: string }
export const DBD_STEPS: DonStep[] = [
  { id: 'trigger', label: 'Imminent death recognized', who: 'team', detail: 'Loss of brainstem reflexes or a plan to discuss withdrawal triggers referral: the hospital must notify the OPO in a timely manner (42 CFR 482.45(a)(1)).' },
  { id: 'notify', label: 'OPO notified; registry checked', who: 'opo', detail: 'The OPO checks for first-person authorization (donor registry); in Revised UAGA states family cannot revoke it.' },
  { id: 'declare', label: 'Death declared by neurologic criteria', who: 'team', detail: 'Treating clinicians do the BD/DNC evaluation; OPO and transplant staff do not.' },
  { id: 'approach', label: 'Family approached for authorization', who: 'opo', detail: 'Only an organ procurement representative or designated requestor makes the request (482.45(a)(3)).' },
  { id: 'manage', label: 'Donor management, testing, allocation', who: 'opo', detail: 'The body stays ventilated and perfused; the hospital maintains the donor during testing and placement (482.45(a)(5)).' },
  { id: 'recover', label: 'Organ recovery in the OR', who: 'opo', detail: 'The heart is still beating, so warm ischemia is minimal.' },
];
export const DCD_STEPS: DonStep[] = [
  { id: 'decide', label: 'Decision to withdraw life support', who: 'family', detail: 'The patient or surrogate decides with the treating team first; donation must not influence it.' },
  { id: 'notify', label: 'OPO notified of imminent death', who: 'team', detail: 'Timely referral is a Condition of Participation (482.45(a)(1)).' },
  { id: 'approach', label: 'OPO approach and authorization', who: 'opo', detail: 'Approach after end-of-life discussions are documented; first-person authorization is honored.' },
  { id: 'withdraw', label: 'Withdrawal with comfort care', who: 'team', detail: 'The treating team alone directs palliative care; OPO and recovery staff may not guide it.' },
  { id: 'arrest', label: 'Circulatory arrest, then a hands-off wait ≥ 5 min', who: 'team', detail: 'OPTN policy approved Aug 20, 2026: recovery may not start until at least 5 minutes after circulatory cessation, to exclude autoresuscitation; anyone may call a pause.' },
  { id: 'declare', label: 'Death declared by a clinician with no role in recovery', who: 'team', detail: 'Dead donor rule: organs come only from the dead, and recovery may not cause death.' },
  { id: 'recover', label: 'Rapid organ recovery', who: 'opo', detail: 'Warm ischemia runs from loss of perfusion to cold flush. If death does not occur within the protocol\'s window, the patient returns to comfort care and donation is cancelled.' },
];

/* ───────────── Hospice periods (42 CFR 418.21, 418.22) */
export const benefitPeriodDays = (n: number) => (n <= 2 ? 90 : 60);
export const faceToFaceRequired = (n: number) => (n >= 3 ? 1 : 0);
export const daysThroughPeriod = (n: number) => Array.from({ length: n }, (_, i) => benefitPeriodDays(i + 1)).reduce((a, b) => a + b, 0);

/* ───────────── Self-tests (hand-worked) */
const apneaBase = { hco3: 24, breath: false, sbpLow: false, spo2Low: false };
const maidPt = { age: 70, prognosisMonths: 4, capacity: true, voluntary: true, selfAdminister: true, resident: false };
const noFacts = { married: false, military: false, courtOrder: false, independent: false, parent: false, pregnant: false };
export const TESTS: SelfTest[] = [
  ['contraception bands sum to 51 jurisdictions', bandTotal('contra'), 51, 0],
  ['abortion bands sum to 51 jurisdictions', bandTotal('abortion'), 51, 0],
  ['apnea: baseline 40, +3/min x 8 min gives PaCO2 64', apneaTest({ ...apneaBase, baseline: 40, rate: 3, minutes: 8 }).paco2, 64, 0],
  ['pH at PaCO2 64, HCO3 24 = 6.1 + log10(24/1.92)', phFrom(64, 24), 7.197, 0.002],
  ['apnea positive: baseline 40, 3/min, 8 min (1 = positive)', apneaTest({ ...apneaBase, baseline: 40, rate: 3, minutes: 8 }).result === 'positive' ? 1 : 0, 1, 0],
  ['apnea not met: baseline 45, 2/min, 6 min = 57 (1 = continue)', apneaTest({ ...apneaBase, baseline: 45, rate: 2, minutes: 6 }).result === 'continue' ? 1 : 0, 1, 0],
  ['DNC exams, 6-year-old', dncRequirements(72, 40, false).exams, 2, 0],
  ['DNC interval between pediatric exams (h)', dncRequirements(72, 40, false).intervalH, 12, 0],
  ['DNC wait, 10-month-old (h)', dncRequirements(10, 40, false).waitH ?? -1, 48, 0],
  ['DNC exams, adult', dncRequirements(480, 40, true).exams, 1, 0],
  ['emancipation: married 17-year-old (3 = emancipated)', EMANC_CODE[emancipationCheck({ ...noFacts, married: true }).status], 3, 0],
  ['emancipation: pregnant only (1 = limited)', EMANC_CODE[emancipationCheck({ ...noFacts, pregnant: true }).status], 1, 0],
  ['POLST Yes-CPR with Selective is invalid (0)', polstValid('yes', 'selective'), 0, 0],
  ['hospice benefit period 3 length (days)', benefitPeriodDays(3), 60, 0],
  ['hospice days through period 3 (90+90+60)', daysThroughPeriod(3), 240, 0],
  ['face-to-face needed before period 3 (1 = yes)', faceToFaceRequired(3), 1, 0],
  ['double effect: euthanasia passes 1 of 4', dePasses('euthanasia'), 1, 0],
  ['MAID: Oregon nonresident, otherwise eligible (1 = ok)', maidCheck(maidPt, MAID.find((j) => j.id === 'OR')).ok ? 1 : 0, 1, 0],
  ['MAID: New York nonresident (0 = not eligible)', maidCheck(maidPt, MAID.find((j) => j.id === 'NY')).ok ? 1 : 0, 0, 0],
  ['MAID jurisdictions (13 states + DC)', MAID.length, 14, 0],
  ['time-limited trial: day 7 of 7, 0 of 3 met (1 = transition)', tltDecision(0, 3, 7, 7) === 'transition' ? 1 : 0, 1, 0],
];
