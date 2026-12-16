import { useState } from 'react';
import { Frame, Stat } from '../Frame';
import { Segmented, Toggle, Verdict, type Tone } from '@/components/ui/Controls';
import { Button } from '@/components/ui/Button';
import { Cite } from '@/components/ui/Cite';
import { cn } from '@/lib/utils';
import { protectDuty, REGIME_COUNTS, type Regime } from '@/lib/clinical/law';
import { Presets, Tick } from './ui';

/* ═════════════ 1. Report router */
type Dest = 'cps' | 'aps' | 'police' | 'health' | 'dmv' | 'victim' | 'none' | 'hold';
const DESTS: { v: Dest; l: string }[] = [
  { v: 'cps', l: 'Child protective services' },
  { v: 'aps', l: 'Adult Protective Services' },
  { v: 'police', l: 'Police, as the statute lists' },
  { v: 'health', l: 'Health department' },
  { v: 'dmv', l: 'Motor vehicle agency' },
  { v: 'victim', l: 'The person threatened, and police' },
  { v: 'hold', l: 'Emergency psychiatric evaluation' },
  { v: 'none', l: 'No report: counsel, document' },
];
interface Vignette { title: string; text: string; dest: Dest; consent: boolean; scope: 'federal' | 'state' | 'both' | 'ethics'; varies: boolean; points: string[]; src: string[] }
const VIGNETTES: Vignette[] = [
  { title: 'Infant fracture', text: 'A 4-month-old who cannot roll has a femur corner fracture; the parent says she rolled off the couch.', dest: 'cps', consent: false, scope: 'both', varies: true, points: ['Reasonable suspicion is enough; proof is the agency’s job.', 'Physicians must report in every state.', 'CAPTA requires good-faith immunity.'], src: ['lw-cwig', 'lw-capta'] },
  { title: 'Capable adult, bruised arm', text: 'A 29-year-old says her boyfriend grabbed her. No weapon injury. She declines police. Your state has no DV reporting law.', dest: 'none', consent: true, scope: 'ethics', varies: true, points: ['A capable adult victim decides whether police are told when no statute requires it.', 'Screen, document, assess danger, safety-plan and give resources.', 'Some states do require reports of certain injuries: check yours.'], src: ['lw-ama-810', 'lw-houry'] },
  { title: 'Gunshot wound', text: 'A 22-year-old has a gunshot wound to the calf and asks you to tell no one. Your state requires gunshot wound reports.', dest: 'police', consent: false, scope: 'state', varies: true, points: ['HIPAA permits disclosures required by law (164.512(a), (f)(1)).', 'Report what the statute lists, not the chart.'], src: ['lw-houry', 'lw-164-512'] },
  { title: 'Secondary syphilis', text: 'A 31-year-old with secondary syphilis refuses to tell partners and asks you not to report.', dest: 'health', consent: false, scope: 'state', varies: true, points: ['State law requires the case report with identifiers.', 'Health department partner services notify partners without naming her.'], src: ['lw-cdc-nndss', 'lw-cdc-partner'] },
  { title: 'Older adult, controlling son', text: 'An 81-year-old with mild cognitive impairment has arm bruises and missed refills; her son answers for her. Your state mandates reports.', dest: 'aps', consent: false, scope: 'state', varies: true, points: ['Every state except New York has mandated reporters.', 'Tell the patient about the report unless that risks serious harm; never inform the suspected abuser (164.512(c)).'], src: ['lw-ncea', 'lw-164-512'] },
  { title: 'Seizure, van driver', text: 'A 58-year-old had a seizure 3 weeks ago and drives a delivery van. Your state permits but does not require physician reports.', dest: 'none', consent: false, scope: 'state', varies: true, points: ['Counsel first: risk, the state’s seizure-free interval (about 3 to 12 months), and that you may report.', 'Report to the licensing agency if he keeps driving and the risk is clear (AMA 8.2).', '6 states mandate physician reports (2022).'], src: ['lw-ama-82', 'lw-tran2024', 'lw-krumholz'] },
  { title: 'Named target, rifle at home', text: 'A patient says he will shoot his former partner tomorrow, knows her schedule and has a rifle. Your state has a mandatory duty to protect.', dest: 'victim', consent: false, scope: 'state', varies: true, points: ['Serious threat plus identifiable victim triggers the duty.', 'Warn the victim, notify police, seek hospitalization; document.', 'HIPAA 164.512(j) permits it without authorization.'], src: ['lw-tarasoff76', 'lw-ncsl-dtw', 'lw-164-512'] },
  { title: '16-year-old, paid “dates”', text: 'A 16-year-old with PID says a 26-year-old arranges hotel dates with men who pay him.', dest: 'cps', consent: false, scope: 'both', varies: true, points: ['Under 18 in commercial sex is severe trafficking regardless of force (22 USC 7102).', 'CAPTA treats an identified child trafficking victim as a victim of child abuse.', 'Minor-consent laws for STI care do not override abuse reporting.'], src: ['lw-7102', 'lw-5106g'] },
  { title: 'Newborn with withdrawal', text: 'A term newborn has neonatal opioid withdrawal after prenatal opioid use.', dest: 'cps', consent: false, scope: 'both', varies: true, points: ['CAPTA requires states to have providers notify CPS about substance-affected infants and to develop a plan of safe care.', 'The notification is not by itself a finding of abuse or a criminal referral.'], src: ['lw-capta'] },
  { title: 'Suicidal, wants to leave', text: 'A patient with a plan and means to kill himself tonight demands to leave the ED.', dest: 'hold', consent: false, scope: 'state', varies: true, points: ['This is not a report; it is an emergency hold under state law.', 'HIPAA permits telling people able to prevent imminent harm (164.512(j)).'], src: ['lw-hedman', 'lw-164-512'] },
  { title: 'Active TB', text: 'A 40-year-old has sputum smear-positive pulmonary tuberculosis.', dest: 'health', consent: false, scope: 'state', varies: true, points: ['TB disease is reportable under state law; whether latent infection is reportable varies by state.', 'Identifiers go to the health department; CDC gets de-identified data.'], src: ['lw-cdc-nndss'] },
  { title: 'Employer asks why', text: 'A patient’s employer calls to ask why he missed three shifts.', dest: 'none', consent: true, scope: 'federal', varies: false, points: ['Employers are not part of treatment, payment or operations.', 'Disclose only with the patient’s authorization.'], src: ['lw-164-508'] },
];
const SCOPE_LABEL = { federal: 'Federal rule', state: 'State law decides', both: 'Federal floor, state law', ethics: 'Ethics guidance' } as const;

