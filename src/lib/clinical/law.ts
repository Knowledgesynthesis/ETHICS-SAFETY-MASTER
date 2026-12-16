// Pure rule engines for the law domain: HIPAA disclosures, Safe Harbor, deadline clocks,
// reporting duties, duty to protect, EMTALA, restraint orders and malpractice elements.
// No React. Every rule cites the regulation or case it encodes (see src/content/domains/law.ts).
import type { SelfTest } from './selftest';

/* ═════════════ 1. HIPAA disclosure engine */
export type Requester =
  | 'patient' | 'family-bedside' | 'family-phone' | 'clinician' | 'insurer' | 'employer'
  | 'police' | 'public-health' | 'court-order' | 'subpoena' | 'researcher' | 'media';
export type InfoKind = 'lab' | 'psychotherapy' | 'sud' | 'full';
export type Ctx = 'capable' | 'absent' | 'incapacitated' | 'emergency' | 'threat';
export type Level = 'required' | 'permitted' | 'conditional' | 'authorization' | 'not-allowed';
/** Nodes of the disclosure flowchart, in drawing order. */
export type FlowNode = 'who' | 'special' | 'patient' | 'tpo' | 'agree' | 'public' | 'auth';

export interface HipaaVerdict {
  level: Level;
  title: string;
  cfr: string[];
  conditions: string[];
  why: string;
  path: FlowNode[];
  src: string[];
}

export const LEVEL_LABEL: Record<Level, string> = {
  required: 'Required',
  permitted: 'Permitted',
  conditional: 'Permitted with conditions',
  authorization: 'Needs authorization',
  'not-allowed': 'Not allowed',
};

/** Recipients who could plausibly prevent or lessen a threat (164.512(j)). */
const CAN_PREVENT: Requester[] = ['family-bedside', 'family-phone', 'police', 'clinician'];

const V = (level: Level, title: string, cfr: string[], conditions: string[], why: string, path: FlowNode[], src: string[]): HipaaVerdict => ({ level, title, cfr, conditions, why, path, src });

