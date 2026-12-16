import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { Frame, Stat } from '@/components/tools/Frame';
import { Segmented, Slider, Toggle, Verdict, type Tone } from '@/components/ui/Controls';
import { Button } from '@/components/ui/Button';
import { Cite } from '@/components/ui/Cite';
import { cn } from '@/lib/utils';
import {
  LEVELS, IVS, ivMark, IV_WHY, polstValid, polstToLevel, DE_CONDITIONS, DE_CASES, TLT_SCENARIOS, tltDecision,
  MAID, maidCheck,
  type Level, type Iv, type PolstA, type PolstB, type PolstD, type DeKey, type MaidPatient, type TltCall,
} from '@/lib/clinical/lifespan';
import { MarkBadge, Presets, Varies } from './ui';

/* ───────────────────────── 5. Code status ladder + POLST ───────────────────────── */

const LEVEL_HUE: Record<Level, number> = { full: 210, dnr: 250, dnrdni: 280, selective: 35, comfort: 150 };
const POLST_D: { v: PolstD; l: string }[] = [
  { v: 'tube', l: 'Long-term tube' }, { v: 'trial', l: 'Trial period' }, { v: 'notube', l: 'No tube' }, { v: 'none', l: 'Not discussed' },
];
const POLST_C = ['Blood products', 'Dialysis', 'Hospital transfer limits'];
const LADDER_PRESETS: { label: string; v: { a: PolstA; b: PolstB; d: PolstD } }[] = [
  { label: 'Full code', v: { a: 'yes', b: 'full', d: 'tube' } },
  { label: 'DNR, but intubate for pneumonia', v: { a: 'no', b: 'full', d: 'trial' } },
  { label: 'Avoid ICU, treat infections', v: { a: 'no', b: 'selective', d: 'trial' } },
  { label: 'Comfort only', v: { a: 'no', b: 'comfort', d: 'notube' } },
  { label: 'Wants CPR, no ICU (invalid)', v: { a: 'yes', b: 'selective', d: 'none' } },
];

