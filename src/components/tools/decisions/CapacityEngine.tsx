import { useMemo, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { Frame, Stat } from '../Frame';
import { Slider, Verdict, type Tone } from '@/components/ui/Controls';
import { Button } from '@/components/ui/Button';
import { Cite } from '@/components/ui/Cite';
import { cn } from '@/lib/utils';
import { ABILITIES, capacityVerdict, draneTier, requiredAbilities, type Ability, type Rating, type Ratings } from '@/lib/clinical/decisions';
import { Label, Presets } from './ui';

const HUE = 280;
type PId = 'nwosu' | 'delgado' | 'haddad' | 'reyes' | 'brooks' | 'tanaka';
interface Patient {
  id: PId; label: string; who: string; decision: string; risk: number; riskWhy: string;
  says: Record<Ability, string>; key: Ratings; keyWhy: Record<Ability, string>;
  causes: string[]; urgent: string;
}
const PATIENTS: Patient[] = [
  {
    id: 'nwosu', label: 'Refusing toe amputation', who: 'Chidi Nwosu, 67, diabetes, gangrenous great toe', decision: 'Refuse toe amputation (risk: spreading infection, later leg amputation)', risk: 75, riskWhy: 'Refusing effective, limb-saving surgery',
    says: {
      choice: '"No surgery. I\'ve decided, and I said the same thing yesterday."',
      understand: '"The toe is dead tissue. Without surgery the infection can spread up the leg and I could lose the leg or get septic."',
      appreciate: '"I know this could happen to me. I might lose the leg. I\'m not pretending it\'s fine."',
      reason: '"My brother died after an operation. I\'d rather take antibiotics and the risk than go under. If it spreads, I\'ll reconsider."',
    },
    key: { choice: 2, understand: 2, appreciate: 2, reason: 2 },
    keyWhy: { choice: 'Clear and stable over two days.', understand: 'Restates the condition and risks accurately.', appreciate: 'Applies the risk to himself.', reason: 'Weighs options from his own values and names a threshold to reconsider.' },
    causes: [], urgent: 'Not an emergency today.',
  },
  {
    id: 'delgado', label: 'Delirious, refusing antibiotics', who: 'Rosa Delgado, 82, pneumonia, confused at night', decision: 'Refuse IV antibiotics for pneumonia', risk: 80, riskWhy: 'Refusing effective, life-saving treatment',
    says: {
      choice: '"No, no... maybe. Take it out. Wait, what is that?"',
      understand: '"I don\'t have pneumonia. I\'m at my sister\'s house."',
      appreciate: '"The nurses are putting poison in that bag."',
      reason: '"Because they\'re poisoning me." (cannot compare options)',
    },
    key: { choice: 1, understand: 0, appreciate: 0, reason: 0 },
    keyWhy: { choice: 'Choice wavers within minutes.', understand: 'Cannot state the diagnosis or treatment.', appreciate: 'Delusional belief replaces the facts.', reason: 'No weighing of options.' },
    causes: ['Delirium (pneumonia, night-time)', 'Hypoxia (SpO2 87%)'], urgent: 'Antibiotics are due within hours; treat hypoxia now and reassess. If she worsens before she can decide, the emergency exception applies.',
  },
  {
    id: 'haddad', label: 'Accepting pills for a UTI', who: 'Karim Haddad, 74, mild delirium, cystitis', decision: 'Accept oral antibiotics for a UTI', risk: 15, riskWhy: 'Accepting effective, low-risk treatment',
    says: {
      choice: '"Yes, give me the pills."',
      understand: '"They\'re for my water infection." (cannot recall side effects)',
      appreciate: '"I suppose I have an infection, the nurse said so."',
      reason: '"The doctor knows best." (does not compare options)',
    },
    key: { choice: 2, understand: 1, appreciate: 1, reason: 0 },
    keyWhy: { choice: 'Clear assent.', understand: 'Knows the purpose; misses details.', appreciate: 'Accepts the diagnosis with little insight.', reason: 'Defers rather than weighs.' },
    causes: ['Delirium (mild)'], urgent: 'Treating the infection is itself the fix for the delirium.',
  },
  {
    id: 'reyes', label: 'Psychosis, refusing appendectomy', who: 'Lucia Reyes, 41, schizophrenia, acute appendicitis', decision: 'Refuse appendectomy', risk: 85, riskWhy: 'Refusing effective, life-saving surgery',
    says: {
      choice: '"No operation." (consistent all day)',
      understand: '"Appendicitis means the appendix is inflamed and can burst; surgery removes it."',
      appreciate: '"My appendix is fine. The surgeons want to put a tracker in me."',
      reason: '"If I let them operate, they\'ll track me. So no." (logic follows the delusion)',
    },
    key: { choice: 2, understand: 2, appreciate: 0, reason: 1 },
    keyWhy: { choice: 'Clear and stable.', understand: 'Accurate textbook understanding.', appreciate: 'Denies that the facts apply to her because of a delusion.', reason: 'Internally logical, but built on a false premise.' },
    causes: ['Active psychosis (consider treatment, psychiatry input)'], urgent: 'Appendicitis may not wait for antipsychotics to work; get psychiatry to confirm and reach her surrogate today.',
  },
  {
    id: 'brooks', label: 'Intoxicated, leaving before CT', who: 'Darnell Brooks, 35, ethanol, scalp laceration after a fall', decision: 'Leave the ED before a head CT', risk: 70, riskWhy: 'Refusing evaluation for a possible brain bleed',
    says: {
      choice: '"I\'m going. Actually, where\'s my phone? I\'m going."',
      understand: '(cannot repeat back the risk of bleeding after three explanations)',
      appreciate: '"My head\'s fine, I hit it all the time."',
      reason: '"I just want to go." (no weighing)',
    },
    key: { choice: 1, understand: 0, appreciate: 0, reason: 0 },
    keyWhy: { choice: 'Wavers and is distracted.', understand: 'Cannot retain or repeat the information.', appreciate: 'Dismisses the risk without engaging with it.', reason: 'No comparison of options.' },
    causes: ['Intoxication (alcohol)'], urgent: 'Keep him safely for evaluation (least restrictive means) and reassess when sober.',
  },
  {
    id: 'tanaka', label: 'Dementia, naming an agent', who: 'Emiko Tanaka, 90, moderate Alzheimer disease', decision: 'Name her granddaughter as health care agent', risk: 40, riskWhy: 'Moderate stakes; a simple, values-based choice',
    says: {
      choice: '"I want Hana to decide for me. I\'ve always said that."',
      understand: '"If I can\'t talk to the doctors, Hana talks for me."',
      appreciate: '"My memory is going, so it matters now." (unsure about details of her illness)',
      reason: '"Hana takes me to every appointment; my son lives far away."',
    },
    key: { choice: 2, understand: 2, appreciate: 1, reason: 1 },
    keyWhy: { choice: 'Clear and long-standing.', understand: 'Grasps what an agent does.', appreciate: 'Partial insight into her illness.', reason: 'Simple but coherent reasons.' },
    causes: [], urgent: 'No urgency: document while she is at her best time of day.',
  },
];

const RATE: { v: Rating; l: string }[] = [{ v: 0, l: 'Absent' }, { v: 1, l: 'Partial' }, { v: 2, l: 'Clear' }];
const ALL_CAUSES = ['Delirium', 'Intoxication or withdrawal', 'Hypoxia or hypoglycemia', 'Uncontrolled pain', 'Sedating drugs', 'Hearing or language barrier (interpreter)', 'Active psychosis or severe depression'];
const VTONE: Record<string, Tone> = { capable: 'ok', unclear: 'warn', lacks: 'stop' };

function Gauge({ risk, clear, verdict }: { risk: number; clear: number; verdict: string }) {
  const W = 340, H = 170, L = 38, B = 140, T = 14, R = 330;
  const x = (r: number) => L + (r / 100) * (R - L);
  const y = (f: number) => B - f * (B - T);
  const step = [[0, 0.25], [34, 0.25], [34, 0.5], [67, 0.5], [67, 1], [100, 1]];
  const pts = step.map(([r, f]) => `${x(r)},${y(f)}`).join(' ');
  const dotColor = verdict === 'capable' ? 'hsl(150 60% 42%)' : verdict === 'unclear' ? 'hsl(38 90% 50%)' : 'hsl(350 70% 52%)';
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Sliding scale: decision risk ${risk}, ${clear} of 4 abilities clearly shown, verdict ${verdict}`}>
      {[[0, 34, 'Standard 1'], [34, 67, 'Standard 2'], [67, 100, 'Standard 3']].map(([a, b, l], k) => (
        <g key={k}>
          <rect x={x(a as number)} y={T} width={x(b as number) - x(a as number)} height={B - T} fill={`hsl(${HUE} 70% 50% / ${0.05 + k * 0.05})`} />
          <text x={(x(a as number) + x(b as number)) / 2} y={T + 12} textAnchor="middle" fontSize={10} fill="hsl(var(--muted-foreground))">{l}</text>
        </g>
      ))}
      <polyline points={`${pts} ${x(100)},${T} ${x(0)},${T}`} fill="hsl(var(--muted-foreground) / .08)" stroke="none" />
      <polyline points={pts} fill="none" stroke={`hsl(${HUE} 70% 50%)`} strokeWidth={2.5} />
      <line x1={L} y1={B} x2={R} y2={B} stroke="hsl(var(--border))" />
      <line x1={L} y1={T} x2={L} y2={B} stroke="hsl(var(--border))" />
      {[0, 1, 2, 3, 4].map((n) => <text key={n} x={L - 6} y={y(n / 4) + 3} fontSize={10} textAnchor="end" fill="hsl(var(--muted-foreground))">{n}</text>)}
      <text x={10} y={(T + B) / 2} fontSize={10} fill="hsl(var(--muted-foreground))" transform={`rotate(-90 10 ${(T + B) / 2})`} textAnchor="middle">abilities shown</text>
      <text x={(L + R) / 2} y={H - 8} fontSize={10} textAnchor="middle" fill="hsl(var(--muted-foreground))">risk of the decision →</text>
      <line x1={x(risk)} y1={T} x2={x(risk)} y2={B} stroke="hsl(var(--foreground) / .35)" strokeDasharray="3 3" />
      <circle cx={x(risk)} cy={y(clear / 4)} r={8} fill={dotColor} stroke="hsl(var(--background))" strokeWidth={2} style={{ transition: 'all .3s' }} />
    </svg>
  );
}

export function CapacityEngine() {
  const [pid, setPid] = useState<PId>('nwosu');
  const pt = PATIENTS.find((p) => p.id === pid)!;
  const [ratings, setRatings] = useState<Ratings>({ choice: 1, understand: 1, appreciate: 1, reason: 1 });
  const [risk, setRisk] = useState(pt.risk);
  const [checked, setChecked] = useState(false);
  const [fixed, setFixed] = useState<string[]>([]);
  const choose = (id: PId) => {
    const p = PATIENTS.find((q) => q.id === id)!;
    setPid(id); setRisk(p.risk); setChecked(false); setFixed([]);
    setRatings({ choice: 1, understand: 1, appreciate: 1, reason: 1 });
  };
  const v = useMemo(() => capacityVerdict(ratings, risk), [ratings, risk]);
  const keyV = useMemo(() => capacityVerdict(pt.key, risk), [pt, risk]);
  const tier = draneTier(risk);
  const req = requiredAbilities(tier);
  const clear = ABILITIES.filter((a) => ratings[a.id] === 2).length;
  const matches = ABILITIES.filter((a) => ratings[a.id] === pt.key[a.id]).length;
  const pending = pt.causes.filter((c) => !fixed.includes(c));
  const doc = [
    `Decision: ${pt.decision}.`,
    `Risk of this decision: ${pt.riskWhy.toLowerCase()} (Drane standard ${tier}; required: ${req.map((a) => ABILITIES.find((b) => b.id === a)!.label.toLowerCase()).join(', ')}).`,
    ...ABILITIES.map((a) => `${a.label}: ${RATE[ratings[a.id]].l.toLowerCase()}. Patient said: ${pt.says[a.id]}`),
    `Reversible causes considered: ${pt.causes.length ? pt.causes.map((c) => `${c} (${fixed.includes(c) ? 'addressed' : 'not yet addressed'})`).join('; ') : 'none identified'}.`,
    `Conclusion: ${v.verdict === 'capable' ? 'has capacity for this decision' : v.verdict === 'lacks' ? 'lacks capacity for this decision at this time' : 'capacity unclear; reassess'}. ${v.verdict === 'capable' ? 'Decision honored.' : 'Surrogate identified per hospital policy and state law; patient remains engaged in the discussion.'}`,
  ].join('\n');

  return (
    <Frame id="capacity-engine" title="Capacity interview" sub="Read the patient's answers, rate each of the four abilities, and see whether the evidence is enough for a decision this risky." src={['dc-appelbaum2007', 'dc-drane1984', 'dc-grisso1997']}>
      <Presets items={PATIENTS} active={pid} onPick={choose} label="Patients" />
      <div className="mt-3 rounded-xl border p-3" style={{ borderColor: `hsl(${HUE} 60% 50% / .4)` }}>
        <div className="font-semibold">{pt.who}</div>
        <div className="text-sm text-muted-foreground">Decision: {pt.decision}</div>
      </div>

      <div className="mt-3 grid gap-2 md:grid-cols-2">
        {ABILITIES.map((a) => {
          const required = req.includes(a.id);
          const right = checked && ratings[a.id] === pt.key[a.id];
          return (
            <div key={a.id} className={cn('min-w-0 rounded-xl border p-3', required && 'border-primary/50')}>
              <div className="flex items-start justify-between gap-2">
                <div className="text-sm font-semibold">{a.label}</div>
                <span className={cn('shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase', required ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground')}>{required ? 'required here' : 'not required here'}</span>
              </div>
              <div className="mt-1 text-xs text-muted-foreground">Ask: {a.test}</div>
              <blockquote className="mt-1.5 border-l-2 pl-2 text-sm italic" style={{ borderColor: `hsl(${HUE} 60% 50%)` }}>{pt.says[a.id]}</blockquote>
              <div className="mt-2 flex gap-1" role="radiogroup" aria-label={`Rate: ${a.label}`}>
                {RATE.map((o) => (
                  <button key={o.v} type="button" role="radio" aria-checked={ratings[a.id] === o.v} onClick={() => { setRatings({ ...ratings, [a.id]: o.v }); setChecked(false); }}
                    className={cn('flex-1 rounded-lg border px-2 py-1 text-xs font-medium transition', ratings[a.id] === o.v ? 'border-primary bg-primary/10' : 'hover:bg-muted')}>{o.l}</button>
                ))}
              </div>
              {checked && (
                <div className={cn('fade-in mt-2 flex gap-1.5 text-xs', right ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300')}>
                  {right ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <XCircle className="h-4 w-4 shrink-0" />}
                  <span><b>Key: {RATE[pt.key[a.id]].l}.</b> {pt.keyWhy[a.id]}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button onClick={() => setChecked(true)}>Check my ratings</Button>
        {checked && <span className="text-sm" aria-live="polite">{matches} of 4 match the key. With the key ratings this patient {keyV.verdict === 'capable' ? 'has capacity' : keyV.verdict === 'lacks' ? 'lacks capacity' : 'needs more assessment'} at this risk level.</span>}
      </div>

      <div className="mt-4 grid min-w-0 gap-4 md:grid-cols-2">
        <div className="min-w-0">
          <Label>Sliding scale (Drane)</Label>
          <Gauge risk={risk} clear={clear} verdict={v.verdict} />
          <Slider label="Risk of this decision" value={risk} min={0} max={100} onChange={setRisk} accent={`hsl(${HUE} 70% 50%)`} hint={`${pt.riskWhy}. Move it to see how the bar rises with danger.`} />
          <p className="mt-1 text-xs text-muted-foreground">Critics argue risk-relative standards are incoherent: a patient could be capable of consenting but not of refusing the same treatment. Use the scale to decide how hard to look. <Cite ids={['dc-parker2004', 'dc-pickering2022']} /></p>
        </div>
        <div className="min-w-0 space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Standard" value={tier} />
            <Stat label="Required" value={`${req.length}/4`} />
            <Stat label="Shown clearly" value={`${clear}/4`} />
          </div>
          <div>
            <Label>Reversible causes to address first</Label>
            <div className="space-y-1">
              {ALL_CAUSES.map((c) => {
                const present = pt.causes.find((pc) => pc.toLowerCase().startsWith(c.split(' ')[0].toLowerCase()));
                return (
                  <div key={c} className={cn('flex items-center justify-between gap-2 rounded-lg px-2 py-1 text-sm', present ? 'bg-amber-500/10' : 'text-muted-foreground')}>
                    <span>{present ?? c}{present && <span className="ml-1 text-[10px] font-semibold uppercase text-amber-700 dark:text-amber-300">present</span>}</span>
                    {present && (
                      <button type="button" aria-pressed={fixed.includes(present)} onClick={() => setFixed(fixed.includes(present) ? fixed.filter((f) => f !== present) : [...fixed, present])}
                        className={cn('rounded-md border px-2 py-0.5 text-xs', fixed.includes(present) ? 'border-emerald-500 bg-emerald-500/10' : 'hover:bg-muted')}>{fixed.includes(present) ? 'Addressed' : 'Mark addressed'}</button>
                    )}
                  </div>
                );
              })}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{pt.urgent}</p>
          </div>
        </div>
      </div>

      <div className="mt-3">
        <Verdict tone={pending.length && v.verdict !== 'capable' ? 'warn' : VTONE[v.verdict]} title={
          v.verdict === 'capable' ? 'Enough evidence: the patient has capacity for this decision'
            : pending.length ? 'Not yet: treat reversible causes, then reassess'
              : v.verdict === 'lacks' ? 'Lacks capacity for this decision now: a surrogate decides' : 'Unclear: gather more evidence before deciding'
        }>
          <p>Standard {tier} requires {req.map((a) => ABILITIES.find((b) => b.id === a)!.label.toLowerCase()).join(', ')}.
            {v.gaps.length > 0 && <> Missing: {v.gaps.map((a) => ABILITIES.find((b) => b.id === a)!.label.toLowerCase()).join(', ')}.</>}
            {v.partial.length > 0 && <> Only partial: {v.partial.map((a) => ABILITIES.find((b) => b.id === a)!.label.toLowerCase()).join(', ')}.</>}
            {' '}Capacity is about this decision now; the patient stays involved even when a surrogate decides.</p>
          <Cite ids={['dc-appelbaum2007', 'dc-drane1984', 'dc-ama-212']} className="mt-1" />
        </Verdict>
      </div>
      <details className="mt-3 rounded-xl border p-3">
        <summary className="cursor-pointer text-sm font-semibold">Documentation template (from your ratings)</summary>
        <pre className="mt-2 whitespace-pre-wrap break-words text-xs leading-relaxed">{doc}</pre>
      </details>
    </Frame>
  );
}