export function hipaaVerdict(r: Requester, info: InfoKind, ctx: Ctx): HipaaVerdict {
  // Part 2 SUD records: the stricter federal law runs first.
  if (info === 'sud') return sudVerdict(r, ctx);

  // The patient: the right of access.
  if (r === 'patient') {
    if (info === 'psychotherapy') {
      return V('permitted', 'Permitted, not required', ['45 CFR 164.524(a)(1)(i)'], ['Psychotherapy notes are excluded from the right of access, so the clinician may share them but need not.', 'The rest of the mental health record (medications, diagnoses, test results, plan) stays inside the right of access.'], 'Psychotherapy notes kept separate from the record are carved out of the right of access.', ['who', 'special', 'patient'], ['lw-164-524', 'lw-164-501']);
    }
    const rep = ctx === 'incapacitated';
    return V('required', rep ? 'Required (to the personal representative)' : 'Required', ['45 CFR 164.502(a)(2)(i)', '45 CFR 164.524'], [
      rep ? 'An incapacitated patient acts through a personal representative, who is treated as the individual (164.502(g)).' : 'Act within 30 days, with one 30-day extension (written notice within the first 30).',
      'From Jul 19, 2027 (compliance date of the Nov 19, 2026 final rule): no later than 15 calendar days, one 30-day extension.',
      'Fee: reasonable and cost-based only. A safety denial needs a licensed professional\'s judgment that access is reasonably likely to endanger life or physical safety.',
    ], 'Disclosure to the individual is one of only two disclosures HIPAA requires (the other is to HHS).', ['who', 'patient'], ['lw-164-502', 'lw-164-524', 'lw-fr-2026-privacy']);
  }

  // Psychotherapy notes for anyone else.
  if (info === 'psychotherapy') {
    if (ctx === 'threat' && CAN_PREVENT.includes(r)) {
      return V('conditional', 'Permitted only to avert the threat', ['45 CFR 164.508(a)(2)(ii)', '45 CFR 164.512(j)'], ['Good-faith belief the disclosure is necessary to prevent or lessen a serious and imminent threat.', 'Disclose to someone reasonably able to prevent it, including the target.', 'Share only what averts the threat; the rest of the notes stay closed.'], 'The psychotherapy-note authorization rule has a short list of exceptions, and 164.512(j) is one of them.', ['who', 'special', 'public'], ['lw-164-508', 'lw-164-512']);
    }
    return V('authorization', 'Needs the patient\'s authorization', ['45 CFR 164.508(a)(2)'], ['Treatment, payment and operations do not unlock psychotherapy notes; only the originating clinician may use them for treatment.', 'Exceptions: the covered entity\'s training programs and legal defense, HHS, oversight of the originator, coroners and medical examiners, and 164.512(j) threats.'], 'Psychotherapy notes need a specific authorization even when the rest of the record could flow for TPO.', ['who', 'special', 'auth'], ['lw-164-508']);
  }

  // Serious and imminent threat, to people able to prevent it.
  if (ctx === 'threat' && CAN_PREVENT.includes(r)) {
    return V('permitted', 'Permitted: serious threat exception', ['45 CFR 164.512(j)(1)(i)'], ['Good-faith belief that disclosure is necessary to prevent or lessen a serious and imminent threat to a person or the public.', 'Recipient must be reasonably able to prevent or lessen the threat (police, the target, family who can intervene).', 'Consistent with state law and ethics: a state duty-to-protect statute may make action mandatory.'], 'HIPAA permits, and state law may require, disclosure to avert serious and imminent harm.', ['who', 'special', 'public'], ['lw-164-512', 'lw-ncsl-dtw']);
  }

  switch (r) {
    case 'clinician':
      return V('permitted', 'Permitted: treatment', ['45 CFR 164.502(a)(1)(ii)', '45 CFR 164.502(b)(2)(i)'], ['No patient signature needed for treatment.', 'Minimum necessary does not apply to disclosures to a provider for treatment.'], 'Treatment, payment and health care operations (TPO) flow without authorization.', ['who', 'special', 'tpo'], ['lw-164-502']);
    case 'insurer':
      return V('permitted', 'Permitted: payment', ['45 CFR 164.502(a)(1)(ii)', '45 CFR 164.502(b)'], ['The patient\'s own health plan, for payment of this care.', 'Minimum necessary applies: send what the claim needs, not the whole chart.', 'A life, disability or long-term care insurer is a third party: it needs the patient\'s authorization.'], 'Payment is part of TPO; minimum necessary still limits what you send.', ['who', 'special', 'tpo'], ['lw-164-502']);
    case 'family-bedside':
    case 'family-phone': {
      const phone = r === 'family-phone';
      if (ctx === 'capable') {
        return V('conditional', 'Permitted if the patient agrees or does not object', ['45 CFR 164.510(b)(2)'], ['Ask the patient, or give a chance to object, or reasonably infer no objection from the circumstances.', 'Share only what is directly relevant to that person\'s involvement in care or payment.', phone ? 'On the phone, ask the patient first when the patient is reachable, and confirm who is calling.' : 'A patient who lets family stay in the room while you talk usually supports an inference of agreement.'], 'A capable patient controls disclosure to family; HIPAA does not require a written form.', ['who', 'special', 'agree'], ['lw-164-510']);
      }
      return V('conditional', 'Permitted if in the patient\'s best interests', ['45 CFR 164.510(b)(3)'], ['Use professional judgment that disclosure is in the patient\'s best interests.', 'Share only what is directly relevant to the person\'s involvement, or what is needed to notify family of location, general condition or death.', 'Honor any objection the patient voiced earlier.', phone ? 'By phone, confirm the caller\'s identity and role before sharing.' : 'Re-ask the patient once capacity returns.'], 'When the patient is absent, incapacitated or in an emergency, the clinician decides on best interests.', ['who', 'special', 'agree'], ['lw-164-510']);
    }
    case 'employer':
      return V('authorization', 'Needs the patient\'s authorization', ['45 CFR 164.508(a)(1)'], ['Employers are not covered entities and not part of TPO.', 'Narrow exception: a provider who examines an employee at the employer\'s request for workplace surveillance or a work-related injury may report those findings, with written notice to the employee (164.512(b)(1)(v)).', 'Workers\' compensation disclosures follow state law (164.512(l)).'], 'No exception covers a general employer request.', ['who', 'special', 'tpo', 'agree', 'public', 'auth'], ['lw-164-508', 'lw-164-512']);
    case 'police':
      if (ctx === 'emergency' || ctx === 'incapacitated') {
        return V('conditional', 'Permitted only through a 164.512(f) pathway', ['45 CFR 164.512(f)(1)-(3)'], ['Warrant, court order or grand jury subpoena: disclose what it covers.', 'Locating a suspect or missing person: limited fields only (name, address, birth date and place, SSN, ABO/Rh, injury type, treatment dates, physical description); never DNA, dental or tissue analysis.', 'Crime victim who cannot agree: the official must state the information is needed, will not be used against the victim, and waiting would harm an immediate activity; you must judge it in the victim\'s best interest.'], 'Police are not owed records by asking; each disclosure needs one of the 512(f) pathways or the patient\'s agreement.', ['who', 'special', 'tpo', 'agree', 'public'], ['lw-164-512']);
      }
      return V(info === 'full' ? 'not-allowed' : 'conditional', info === 'full' ? 'Not allowed as asked' : 'Permitted only with legal process or agreement', ['45 CFR 164.512(f)'], ['Ask the capable patient: a crime victim\'s agreement unlocks disclosure.', 'Otherwise require a warrant, court order, grand jury subpoena or a qualifying administrative request.', 'State wound-reporting laws may require a report: report what the law lists, not the chart.', 'A blood draw for police (for example, alcohol) needs consent, a warrant or true exigency (Missouri v. McNeely).'], info === 'full' ? 'A verbal request from police does not unlock a full record; nothing in 164.512(f) covers it.' : 'HIPAA permits law-enforcement disclosures only through the specific 512(f) doors.', ['who', 'special', 'tpo', 'agree', 'public'], ['lw-164-512', 'lw-mcneely']);
    case 'public-health':
      return V('required', 'Required by state law; HIPAA permits it', ['45 CFR 164.512(a)', '45 CFR 164.512(b)'], ['Reportable conditions go to the health department with identifiers; no consent needed.', 'Report what the state list asks for, the way it asks.', 'Health departments send de-identified case data to CDC.'], 'Public health reporting is a 164.512 public-interest disclosure, and state law makes it mandatory.', ['who', 'special', 'tpo', 'agree', 'public'], ['lw-164-512', 'lw-cdc-nndss']);
    case 'court-order':
      return V('required', 'Required: comply with the order', ['45 CFR 164.512(e)(1)(i)'], ['Disclose only the PHI the order expressly authorizes.', 'A court order signed by a judge differs from a subpoena issued by a clerk or an attorney.'], 'A court order is legal process that compels disclosure of exactly what it lists.', ['who', 'special', 'tpo', 'agree', 'public'], ['lw-164-512']);
    case 'subpoena':
      return V('conditional', 'Permitted only with assurances', ['45 CFR 164.512(e)(1)(ii)'], ['Satisfactory assurance that the patient was notified and had a chance to object, or', 'satisfactory assurance of a qualified protective order, or', 'the patient\'s authorization.'], 'A subpoena without a court order does not by itself unlock PHI.', ['who', 'special', 'tpo', 'agree', 'public'], ['lw-164-512']);
    case 'researcher':
      return V('authorization', 'Needs authorization (or a waiver or de-identified data)', ['45 CFR 164.508', '45 CFR 164.512(i)', '45 CFR 164.514(b)'], ['Alternatives: IRB or privacy board waiver of authorization; de-identified data (Safe Harbor or expert determination); a limited data set under a data use agreement.'], 'Research is not TPO, so it needs authorization unless a research pathway applies.', ['who', 'special', 'tpo', 'agree', 'public', 'auth'], ['lw-164-508', 'lw-164-512', 'lw-164-514']);
    case 'media':
      return V('authorization', 'Needs authorization (directory facts aside)', ['45 CFR 164.510(a)', '45 CFR 164.508'], ['Facility directory: to someone who asks by name, you may confirm the patient is here and give the general condition in general terms, unless the patient opted out.', 'Anything more (diagnosis, results, cause of injury) needs the patient\'s written authorization.'], 'The media are never part of TPO; only the directory pathway exists.', ['who', 'special', 'tpo', 'agree', 'auth'], ['lw-164-510', 'lw-164-508']);
  }
  return V('not-allowed', 'Not allowed', [], [], 'No pathway applies.', ['who'], ['lw-164-502']);
}