export function CodeStatusLadder() {
  const [a, setA] = useState<PolstA>('no');
  const [b, setB] = useState<PolstB>('full');
  const [d, setD] = useState<PolstD>('trial');
  const [c, setC] = useState<string[]>([]);
  const [dni, setDni] = useState(false);
  const [why, setWhy] = useState<Iv | null>('tube');
  const valid = polstValid(a, b) === 1;
  const base = polstToLevel(a, b);
  const level: Level = base === 'dnr' && dni ? 'dnrdni' : base;
  const L = LEVELS.find((x) => x.id === level)!;
  return (
    <Frame id="code-status-ladder" title="Code status ladder and the POLST form" sub="Fill in the National POLST form on the right; the ladder shows which interventions follow. Code status answers only what to do at arrest and how intensive care should be." src={['ls-polst-2025', 'ls-ama-5-4', 'ls-ama-5-3']}>
      <div className="space-y-4">
        <Presets items={LADDER_PRESETS} onPick={(v) => { setA(v.a); setB(v.b); setD(v.d); setDni(false); }} />
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-2">
            <ol className="space-y-1.5" aria-label="Code status levels, most to least intensive">
              {LEVELS.map((x) => (
                <li key={x.id}
                  className={cn('rounded-xl border px-3 py-2 text-sm transition', x.id === level ? 'border-transparent text-white shadow' : 'opacity-60')}
                  style={x.id === level ? { background: `hsl(${LEVEL_HUE[x.id]} 60% 45%)` } : undefined}
                  aria-current={x.id === level ? 'step' : undefined}
                >
                  <div className="font-semibold">{x.label}</div>
                  {x.id === level && <div className="text-xs opacity-90">{x.goal}</div>}
                </li>
              ))}
            </ol>
            {base === 'dnr' && <Toggle label="Also no intubation (DNI)" on={dni} onChange={setDni} hint="POLST has no separate DNI box: Selective Treatment excludes intubation" />}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[260px] text-sm">
                <caption className="sr-only">Interventions under {L.label}</caption>
                <tbody>
                  {IVS.map((iv) => (
                    <tr key={iv.id} className="border-b last:border-0">
                      <td className="py-1 pr-2">
                        <button type="button" className={cn('text-left underline-offset-2 hover:underline', IV_WHY[iv.id] && 'decoration-dotted underline')} onClick={() => setWhy(iv.id)} aria-label={`${iv.label}: explain`}>
                          {iv.label}
                        </button>
                      </td>
                      <td className="py-1 text-right"><MarkBadge mark={ivMark(level, iv.id)} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {why && IV_WHY[why] && <p className="rounded-lg bg-muted p-2 text-xs" aria-live="polite">{IV_WHY[why]}</p>}
          </div>

          <div className="min-w-0 space-y-3 rounded-xl border p-3">
            <div className="text-sm font-semibold">National POLST form (2025) <Varies>State forms differ</Varies></div>
            <Segmented label="A. Cardiopulmonary resuscitation" value={a} onChange={setA} options={[{ v: 'yes', l: 'YES CPR' }, { v: 'no', l: 'NO CPR (allow natural death)' }]} />
            <Segmented label="B. Initial treatment orders" value={b} onChange={setB} options={[{ v: 'full', l: 'Full Treatments' }, { v: 'selective', l: 'Selective' }, { v: 'comfort', l: 'Comfort-Focused' }]} />
            <div>
              <div className="mb-1 text-sm font-medium">C. Additional orders (examples)</div>
              <div className="flex flex-wrap gap-1.5">
                {POLST_C.map((t) => (
                  <button key={t} type="button" aria-pressed={c.includes(t)} onClick={() => setC(c.includes(t) ? c.filter((y) => y !== t) : [...c, t])}
                    className={cn('rounded-full border px-2.5 py-1 text-xs', c.includes(t) ? 'border-primary bg-primary/10' : 'hover:bg-muted')}>{t}</button>
                ))}
              </div>
            </div>
            <Segmented label="D. Medically assisted nutrition" value={d} onChange={setD} options={POLST_D} />
            <p className="text-xs text-muted-foreground">E and F: patient or surrogate and clinician signatures. POLST is a medical order for seriously ill patients, not an advance directive for healthy adults.</p>
            {valid
              ? <Verdict tone="ok" title={`Valid: ${L.label}`}>{d === 'trial' ? 'Nutrition: a defined trial of artificial nutrition, then reassess.' : d === 'notube' ? 'No artificial nutrition; offer food and fluids by mouth as desired.' : d === 'tube' ? 'Long-term artificial nutrition by tube if needed.' : 'Nutrition not yet discussed: schedule the conversation.'}</Verdict>
              : <Verdict tone="stop" title="Invalid combination">The form requires Full Treatments in Section B when YES CPR is chosen in Section A: a resuscitated patient needs intubation and ICU care. Choose Full Treatments or change A to NO CPR.</Verdict>}
          </div>
        </div>
      </div>
    </Frame>
  );
}

/* ───────────────────────── 6. Double effect ───────────────────────── */

export function DoubleEffect() {
  const [key, setKey] = useState<DeKey>('sedation');
  const base = DE_CASES.find((x) => x.key === key)!;
  const [checks, setChecks] = useState<boolean[]>([...base.checks]);
  const pick = (k: DeKey) => { setKey(k); setChecks([...DE_CASES.find((x) => x.key === k)!.checks]); };
  const n = checks.filter(Boolean).length;
  const edited = checks.some((v, i) => v !== base.checks[i]);
  const tone: Tone = n === 4 ? 'ok' : 'stop';
  return (
    <Frame id="double-effect" title="Double effect checker" sub="An act with a good and a bad effect is permitted only if all four classic conditions hold. Pick a case, then flip any condition to see why it matters." src={['ls-sep-de', 'ls-ama-5-6', 'ls-quill-de-1997']}>
      <div className="space-y-4">
        <Presets items={DE_CASES.map((x) => ({ label: x.label, v: x.key }))} active={base.label} onPick={pick} />
        <ol className="space-y-1.5">
          {DE_CONDITIONS.map((t, i) => (
            <li key={t}>
              <button type="button" aria-pressed={checks[i]} onClick={() => setChecks(checks.map((v, j) => (j === i ? !v : v)))}
                className={cn('flex w-full items-start gap-2 rounded-xl border p-2 text-left text-sm transition', checks[i] ? 'border-emerald-500/50 bg-emerald-500/10' : 'border-rose-500/50 bg-rose-500/10')}>
                <span className={cn('mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-white', checks[i] ? 'bg-emerald-600' : 'bg-rose-600')}>
                  {checks[i] ? <Check className="h-3.5 w-3.5" aria-hidden /> : <X className="h-3.5 w-3.5" aria-hidden />}
                </span>
                <span className="min-w-0">
                  <span className="font-medium">{i + 1}. {t}</span>
                  <span className="sr-only">{checks[i] ? ': met' : ': not met'}</span>
                  {!edited && <span className="block text-xs text-muted-foreground">{base.notes[i]}</span>}
                </span>
              </button>
            </li>
          ))}
        </ol>
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Conditions met" value={`${n} / 4`} tone={n === 4 ? 'hsl(150 60% 38%)' : 'hsl(0 65% 48%)'} />
          <Stat label="Double effect" value={n === 4 ? 'Permits' : 'Fails'} />
        </div>
        {edited
          ? <Verdict tone={tone} title={n === 4 ? 'All four hold: permitted under double effect' : `Condition ${checks.findIndex((v) => !v) + 1} fails: double effect cannot justify it`}>You changed the facts of this case. Intent (condition 2) shows in how the drug is titrated and documented.</Verdict>
          : <Verdict tone={base.tone === 'ok' ? 'ok' : base.tone} title={base.framework}>{base.legal}</Verdict>}
        <p className="text-xs text-muted-foreground">Withdrawing a treatment the patient refuses needs no double effect argument: withholding and withdrawing are ethically equal. <Cite ids={['ls-ama-5-3', 'ls-vacco-1997']} /></p>
      </div>
    </Frame>
  );
}

/* ───────────────────────── 7. Time-limited trial ───────────────────────── */

const TLT_CALL: Record<TltCall, { tone: Tone; title: string; body: string }> = {
  continue: { tone: 'info', title: 'Continue the trial', body: 'Keep treating and track the agreed markers daily. Give the family a short update each day.' },
  'goals-met': { tone: 'ok', title: 'Markers met: continue treatment toward the patient\'s goal', body: 'The trial answered its question. Move to the next stage of care and keep revisiting goals.' },
  extend: { tone: 'warn', title: 'Partial response: meet, then extend once or change course', body: 'Hold the planned family meeting. Extend for a defined period with new markers only if the patient\'s goal is still within reach.' },
  transition: { tone: 'stop', title: 'No markers met: recommend transition to comfort care', body: 'Treatment is not achieving the goal the patient valued. Recommend stopping the trial and focusing on comfort, as agreed at the start.' },
};
const TLT_STEPS = ['Name the problem and prognosis', 'Learn the patient\'s goals', 'Agree on objective markers', 'Set the time frame and meeting date', 'Say in advance what happens at each outcome'];

export function TimeLimitedTrial() {
  const [sid, setSid] = useState(TLT_SCENARIOS[0].id);
  const sc = TLT_SCENARIOS.find((x) => x.id === sid)!;
  const [day, setDay] = useState(0);
  const d = Math.min(Math.round(day), sc.days);
  const met = sc.path[d].length;
  const call = tltDecision(met, sc.markers.length, d, sc.days);
  const out = TLT_CALL[call];
  const cw = 300 / (sc.days + 1);
  return (
    <Frame id="time-limited-trial" title="Time-limited trial, day by day" sub="Agree on goals, markers and a review date before starting ICU care. Step through the days to see each outcome play out." src={['ls-quill-tlt-2011', 'ls-shrime-2016']}>
      <div className="space-y-4">
        <Presets items={TLT_SCENARIOS.map((x) => ({ label: x.label, v: x.id }))} active={sc.label} onPick={(v) => { setSid(v); setDay(0); }} />
        <div className="flex flex-wrap gap-1.5 text-xs">
          {TLT_STEPS.map((t, i) => <span key={t} className="rounded-full bg-muted px-2 py-0.5">{i + 1}. {t}</span>)}
        </div>
        <div className="rounded-xl border p-2 text-sm">Goal: <b>{sc.goal}</b>. Review set for day {sc.days}.</div>
        <div className="overflow-x-auto">
          <svg viewBox={`0 0 420 ${24 + sc.markers.length * 26}`} className="h-auto w-full min-w-[320px]" role="img" aria-label={`Day ${d}: ${met} of ${sc.markers.length} markers met`}>
            {Array.from({ length: sc.days + 1 }, (_, i) => (
              <text key={i} x={120 + i * cw + cw / 2} y={12} textAnchor="middle" fontSize={10} fill="currentColor" fontWeight={i === d ? 700 : 400} opacity={i <= d ? 1 : 0.4}>D{i}</text>
            ))}
            {sc.markers.map((m, r) => (
              <g key={m.id}>
                <text x={116} y={34 + r * 26} textAnchor="end" fontSize={10} fill="currentColor">{m.label.length > 22 ? `${m.label.slice(0, 21)}…` : m.label}<title>{m.label}</title></text>
                {Array.from({ length: sc.days + 1 }, (_, i) => {
                  const ok = sc.path[i].includes(r);
                  const shown = i <= d;
                  return (
                    <rect key={i} x={120 + i * cw + 2} y={20 + r * 26} width={cw - 4} height={20} rx={4}
                      fill={shown ? (ok ? 'hsl(150 60% 45%)' : 'hsl(0 60% 55% / .35)') : 'hsl(var(--muted))'} style={{ transition: 'fill .3s' }}>
                      <title>{`${m.label}, day ${i}: ${shown ? (ok ? 'met' : 'not met') : 'not yet'}`}</title>
                    </rect>
                  );
                })}
              </g>
            ))}
            <rect x={120 + sc.days * cw} y={16} width={cw} height={sc.markers.length * 26 + 4} fill="none" stroke="currentColor" strokeDasharray="3 3" opacity={0.6} />
          </svg>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setDay(Math.max(0, d - 1))} disabled={d === 0} aria-label="Previous day">‹</Button>
          <div className="min-w-0 flex-1"><Slider label="ICU day" value={d} min={0} max={sc.days} onChange={setDay} /></div>
          <Button variant="outline" onClick={() => setDay(Math.min(sc.days, d + 1))} disabled={d === sc.days} aria-label="Next day">›</Button>
        </div>
        <Verdict tone={out.tone} title={out.title}>{out.body}</Verdict>
        <p className="text-xs text-muted-foreground">How long? Expert panels suggested 1 to 4 days for patients with poor-prognosis solid tumors, 8 days for the sickest, and 10 to 12 days for those less ill. No fixed 48- or 72-hour rule exists. <Cite ids={['ls-shrime-2016']} /></p>
      </div>
    </Frame>
  );
}

/* ───────────────────────── 8. MAID map + eligibility ───────────────────────── */

const TILES: [string, number, number][] = [
  ['AK', 0, 0], ['ME', 10, 0], ['VT', 9, 1], ['NH', 10, 1],
  ['WA', 0, 2], ['ID', 1, 2], ['MT', 2, 2], ['ND', 3, 2], ['MN', 4, 2], ['IL', 5, 2], ['WI', 6, 2], ['MI', 7, 2], ['NY', 8, 2], ['RI', 9, 2], ['MA', 10, 2],
  ['OR', 0, 3], ['NV', 1, 3], ['WY', 2, 3], ['SD', 3, 3], ['IA', 4, 3], ['IN', 5, 3], ['OH', 6, 3], ['PA', 7, 3], ['NJ', 8, 3], ['CT', 9, 3],
  ['CA', 0, 4], ['UT', 1, 4], ['CO', 2, 4], ['NE', 3, 4], ['MO', 4, 4], ['KY', 5, 4], ['WV', 6, 4], ['VA', 7, 4], ['MD', 8, 4], ['DE', 9, 4],
  ['AZ', 1, 5], ['NM', 2, 5], ['KS', 3, 5], ['AR', 4, 5], ['TN', 5, 5], ['NC', 6, 5], ['SC', 7, 5], ['DC', 8, 5],
  ['OK', 3, 6], ['LA', 4, 6], ['MS', 5, 6], ['AL', 6, 6], ['GA', 7, 6],
  ['HI', 0, 7], ['TX', 3, 7], ['FL', 8, 7],
];
const MAID_PT: MaidPatient = { age: 68, prognosisMonths: 4, capacity: true, voluntary: true, selfAdminister: true, resident: false };
const MAID_PRESETS: { label: string; v: { st: string; p: MaidPatient } }[] = [
  { label: 'ALS, visiting Oregon', v: { st: 'OR', p: MAID_PT } },
  { label: 'Cancer, moved to New York last month', v: { st: 'NY', p: MAID_PT } },
  { label: 'Advanced dementia, prior written wish', v: { st: 'CO', p: { ...MAID_PT, capacity: false, resident: true } } },
  { label: 'Cannot swallow or self-administer', v: { st: 'CA', p: { ...MAID_PT, selfAdminister: false, resident: true } } },
  { label: 'Heart failure, prognosis 1 year', v: { st: 'NJ', p: { ...MAID_PT, prognosisMonths: 12, resident: true } } },
  { label: 'Terminal cancer in Florida', v: { st: 'FL', p: { ...MAID_PT, resident: true } } },
];

export function MaidMap() {
  const [st, setSt] = useState('OR');
  const [p, setP] = useState<MaidPatient>(MAID_PT);
  const jur = MAID.find((j) => j.id === st);
  const r = maidCheck(p, jur);
  const set = <K extends keyof MaidPatient>(k: K) => (v: MaidPatient[K]) => setP({ ...p, [k]: v });
  return (
    <Frame id="maid-map" title="Medical aid in dying: where and who" sub="13 states and DC allow a terminally ill adult with capacity to obtain a lethal prescription to take themselves (Dec 2026). Tap a state, then test a patient." src={['ls-maid-dwd', 'ls-ama-5-7', 'ls-glucksberg-1997']}>
      <div className="space-y-4">
        <Presets items={MAID_PRESETS} onPick={(v) => { setSt(v.st); setP(v.p); }} />
        <div className="overflow-x-auto">
          <svg viewBox="0 0 330 240" className="h-auto w-full min-w-[300px]" role="group" aria-label="US tile map: MAID jurisdictions highlighted">
            {TILES.map(([id, c, rr]) => {
              const j = MAID.find((m) => m.id === id);
              const sel = id === st;
              return (
                <g key={id} role="button" tabIndex={0} aria-pressed={sel} aria-label={`${id}${j ? `, MAID since ${j.year}` : ', MAID not legal'}`}
                  onClick={() => setSt(id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSt(id); } }} className="cursor-pointer focus:outline-none">
                  <rect x={c * 30 + 1} y={rr * 30 + 1} width={28} height={28} rx={4}
                    fill={j ? (j.residency ? 'hsl(320 60% 50%)' : 'hsl(280 60% 55%)') : 'hsl(var(--muted))'}
                    stroke={sel ? 'hsl(var(--foreground))' : 'none'} strokeWidth={2.5} />
                  <text x={c * 30 + 15} y={rr * 30 + 19} textAnchor="middle" fontSize={10} fontWeight={600} fill={j ? 'white' : 'currentColor'} pointerEvents="none">{id}</text>
                </g>
              );
            })}
          </svg>
        </div>
        <div className="flex flex-wrap gap-3 text-xs">
          <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-sm" style={{ background: 'hsl(320 60% 50%)' }} />MAID, residency required</span>
          <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-sm" style={{ background: 'hsl(280 60% 55%)' }} />MAID, no residency rule (OR, VT since 2023)</span>
          <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-sm bg-muted" />Not legal</span>
        </div>
        <div className="rounded-xl border p-2 text-sm" aria-live="polite">
          {jur ? <><b>{jur.name}</b>: in effect {jur.year}. {jur.how}.</> : <><b>{st}</b>: no MAID law. Assisting a suicide is a crime; there is no federal constitutional right (Glucksberg, Vacco).</>}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <Slider label="Age" value={p.age} min={15} max={95} unit=" y" onChange={set('age')} />
            <Slider label="Prognosis" value={p.prognosisMonths} min={1} max={24} unit=" mo" onChange={set('prognosisMonths')} />
          </div>
          <div className="space-y-1.5">
            <Toggle label="Has decision-making capacity now" on={p.capacity} onChange={set('capacity')} />
            <Toggle label="Request is voluntary" on={p.voluntary} onChange={set('voluntary')} />
            <Toggle label="Can self-administer" on={p.selfAdminister} onChange={set('selfAdminister')} />
            <Toggle label="State resident" on={p.resident} onChange={set('resident')} />
          </div>
        </div>
        <Verdict tone={r.ok ? 'ok' : 'stop'} title={r.ok ? 'Meets the core eligibility criteria' : 'Not eligible'}>
          <ul className="space-y-0.5">
            {r.fails.map((t) => <li key={t} className="flex gap-1"><X className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />{t}</li>)}
            {r.passes.map((t) => <li key={t} className="flex gap-1 opacity-80"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />{t}</li>)}
          </ul>
          {r.ok && <p className="mt-1">Next: two requests, waiting periods and a second physician's confirmation as the state requires. <Varies /></p>}
        </Verdict>
      </div>
    </Frame>
  );
}
