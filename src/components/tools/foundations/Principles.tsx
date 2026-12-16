import { useMemo, useState } from 'react';
import { CheckCircle2, Circle } from 'lucide-react';
import { Frame } from '../Frame';
import { Toggle, Verdict } from '@/components/ui/Controls';
import { Button } from '@/components/ui/Button';
import { Cite } from '@/components/ui/Cite';
import { cn } from '@/lib/utils';
import {
  BOXES, COMPASS_SCENARIOS, FOUR_BOX_CASES, LADDER, PRINCIPLES, PRINCIPLE_LABEL,
  compass, escalate, fourBoxEval, type Box, type CompassFacts, type EscalationAnswers,
} from '@/lib/clinical/foundations';
import { Next, Presets } from './ui';

/* ═════════════ Principle compass */
const AXIS: Record<string, [number, number]> = { autonomy: [0, -1], beneficence: [1, 0], nonmaleficence: [0, 1], justice: [-1, 0] };

export function PrincipleCompass() {
  const [sid, setSid] = useState(COMPASS_SCENARIOS[0].id);
  const scen = COMPASS_SCENARIOS.find((s) => s.id === sid)!;
  const [facts, setFacts] = useState<CompassFacts>(scen.facts);
  const pick = (id: string) => { setSid(id); setFacts(COMPASS_SCENARIOS.find((s) => s.id === id)!.facts); };
  const r = compass(scen, facts);
  const set = (k: keyof CompassFacts) => (v: boolean) => setFacts((f) => ({ ...f, [k]: v }));
  const changed = (Object.keys(facts) as (keyof CompassFacts)[]).some((k) => facts[k] !== scen.facts[k]);

  const C = 120; const R = 80;
  const pt = (p: string, v: number) => { const [x, y] = AXIS[p]; return [C + x * R * (v / 10), C + y * R * (v / 10)]; };
  const poly = PRINCIPLES.map((p) => pt(p, r.pulls[p]).join(',')).join(' ');

  return (
    <Frame id="principle-compass" title="Principle compass" sub="Pick a case, flip the facts, and see which principle governs and why." src={['fd-bc9', 'fd-belmont']}>
      <Presets label="Cases" value={sid} options={COMPASS_SCENARIOS.map((s) => ({ v: s.id, l: s.title }))} onPick={pick} />
      <p className="mt-3 rounded-xl bg-muted/50 p-3 text-sm">{scen.vignette}</p>
      <div className="mt-3 grid gap-4 md:grid-cols-[1fr_1.1fr]">
        <div className="min-w-0">
          <svg viewBox="0 0 240 240" className="mx-auto h-auto w-full max-w-[300px]" role="img" aria-label={`Pull of each principle: ${PRINCIPLES.map((p) => `${PRINCIPLE_LABEL[p]} ${r.pulls[p]} of 10`).join(', ')}. ${PRINCIPLE_LABEL[r.governs]} governs.`}>
            {[2.5, 5, 7.5, 10].map((v) => (
              <polygon key={v} points={PRINCIPLES.map((p) => pt(p, v).join(',')).join(' ')} fill="none" stroke="currentColor" strokeOpacity={0.15} />
            ))}
            {PRINCIPLES.map((p) => { const [x, y] = pt(p, 10); return <line key={p} x1={C} y1={C} x2={x} y2={y} stroke="currentColor" strokeOpacity={0.25} />; })}
            <polygon points={poly} fill="hsl(215 70% 50% / 0.25)" stroke="hsl(215 70% 50%)" strokeWidth={2} className="transition-all" />
            {PRINCIPLES.map((p) => {
              const [x, y] = pt(p, r.pulls[p]);
              const gov = p === r.governs;
              return <circle key={p} cx={x} cy={y} r={gov ? 6 : 3.5} fill={gov ? 'hsl(215 70% 50%)' : 'currentColor'} stroke={gov ? 'hsl(var(--background))' : 'none'} strokeWidth={2} />;
            })}
            {PRINCIPLES.map((p) => {
              const [ax, ay] = AXIS[p];
              const x = C + ax * (R + 18); const y = C + ay * (R + 18) + (ay === 0 ? 4 : ay > 0 ? 8 : 0);
              const gov = p === r.governs;
              return (
                <text key={p} x={x} y={y} textAnchor={ax === 0 ? 'middle' : ax > 0 ? 'end' : 'start'} fontSize={gov ? 12 : 11} fontWeight={gov ? 700 : 500} fill="currentColor" opacity={gov ? 1 : 0.7}>
                  {PRINCIPLE_LABEL[p].replace('Respect for ', '')}{gov ? ' ★' : ''}
                </text>
              );
            })}
          </svg>
          <p className="text-center text-xs text-muted-foreground">★ marks the principle that governs. Pull is 0-10.</p>
        </div>
        <div className="min-w-0 space-y-2">
          <Toggle label="Patient has decision-making capacity" on={facts.capacity} onChange={set('capacity')} hint="Understands, appreciates, reasons, chooses" />
          <Toggle label="Serious risk to identifiable others" on={facts.harmOthers} onChange={set('harmOthers')} hint="A named victim, or a contagious risk to others" />
          <Toggle label="Emergency: delay would cause serious harm" on={facts.emergency} onChange={set('emergency')} />
          <Toggle label="Scarce resource at stake" on={facts.scarcity} onChange={set('scarcity')} hint="Last bed, ventilator, drug" />
          {changed && <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => setFacts(scen.facts)}>Reset to case facts</Button>}
        </div>
      </div>
      <div className="mt-4">
        <Verdict tone="info" title={`${PRINCIPLE_LABEL[r.governs]} governs`}>
          <p><span className="font-medium">Rule: </span>{r.rule}</p>
          <p className="mt-1">{r.why}</p>
          <ul className="mt-2 list-disc pl-5 text-xs">
            {r.yields.map((y) => <li key={y.p}><span className="font-medium">{PRINCIPLE_LABEL[y.p]}</span> yields: {y.because}.</li>)}
          </ul>
          <Next>{r.step}</Next>
          <div className="mt-2"><Cite ids={r.src} /></div>
        </Verdict>
      </div>
    </Frame>
  );
}