export function ReportRouter() {
  const [i, setI] = useState(0);
  const [dest, setDest] = useState<Dest | null>(null);
  const [consent, setConsent] = useState<boolean | null>(null);
  const [shown, setShown] = useState(false);
  const [score, setScore] = useState({ right: 0, done: 0 });
  const v = VIGNETTES[i];
  const ok = dest === v.dest && consent === v.consent;
  const reveal = () => { setShown(true); setScore((s) => ({ right: s.right + (ok ? 1 : 0), done: s.done + 1 })); };
  const next = () => { setI((i + 1) % VIGNETTES.length); setDest(null); setConsent(null); setShown(false); };
  return (
    <Frame id="report-router" title="Report router" sub="For each case, choose who gets notified and whether the patient must agree. Then see why." src={['lw-cwig', 'lw-ncea', 'lw-cdc-nndss', 'lw-164-512']}>
      <div className="space-y-3">
        <div className="flex flex-wrap gap-1" role="tablist" aria-label="Cases">
          {VIGNETTES.map((x, k) => (
            <button key={x.title} type="button" role="tab" aria-selected={k === i} onClick={() => { setI(k); setDest(null); setConsent(null); setShown(false); }}
              className={cn('h-7 min-w-7 rounded-md border px-2 text-xs', k === i ? 'border-primary bg-primary/10 font-semibold' : 'hover:bg-muted')}>{k + 1}</button>
          ))}
        </div>
        <div className="rounded-xl border bg-muted/30 p-3">
          <div className="text-sm font-semibold">{v.title}</div>
          <p className="text-sm">{v.text}</p>
        </div>
        <div>
          <div className="mb-1 text-sm font-medium">Who gets notified?</div>
          <div className="grid gap-1 sm:grid-cols-2">
            {DESTS.map((d) => (
              <button key={d.v} type="button" disabled={shown} onClick={() => setDest(d.v)} aria-pressed={dest === d.v}
                className={cn('rounded-lg border px-2 py-1.5 text-left text-sm transition',
                  dest === d.v ? 'border-primary bg-primary/10' : 'hover:bg-muted',
                  shown && d.v === v.dest && 'border-emerald-500 bg-emerald-500/15',
                  shown && dest === d.v && d.v !== v.dest && 'border-rose-500 bg-rose-500/10')}>{d.l}</button>
            ))}
          </div>
        </div>
        <div>
          <div className="mb-1 text-sm font-medium">Must the patient agree first?</div>
          <div className="flex gap-1" role="radiogroup" aria-label="Must the patient agree first?">
            {[true, false].map((b) => (
              <button key={String(b)} type="button" role="radio" aria-checked={consent === b} disabled={shown} onClick={() => setConsent(b)}
                className={cn('flex-1 rounded-lg border px-2 py-1.5 text-sm transition', consent === b ? 'border-primary bg-primary/10 font-medium' : 'hover:bg-muted')}>{b ? 'Yes' : 'No'}</button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button disabled={dest === null || consent === null || shown} onClick={reveal}>Check</Button>
          <Button variant="outline" onClick={next}>Next case</Button>
        </div>
        {shown && (
          <Verdict tone={ok ? 'ok' : 'stop'} title={ok ? 'Correct' : `Answer: ${DESTS.find((d) => d.v === v.dest)?.l}; consent ${v.consent ? 'needed' : 'not needed'}`}>
            <div className="mb-1 flex flex-wrap gap-1 text-xs">
              <span className="rounded bg-background/60 px-1.5 py-0.5">{SCOPE_LABEL[v.scope]}</span>
              {v.varies && <span className="rounded bg-background/60 px-1.5 py-0.5">Varies by state</span>}
            </div>
            <ul className="list-disc space-y-0.5 pl-5">{v.points.map((p) => <li key={p}>{p}</li>)}</ul>
            <div className="mt-1"><Cite ids={v.src} /></div>
          </Verdict>
        )}
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Correct" value={`${score.right}/${score.done}`} />
          <Stat label="Case" value={`${i + 1} of ${VIGNETTES.length}`} />
        </div>
      </div>
    </Frame>
  );
}

/* ═════════════ 2. Duty-to-protect walker */
const ACTIONS = [
  { k: 'warn', l: 'Warn the person threatened', discharges: true },
  { k: 'police', l: 'Notify police', discharges: true },
  { k: 'hosp', l: 'Start emergency evaluation or hospitalization', discharges: true },
  { k: 'treat', l: 'Intensify treatment, remove means, see sooner', discharges: false },
] as const;
const DOCS = ['His exact words', 'Risk factors you weighed (plan, means, history)', 'Who you told, when and what', 'Why you chose these actions'];
const TARASOFF_PRESETS: { label: string; v: [boolean, boolean, Regime] }[] = [
  { label: 'Named ex-partner, rifle', v: [true, true, 'mandatory'] },
  { label: 'Vague anger at a company', v: [false, false, 'mandatory'] },
  { label: 'Serious threat, no target named', v: [true, false, 'permissive'] },
  { label: 'Named supervisor, permissive state', v: [true, true, 'permissive'] },
  { label: 'Named neighbor, no-duty state', v: [true, true, 'none'] },
];

function RegimeBar() {
  const items: { k: keyof typeof REGIME_COUNTS; l: string; hue: number }[] = [
    { k: 'mandatory', l: 'Mandatory', hue: 0 }, { k: 'permissive', l: 'Permissive', hue: 38 }, { k: 'none', l: 'No duty', hue: 210 }, { k: 'mixed', l: 'Mixed', hue: 280 },
  ];
  let x = 0;
  const W = 500, total = 50;
  return (
    <svg viewBox={`0 0 ${W} 46`} className="h-auto w-full" role="img" aria-label="States by duty-to-protect regime: 28 mandatory, 18 permissive, 3 no duty, 1 mixed (NCSL, Mar 2022)">
      {items.map((it) => {
        const w = (REGIME_COUNTS[it.k] / total) * W;
        const g = (
          <g key={it.k}>
            <rect x={x} y={4} width={w} height={20} fill={`hsl(${it.hue} 70% 50%)`} opacity={0.75} />
            {w > 30 && <text x={x + w / 2} y={18} textAnchor="middle" fontSize={11} fill="white" fontWeight={600}>{REGIME_COUNTS[it.k]}</text>}
            <text x={x + w / 2} y={40} textAnchor="middle" fontSize={10} fill="currentColor">{w > 30 ? it.l : `${it.l} ${REGIME_COUNTS[it.k]}`}</text>
          </g>
        );
        x += w;
        return g;
      })}
    </svg>
  );
}

export function TarasoffWalker() {
  const [serious, setSerious] = useState(true);
  const [ident, setIdent] = useState(true);
  const [regime, setRegime] = useState<Regime>('mandatory');
  const [done, setDone] = useState<string[]>([]);
  const [docs, setDocs] = useState<string[]>([]);
  const d = protectDuty(serious, ident, regime);
  const discharged = ACTIONS.some((a) => a.discharges && done.includes(a.k));
  const tog = (arr: string[], k: string) => (arr.includes(k) ? arr.filter((x) => x !== k) : [...arr, k]);
  let tone: Tone = 'info';
  let title = '';
  let body = '';
  if (d.duty === 'none') { tone = 'info'; title = 'No duty to protect triggered'; body = serious ? 'No reasonably identifiable victim. Assess further, intensify treatment and safety-plan; disclosure is not justified yet.' : 'Not a serious threat of physical violence. Explore the statement, assess risk and adjust treatment; do not breach confidentiality.'; }
  else if (d.duty === 'must-act') { tone = discharged ? 'ok' : 'stop'; title = discharged ? 'Duty discharged by your actions' : 'You must act'; body = 'Mandatory states define the actions that discharge the duty, usually warning the victim, notifying police or starting hospitalization. Intensifying treatment alone may not be enough.'; }
  else if (d.duty === 'may-act') { tone = 'warn'; title = 'You may disclose; judgment decides'; body = 'Permissive states protect a good-faith disclosure but do not require one. HIPAA 164.512(j) permits it. Most clinicians act when the threat is serious and specific.'; }
  else { tone = 'warn'; title = 'No statutory duty; ethics and HIPAA still allow action'; body = 'Maine, North Carolina and North Dakota have no statute. Courts may still find a common-law duty, and HIPAA permits disclosure to avert a serious and imminent threat.'; }
  return (
    <Frame id="tarasoff-walker" title="Duty-to-protect walker" sub="Tarasoff II (1976) set a duty to protect, not just to warn. State law decides whether acting is mandatory." src={['lw-tarasoff76', 'lw-ncsl-dtw', 'lw-164-512']}>
      <div className="space-y-3">
        <Presets items={TARASOFF_PRESETS} onPick={([a, b, c]) => { setSerious(a); setIdent(b); setRegime(c); setDone([]); }} />
        <div className="grid gap-2 sm:grid-cols-2">
          <Toggle label="Serious threat of physical violence" hint="Intent, plan, means, history" on={serious} onChange={setSerious} />
          <Toggle label="Reasonably identifiable victim" hint="A named or clearly identifiable person" on={ident} onChange={setIdent} />
        </div>
        <Segmented label="Your state’s regime" value={regime} onChange={setRegime} options={[{ v: 'mandatory', l: 'Mandatory' }, { v: 'permissive', l: 'Permissive' }, { v: 'none', l: 'No statute' }]} />
        <div>
          <div className="text-xs text-muted-foreground">States by regime (NCSL table, updated Mar 2022; self-tallied; Georgia mixed)</div>
          <RegimeBar />
        </div>
        <Verdict tone={tone} title={title}>{body}</Verdict>
        {d.trigger && (
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1">
              <div className="text-sm font-medium">Actions</div>
              {ACTIONS.map((a) => <Tick key={a.k} on={done.includes(a.k)} onClick={() => setDone(tog(done, a.k))} label={a.l} hint={a.discharges ? 'Usually named in statutes' : 'Good care, rarely enough alone'} />)}
              <p className="text-xs text-muted-foreground">Disclose only what averts the threat.</p>
            </div>
            <div className="space-y-1">
              <div className="text-sm font-medium">Document ({docs.length}/{DOCS.length})</div>
              {DOCS.map((k) => <Tick key={k} on={docs.includes(k)} onClick={() => setDocs(tog(docs, k))} label={k} />)}
            </div>
          </div>
        )}
      </div>
    </Frame>
  );
}