function sudVerdict(r: Requester, ctx: Ctx): HipaaVerdict {
  const base: FlowNode[] = ['who', 'special'];
  if (r === 'patient') return V('required', 'Required: patient access', ['42 CFR 2.23', '45 CFR 164.524'], ['Part 2 needs no consent for the patient\'s own access.', 'What the patient obtains still cannot be used to bring criminal charges against them.'], 'Part 2 never blocks patients from their own records.', [...base, 'patient'], ['lw-2-23', 'lw-164-524']);
  if (r === 'clinician' && ctx === 'emergency') return V('conditional', 'Permitted: bona fide medical emergency', ['42 CFR 2.51'], ['Only to medical personnel, only what the emergency needs, and only when prior consent cannot be obtained.', 'Document right away: recipient and facility, discloser, date and time, nature of the emergency.'], 'Part 2 has its own narrow emergency door for treating clinicians.', [...base, 'public'], ['lw-2-51']);
  if (r === 'clinician' || r === 'insurer') return V('conditional', 'Permitted with Part 2 consent (one TPO consent suffices)', ['42 CFR 2.33'], ['Since the 2024 rule, one written consent can cover all future treatment, payment and operations.', 'A covered entity that receives records under that consent may redisclose them under HIPAA, but never for proceedings against the patient.', 'SUD counseling notes need their own consent.'], 'Part 2 is stricter than HIPAA: no consent on file means no TPO flow.', [...base, 'tpo', 'auth'], ['lw-part2-fs', 'lw-2-33']);
  if (r === 'public-health') return V('conditional', 'Permitted only if de-identified', ['42 CFR 2.54'], ['Part 2 records may go to a public health authority without consent only if de-identified under 45 CFR 164.514(b).', 'Report the reportable infection itself from the general record, as state law requires.'], 'Part 2 adds a de-identification condition that HIPAA\'s public health rule lacks.', [...base, 'public'], ['lw-2-54', 'lw-164-514']);
  if (r === 'court-order') return V('conditional', 'Only a court order that meets Part 2', ['42 CFR 2.33', '42 CFR part 2, subpart E'], ['An ordinary court order is not enough; the order must meet Part 2\'s own requirements.', 'Use against the patient in civil, criminal, administrative or legislative proceedings needs specific consent or such an order.'], 'Part 2 shields SUD records from being used against the patient.', [...base, 'public'], ['lw-2-33', 'lw-part2-fs']);
  if (r === 'subpoena' || r === 'police') return V('not-allowed', 'Not allowed without consent or a Part 2 court order', ['42 CFR 2.33'], ['A subpoena or police request alone does not unlock Part 2 records.', 'Records may not be used against the patient without specific consent or a Part 2 court order.'], 'Part 2 protects people in SUD treatment from having their records used against them.', [...base, 'public', 'auth'], ['lw-2-33', 'lw-part2-fs']);
  if (ctx === 'threat' && CAN_PREVENT.includes(r)) return V('conditional', 'Warn without exposing Part 2 records', ['45 CFR 164.512(j)', '42 CFR 2.33'], ['Warn or call police using what you know apart from the Part 2 record (the threat itself).', 'Release Part 2 records only with consent or a Part 2 court order.'], 'You can act on a threat; the SUD program record stays behind its own wall.', [...base, 'public'], ['lw-164-512', 'lw-2-33']);
  return V('authorization', 'Needs written Part 2 consent', ['42 CFR 2.33'], ['HIPAA\'s family rule (164.510) does not open Part 2 records.', 'Get the patient\'s written consent naming the recipient.'], 'Part 2 records leave the program only with consent or a listed Part 2 exception.', [...base, 'auth'], ['lw-2-33', 'lw-part2-fs']);
}