/* ═════════════ Four boxes */
const BOX_POS: Record<Box, [number, number]> = { indications: [0, 0], preferences: [1, 0], qol: [0, 1], context: [1, 1] };

export function FourBox() {
  const [cid, setCid] = useState(FOUR_BOX_CASES[0].id);
  const c = FOUR_BOX_CASES.find((x) => x.id === cid)!;
  const [ticked, setTicked] = useState<string[]>([]);
  const [checked, setChecked] = useState(false);
  const ev = useMemo(() => fourBoxEval(c, ticked), [c, ticked]);
  const pick = (id: string) => { setCid(id); setTicked([]); setChecked(false); };
  const flip = (id: string) => setTicked((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]));
  const boxOf = (fid: string) => c.findings.find((f) => f.id === fid)!.box;
  const center = (b: Box) => { const [x, y] = BOX_POS[b]; return [70 + x * 140, 45 + y * 90]; };
  const frac = (b: Box) => { const k = c.findings.filter((f) => f.box === b && f.key); return k.length ? k.filter((f) => ticked.includes(f.id)).length / k.length : 0; };

  return (
    <Frame id="four-box" title="Four boxes" sub="Tick the facts that matter. Conflicts between boxes light up; the resolution appears once every key fact is in." src={['fd-jonsen', 'fd-uw-4box']}>
      <Presets label="Cases" value={cid} options={FOUR_BOX_CASES.map((x) => ({ v: x.id, l: x.title }))} onPick={pick} />
      <p className="mt-3 rounded-xl bg-muted/50 p-3 text-sm">{c.summary}</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {BOXES.map((b) => (
          <div key={b.id} className="min-w-0 rounded-xl border p-3" style={{ borderColor: `hsl(${b.hue} 70% 50% / 0.5)` }}>
            <div className="text-sm font-semibold" style={{ color: `hsl(${b.hue} 70% 42%)` }}>{b.label}</div>
            <div className="mb-2 text-xs text-muted-foreground">{b.principles}</div>
            <div className="space-y-1.5">
              {c.findings.filter((f) => f.box === b.id).map((f) => {
                const on = ticked.includes(f.id);
                return (
                  <button key={f.id} type="button" aria-pressed={on} onClick={() => flip(f.id)}
                    className={cn('flex w-full items-start gap-2 rounded-lg border px-2 py-1.5 text-left text-xs transition', on ? 'border-primary bg-primary/10' : 'hover:bg-muted')}>
                    {on ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 opacity-40" aria-hidden />}
                    <span className="min-w-0 flex-1">{f.text}
                      {checked && <span className={cn('ml-1 font-semibold', f.key ? 'text-emerald-600' : 'text-rose-600')}>{f.key ? '(key fact)' : '(distractor: bias or not decisive)'}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 grid items-start gap-4 md:grid-cols-[minmax(0,260px)_1fr]">
        <svg viewBox="0 0 280 180" className="h-auto w-full" role="img" aria-label={`Key facts found ${ev.keyFound} of ${ev.keyTotal}; ${ev.lit.length} conflicts lit.`}>
          {BOXES.map((b) => {
            const [x, y] = BOX_POS[b.id]; const f = frac(b.id);
            return (
              <g key={b.id}>
                <rect x={6 + x * 140} y={6 + y * 90} width={128} height={78} rx={8} className="fill-muted" />
                <rect x={6 + x * 140} y={6 + y * 90 + 78 * (1 - f)} width={128} height={78 * f} rx={8} fill={`hsl(${b.hue} 70% 50% / 0.35)`} className="transition-all" />
                <text x={70 + x * 140} y={28 + y * 90} textAnchor="middle" fontSize={10} fontWeight={600} fill="currentColor">{b.label.split(' ')[0]} {b.label.split(' ')[1] ?? ''}</text>
                <text x={70 + x * 140} y={66 + y * 90} textAnchor="middle" fontSize={11} fill="currentColor" opacity={0.75}>{Math.round(f * 100)}%</text>
              </g>
            );
          })}
          {ev.lit.map((l, i) => {
            const [x1, y1] = center(boxOf(l.a)); const [x2, y2] = center(boxOf(l.b));
            const same = x1 === x2 && y1 === y2;
            return same
              ? <circle key={i} cx={x1} cy={y1 + 4} r={22 + i * 4} fill="none" stroke="hsl(350 70% 50%)" strokeWidth={2} strokeDasharray="4 3" />
              : <line key={i} x1={x1} y1={y1 + 4} x2={x2} y2={y2 + 4} stroke="hsl(350 70% 50%)" strokeWidth={2.5} strokeDasharray="5 3" />;
          })}
        </svg>
        <div className="min-w-0 space-y-2 text-sm" aria-live="polite">
          <p><span className="font-semibold">{ev.keyFound}/{ev.keyTotal}</span> key facts ticked{ev.distractors > 0 && checked ? `, ${ev.distractors} distractor${ev.distractors > 1 ? 's' : ''}` : ''}. Dashed red lines mark conflicts.</p>
          {ev.missingBoxes.length > 0 && <p className="text-muted-foreground">No key fact yet in: {ev.missingBoxes.map((b) => BOXES.find((x) => x.id === b)!.label).join(', ')}.</p>}
          {ev.lit.map((l, i) => <p key={i} className="rounded-lg border border-rose-500/30 bg-rose-500/5 p-2 text-xs">{l.text}</p>)}
          <Button variant="outline" className="px-3 py-1 text-xs" onClick={() => setChecked((v) => !v)}>{checked ? 'Hide answers' : 'Check my picks'}</Button>
        </div>
      </div>
      {ev.ready && (
        <div className="mt-3 fade-in">
          <Verdict tone={ev.distractors ? 'warn' : 'ok'} title={ev.distractors ? 'All key facts found, but some picks are distractors' : 'Resolution'}>
            {ev.distractors > 0 && <p className="mb-1">Tap "Check my picks": an observer's opinion of quality of life, or an institution's convenience, should not drive the decision.</p>}
            <p>{c.resolution}</p>
            <div className="mt-2"><Cite ids={c.src} /></div>
          </Verdict>
        </div>
      )}
    </Frame>
  );
}

/* ═════════════ Ethics consult ladder */
type EKey = keyof EscalationAnswers;
const Q: { k: EKey; label: string; hint?: string }[] = [
  { k: 'emergency', label: 'Emergency: no capacity, no surrogate, delay harms' },
  { k: 'factsClear', label: 'Facts are clear', hint: 'Prognosis, capacity, legal surrogate, prior wishes' },
  { k: 'meetingHeld', label: 'Team-family meeting already held' },
  { k: 'sufferingDriven', label: 'Conflict driven by suffering, grief or mistrust' },
  { k: 'persistsAfterMeeting', label: 'Values conflict persists after good communication' },
  { k: 'surrogateAbuse', label: 'Surrogate acting against known wishes or the patient\'s interests' },
];
const NONE: EscalationAnswers = { emergency: false, factsClear: false, meetingHeld: false, sufferingDriven: false, persistsAfterMeeting: false, surrogateAbuse: false };
const LADDER_PRESETS: { v: string; l: string; a: EscalationAnswers }[] = [
  { v: 'septic', l: 'Septic, unresponsive, alone', a: { ...NONE, emergency: true } },
  { v: 'who', l: 'Who is the surrogate?', a: { ...NONE } },
  { v: 'everything', l: '"Do everything," no meeting yet', a: { ...NONE, factsClear: true, persistsAfterMeeting: true } },
  { v: 'grief', l: 'Grieving family, uncontrolled pain', a: { ...NONE, factsClear: true, meetingHeld: true, sufferingDriven: true, persistsAfterMeeting: true } },
  { v: 'stuck', l: 'Still stuck after meeting', a: { ...NONE, factsClear: true, meetingHeld: true, persistsAfterMeeting: true } },
  { v: 'agent', l: 'Agent overrides directive', a: { ...NONE, factsClear: true, meetingHeld: true, persistsAfterMeeting: true, surrogateAbuse: true } },
];
const RUNG_SRC: string[][] = [['fd-ama-2-1-1'], ['fd-jonsen', 'fd-uw-4box'], ['fd-ama-5-5'], ['fd-ama-5-5'], ['fd-ama-10-7-1', 'fd-asbh-draft'], ['fd-ama-10-7-1', 'fd-jonsen']];

export function EthicsConsult() {
  const [a, setA] = useState<EscalationAnswers>(LADDER_PRESETS[2].a);
  const [preset, setPreset] = useState<string | null>(LADDER_PRESETS[2].v);
  const k = escalate(a);
  const rung = LADDER[k];
  const set = (key: EKey) => (v: boolean) => { setPreset(null); setA((x) => ({ ...x, [key]: v })); };
  const H = 34;
  return (
    <Frame id="ethics-consult" title="When to call ethics" sub="Answer the questions; the ladder lights the next step. Most conflicts resolve on the lower rungs." src={['fd-ama-10-7-1', 'fd-ama-5-5']}>
      <Presets label="Scenarios" value={preset} options={LADDER_PRESETS.map((p) => ({ v: p.v, l: p.l }))} onPick={(v) => { setPreset(v); setA(LADDER_PRESETS.find((p) => p.v === v)!.a); }} />
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div className="min-w-0 space-y-2">
          {Q.map((q) => <Toggle key={q.k} label={q.label} hint={q.hint} on={a[q.k]} onChange={set(q.k)} />)}
        </div>
        <svg viewBox={`0 0 260 ${LADDER.length * H + 12}`} className="h-auto w-full" role="img" aria-label={`Escalation ladder; next step: ${rung.label}`}>
          <line x1={22} y1={4} x2={22} y2={LADDER.length * H + 8} stroke="currentColor" strokeOpacity={0.3} strokeWidth={3} />
          <line x1={238} y1={4} x2={238} y2={LADDER.length * H + 8} stroke="currentColor" strokeOpacity={0.3} strokeWidth={3} />
          {LADDER.map((l, i) => {
            const yy = 8 + i * H;
            const on = i === k; const below = i > 0 && i < k;
            return (
              <g key={l.id}>
                <rect x={22} y={yy} width={216} height={H - 8} rx={6} fill={on ? 'hsl(215 70% 50%)' : below ? 'hsl(215 70% 50% / 0.15)' : 'transparent'} stroke="currentColor" strokeOpacity={on ? 0 : 0.25} className="transition-all" />
                <text x={34} y={yy + (H - 8) / 2 + 4} fontSize={11} fontWeight={on ? 700 : 500} fill={on ? 'white' : 'currentColor'}>{i + 1}. {l.label}{on ? '  ← now' : below ? '  ✓' : ''}</text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="mt-3">
        <Verdict tone={k === 0 ? 'stop' : k === 5 ? 'warn' : 'info'} title={`Next: ${rung.label}`}>
          <p>{rung.detail}</p>
          {k === 2 && !a.persistsAfterMeeting && a.meetingHeld && <p className="mt-1">Nothing is unresolved: keep meeting regularly with one consistent message.</p>}
          <div className="mt-2"><Cite ids={RUNG_SRC[k]} /></div>
        </Verdict>
      </div>
    </Frame>
  );
}