/* ═════════════ 2. Safe Harbor: the 18 identifier types (164.514(b)(2)(i)(A)-(R)) */
export const SAFE_HARBOR: { k: string; label: string }[] = [
  { k: 'A', label: 'Names (patient, relatives, employers, household members)' },
  { k: 'B', label: 'Geography smaller than a state (street, city, county, ZIP); first 3 ZIP digits may stay only if that area has >20,000 people' },
  { k: 'C', label: 'All date elements except year (birth, admission, discharge, death) and all ages over 89' },
  { k: 'D', label: 'Telephone numbers' },
  { k: 'E', label: 'Fax numbers' },
  { k: 'F', label: 'Email addresses' },
  { k: 'G', label: 'Social Security numbers' },
  { k: 'H', label: 'Medical record numbers' },
  { k: 'I', label: 'Health plan beneficiary numbers' },
  { k: 'J', label: 'Account numbers' },
  { k: 'K', label: 'Certificate or license numbers' },
  { k: 'L', label: 'Vehicle identifiers and serial numbers, including license plates' },
  { k: 'M', label: 'Device identifiers and serial numbers' },
  { k: 'N', label: 'Web URLs' },
  { k: 'O', label: 'IP addresses' },
  { k: 'P', label: 'Biometric identifiers (finger and voice prints)' },
  { k: 'Q', label: 'Full-face photographs and comparable images' },
  { k: 'R', label: 'Any other unique identifying number, characteristic or code' },
];

/** May the first three ZIP digits stay? Only if that 3-digit area has more than 20,000 people. */
export function zip3Allowed(population: number) { return population > 20000; }
/** Must the age be removed (or grouped as 90 or older)? */
export function ageMustGo(age: number) { return age > 89; }

export interface Redaction { id: string; identifier: string | null }
/** Score redactions: hits (identifier removed), misses (identifier left), over (non-identifier removed). */
export function scoreRedactions(tokens: Redaction[], picked: Set<string>) {
  let hits = 0, misses = 0, over = 0, total = 0;
  for (const t of tokens) {
    if (t.identifier) { total++; if (picked.has(t.id)) hits++; else misses++; }
    else if (picked.has(t.id)) over++;
  }
  return { hits, misses, over, total, pass: misses === 0 && over === 0 };
}

/* ═════════════ 3. Clocks: right of access, breach notification */
const DAY = 86400000;
export const toUTC = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
export const isoOf = (t: number) => new Date(t).toISOString().slice(0, 10);
export const addDays = (iso: string, n: number) => isoOf(toUTC(iso) + n * DAY);
export const daysBetween = (a: string, b: string) => Math.round((toUTC(b) - toUTC(a)) / DAY);

/** Nov 19, 2026 final rule (91 FR 74848): effective Jan 19, 2027; compliance Jul 19, 2027. */
export const ACCESS_RULE = { published: '2026-11-19', effective: '2027-01-19', compliance: '2027-07-19' };

/** Days to act on an access request: 'new' = 15 calendar days, 'current' = 30; one 30-day extension either way. */
export function accessDays(rule: 'current' | 'new', extended: boolean) {
  return (rule === 'new' ? 15 : 30) + (extended ? 30 : 0);
}
/** Which timeline binds a request received on this date (entities must comply by the compliance date). */
export function accessRuleFor(requestIso: string): 'current' | 'new' {
  return toUTC(requestIso) >= toUTC(ACCESS_RULE.compliance) ? 'new' : 'current';
}
export function accessDeadline(requestIso: string, extended: boolean, rule = accessRuleFor(requestIso)) {
  return addDays(requestIso, accessDays(rule, extended));
}

export interface BreachPlan { individuals: string; hhs: string; hhsMode: 'with-individuals' | 'annual-log'; media: string | null }
/** 45 CFR 164.404-408: individuals ≤60 days after discovery; HHS at the same time if ≥500, else within 60 days after year end; media if >500 residents of one state. */
export function breachPlan(discoveryIso: string, affected: number, maxInOneState: number): BreachPlan {
  const individuals = addDays(discoveryIso, 60);
  const yearEnd = `${discoveryIso.slice(0, 4)}-12-31`;
  const big = affected >= 500;
  return {
    individuals,
    hhs: big ? individuals : addDays(yearEnd, 60),
    hhsMode: big ? 'with-individuals' : 'annual-log',
    media: maxInOneState > 500 ? individuals : null,
  };
}

/* ═════════════ 4. Restraint and seclusion (42 CFR 482.13(e)) */
export type RestraintKind = 'violent' | 'nonviolent';
/** Maximum length of each order or renewal, in hours, for violent or self-destructive behavior. */
export function restraintLimit(age: number) { return age >= 18 ? 4 : age >= 9 ? 2 : 1; }
export const RESTRAINT_CAP_H = 24;
export const FACE_TO_FACE_H = 1;
/** Order start times (hours) up to the 24-hour point, after which a practitioner must see the patient before a new order. */
export function renewalSchedule(age: number) {
  const step = restraintLimit(age);
  const out: number[] = [];
  for (let h = 0; h < RESTRAINT_CAP_H; h += step) out.push(h);
  return out;
}

/* ═════════════ 5. EMTALA pathway */
export type Arrival = 'ed' | 'lot' | 'inpatient' | 'offsite';
export interface EmtalaInput {
  arrival: Arrival;
  insuranceFirst: boolean;
  mseByQmp: boolean;
  emc: boolean;
  stabilized: boolean;
  transfer: boolean;
  certified: boolean;
  receivingAccepted: boolean;
  recordsSent: boolean;
  qualifiedTransport: boolean;
  specialtyRefused: boolean;
}
export interface EmtalaResult { applies: boolean; violations: string[]; ok: string[]; stage: number }

export function emtalaCheck(x: EmtalaInput): EmtalaResult {
  const v: string[] = [];
  const ok: string[] = [];
  if (x.arrival === 'offsite') return { applies: false, violations: [], ok: ['An off-campus clinic that is not a dedicated ED is not "hospital property", so the screening duty does not attach there. Call EMS for an emergency.'], stage: 0 };
  if (x.arrival === 'inpatient') return { applies: false, violations: [], ok: ['Good-faith inpatient admission ends EMTALA duties; hospital Conditions of Participation govern from here.'], stage: 0 };
  ok.push(x.arrival === 'lot' ? 'On campus (areas within 250 yards of the main buildings are campus): the person has "come to the emergency department".' : 'Arrived at a dedicated ED and requested care.');
  if (x.insuranceFirst) v.push('A payment or insurance inquiry delayed the screening exam (1395dd(h)).'); else ok.push('No delay to ask about payment.');
  if (!x.mseByQmp) v.push('No appropriate medical screening exam by a qualified medical person.'); else ok.push('Medical screening exam by a qualified medical person.');
  if (!x.emc) { ok.push('No emergency medical condition: EMTALA obligations end after the screening exam.'); return { applies: true, violations: v, ok, stage: 2 }; }
  if (x.stabilized && !x.transfer) { ok.push('Stabilized within the hospital\'s capability.'); return { applies: true, violations: v, ok, stage: 3 }; }
  if (x.transfer) {
    if (x.stabilized) ok.push('Patient stabilized before transfer, so the unstable-transfer rules do not apply.');
    else {
      if (!x.certified) v.push('Unstable transfer without a physician certification (or written patient request).'); else ok.push('Certification that benefits outweigh risks (or written request) signed.');
      if (!x.receivingAccepted) v.push('Receiving hospital did not agree to accept, or lacked space and staff.'); else ok.push('Receiving hospital accepted, with space and qualified staff.');
      if (!x.recordsSent) v.push('Medical records not sent with the patient.'); else ok.push('Records sent.');
      if (!x.qualifiedTransport) v.push('Transport without qualified personnel and equipment.'); else ok.push('Qualified personnel and equipment.');
    }
    if (x.specialtyRefused) v.push('A hospital with specialized capability and capacity refused an appropriate transfer (1395dd(g)).');
    return { applies: true, violations: v, ok, stage: 4 };
  }
  v.push('Emergency medical condition neither stabilized nor appropriately transferred.');
  return { applies: true, violations: v, ok, stage: 3 };
}

/* ═════════════ 6. Duty to protect */
export type Regime = 'mandatory' | 'permissive' | 'none';
/** NCSL table (updated Mar 16, 2022), tallied for the 50 states; Georgia is mixed. */
export const REGIME_COUNTS: Record<Regime | 'mixed', number> = { mandatory: 28, permissive: 18, none: 3, mixed: 1 };
export function protectDuty(serious: boolean, identifiable: boolean, regime: Regime) {
  const trigger = serious && identifiable;
  if (!trigger) return { trigger, duty: 'none' as const };
  return { trigger, duty: regime === 'mandatory' ? ('must-act' as const) : regime === 'permissive' ? ('may-act' as const) : ('judgment' as const) };
}

/* ═════════════ 7. Malpractice elements */
export type ClaimKind = 'negligence' | 'informed-consent' | 'res-ipsa';
export interface ElementSet { duty: boolean; breach: boolean; causation: boolean; damages: boolean }
/** All four elements must be proven; res ipsa lets the jury infer breach when its three conditions hold. */
export function claimViable(e: ElementSet, kind: ClaimKind = 'negligence', resIpsaMet = false) {
  const breach = e.breach || (kind === 'res-ipsa' && resIpsaMet);
  const missing = (['duty', 'breach', 'causation', 'damages'] as const).filter((k) => !(k === 'breach' ? breach : e[k]));
  return { viable: missing.length === 0, missing };
}

/* ═════════════ self-tests: hand-worked against the regulations */
const lvl = (l: Level) => ['required', 'permitted', 'conditional', 'authorization', 'not-allowed'].indexOf(l);
export const TESTS: SelfTest[] = [
  ['restraint order limit age 30 (h)', restraintLimit(30), 4, 0],
  ['restraint order limit age 18 (h)', restraintLimit(18), 4, 0],
  ['restraint order limit age 12 (h)', restraintLimit(12), 2, 0],
  ['restraint order limit age 9 (h)', restraintLimit(9), 2, 0],
  ['restraint order limit age 8 (h)', restraintLimit(8), 1, 0],
  ['restraint orders before 24-h reassessment, age 12', renewalSchedule(12).length, 12, 0],
  ['access deadline days, request 2026-12-01 (current rule, no extension)', daysBetween('2026-12-01', accessDeadline('2026-12-01', false)), 30, 0],
  ['access deadline days with extension, current rule', accessDays('current', true), 60, 0],
  ['access deadline days, request 2027-08-01 (new 15-day rule)', daysBetween('2027-08-01', accessDeadline('2027-08-01', false)), 15, 0],
  ['access deadline days, new rule plus 30-day extension', accessDays('new', true), 45, 0],
  ['breach: individual notice days after discovery', daysBetween('2026-03-10', breachPlan('2026-03-10', 300, 300).individuals), 60, 0],
  ['breach <500: HHS log due 60 days after Dec 31', daysBetween('2026-12-31', breachPlan('2026-03-10', 300, 300).hhs), 60, 0],
  ['breach exactly 500 in one state: media notice (1=yes)', breachPlan('2026-03-10', 500, 500).media ? 1 : 0, 0, 0],
  ['breach 501 in one state: media notice (1=yes)', breachPlan('2026-03-10', 501, 501).media ? 1 : 0, 1, 0],
  ['Safe Harbor: ZIP3 area of exactly 20,000 may stay (1=yes)', zip3Allowed(20000) ? 1 : 0, 0, 0],
  ['Safe Harbor: age 89 must go (1=yes)', ageMustGo(89) ? 1 : 0, 0, 0],
  ['Safe Harbor: age 90 must go (1=yes)', ageMustGo(90) ? 1 : 0, 1, 0],
  ['Safe Harbor identifier types', SAFE_HARBOR.length, 18, 0],
  ['HIPAA: patient asks for own labs = required (0)', lvl(hipaaVerdict('patient', 'lab', 'capable').level), 0, 0],
  ['HIPAA: treating clinician, full record = permitted (1)', lvl(hipaaVerdict('clinician', 'full', 'capable').level), 1, 0],
  ['HIPAA: family by phone, absent patient = conditional (2)', lvl(hipaaVerdict('family-phone', 'lab', 'absent').level), 2, 0],
  ['HIPAA: employer request = authorization (3)', lvl(hipaaVerdict('employer', 'lab', 'capable').level), 3, 0],
  ['HIPAA: subpoena for Part 2 SUD record = not allowed (4)', lvl(hipaaVerdict('subpoena', 'sud', 'capable').level), 4, 0],
  ['HIPAA: psychotherapy notes to insurer = authorization (3)', lvl(hipaaVerdict('insurer', 'psychotherapy', 'capable').level), 3, 0],
  ['EMTALA: unstable transfer without certification = 1 violation', emtalaCheck({ arrival: 'ed', insuranceFirst: false, mseByQmp: true, emc: true, stabilized: false, transfer: true, certified: false, receivingAccepted: true, recordsSent: true, qualifiedTransport: true, specialtyRefused: false }).violations.length, 1, 0],
  ['malpractice: no causation, missing element count', claimViable({ duty: true, breach: true, causation: false, damages: true }).missing.length, 1, 0],
  ['res ipsa supplies breach (viable=1)', claimViable({ duty: true, breach: false, causation: true, damages: true }, 'res-ipsa', true).viable ? 1 : 0, 1, 0],
];
