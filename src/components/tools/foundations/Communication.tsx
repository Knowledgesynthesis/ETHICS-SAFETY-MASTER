import { useState } from 'react';
import { CheckCircle2, Circle, RotateCcw, XCircle } from 'lucide-react';
import { Frame, Stat } from '../Frame';
import { Verdict, type Tone } from '@/components/ui/Controls';
import { Button } from '@/components/ui/Button';
import { Cite } from '@/components/ui/Cite';
import { cn } from '@/lib/utils';
import {
  NURSE, NURSE_ITEMS, OPTION_GRID, SDM_LINES, SITUATIONS, SPIKES, WHO,
  interpreterVerdict, nurseScore, sdmAudit, spikesScore, type NurseKey, type Situation, type Talk, type Who,
} from '@/lib/clinical/foundations';
import { Next, Presets } from './ui';
import { qMark, qWord, toneColor } from './helpers';

/* ═════════════ SPIKES simulator */
export function SpikesSim() {
  const [choices, setChoices] = useState<number[]>([]);
  const [stage, setStage] = useState(0);
  const done = stage >= SPIKES.length;
  const st = SPIKES[Math.min(stage, SPIKES.length - 1)];
  const chosen = choices[stage];
  const sc = spikesScore(choices);
  const reset = () => { setChoices([]); setStage(0); };
  const choose = (i: number) => setChoices((c) => { const n = [...c]; n[stage] = i; return n; });

  // six segments around a hexagon
  const seg = (i: number) => {
    const a0 = (Math.PI / 3) * i - Math.PI / 2 - Math.PI / 6; const a1 = a0 + Math.PI / 3;
    const R = 70; const r = 38; const c = 90;
    const p = (a: number, rr: number) => `${c + rr * Math.cos(a)},${c + rr * Math.sin(a)}`;
    const mid = (a0 + a1) / 2;
    return { d: `M${p(a0, r)} L${p(a0, R)} L${p(a1, R)} L${p(a1, r)} Z`, lx: c + 54 * Math.cos(mid), ly: c + 54 * Math.sin(mid) + 4 };
  };

  return (
    <Frame id="spikes-sim" title="SPIKES simulator" sub="Tell two parents their son has leukemia. Pick what you say at each step; they react." src={['fd-baile', 'fd-vitaltalk']}>
      <div className="grid gap-4 md:grid-cols-[180px_1fr]">
        <div className="min-w-0">
          <svg viewBox="0 0 180 180" className="mx-auto h-auto w-full max-w-[200px]" role="img" aria-label={`Progress: stage ${Math.min(stage + 1, 6)} of 6. Score ${sc.total} of ${sc.max}.`}>
            {SPIKES.map((s, i) => {
              const g = seg(i); const c = choices[i];
              const q = c === undefined ? -1 : s.options[c].q;
              return (
                <g key={s.key}>
                  <path d={g.d} fill={q < 0 ? 'hsl(var(--muted))' : toneColor(q)} stroke="hsl(var(--background))" strokeWidth={2} opacity={i === stage && !done ? 1 : q < 0 ? 0.6 : 0.9} />
                  <text x={g.lx} y={g.ly} textAnchor="middle" fontSize={13} fontWeight={700} fill={q < 0 ? 'currentColor' : 'white'}>{s.letter}{q >= 0 ? qMark(q) : ''}</text>
                </g>
              );
            })}
            <text x={90} y={88} textAnchor="middle" fontSize={18} fontWeight={700} fill="currentColor">{sc.total}/{sc.max}</text>
            <text x={90} y={104} textAnchor="middle" fontSize={9} fill="currentColor" opacity={0.7}>points</text>
          </svg>
          <ol className="mt-2 space-y-0.5 text-xs">
            {SPIKES.map((s, i) => (
              <li key={s.key} className={cn(i === stage && !done ? 'font-semibold' : 'text-muted-foreground')}>
                {s.letter}: {s.name}{choices[i] !== undefined ? ` (${qWord(s.options[choices[i]].q)})` : ''}
              </li>
            ))}
          </ol>
        </div>
        <div className="min-w-0">
          {!done ? (
            <div key={stage} className="fade-in">
              <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Step {stage + 1}: {st.letter} = {st.name}</div>
              <p className="mt-1 text-sm">{st.prompt}</p>
              <div className="mt-2 space-y-1.5" role="radiogroup" aria-label={`Choices for ${st.name}`}>
                {st.options.map((o, i) => {
                  const sel = chosen === i;
                  return (
                    <button key={i} type="button" role="radio" aria-checked={sel} disabled={chosen !== undefined && !sel}
                      onClick={() => chosen === undefined && choose(i)}
                      className={cn('w-full rounded-xl border px-3 py-2 text-left text-sm transition disabled:opacity-50', sel ? 'border-primary bg-primary/10' : 'hover:bg-muted')}>
                      {o.text}
                    </button>
                  );
                })}
              </div>
              {chosen !== undefined && (
                <div className="mt-3 space-y-2 fade-in">
                  <p className="rounded-xl bg-muted/60 p-3 text-sm italic">{st.options[chosen].reply}</p>
                  <Verdict tone={st.options[chosen].q === 2 ? 'ok' : st.options[chosen].q === 1 ? 'warn' : 'stop'} title={`${qWord(st.options[chosen].q)} ${st.name.toLowerCase()}`}>
                    {st.options[chosen].feedback}
                    {st.options[chosen].nurse && <span className="ml-1">({NURSE.find((n) => n.k === st.options[chosen].nurse)!.label})</span>}
                  </Verdict>
                  <div className="flex flex-wrap gap-2">
                    <Button onClick={() => setStage((s) => s + 1)}>{stage === SPIKES.length - 1 ? 'See results' : 'Next step'}</Button>
                    <Button variant="ghost" onClick={() => setChoices((c) => { const n = [...c]; n.length = stage; return n; })}>Try this step again</Button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3 fade-in">
              <div className="grid grid-cols-2 gap-2">
                <Stat label="Score" value={`${sc.total}/${sc.max}`} />
                <Stat label="Percent" value={`${sc.pct}%`} tone={toneColor(sc.pct >= 85 ? 2 : sc.pct >= 60 ? 1 : 0)} />
              </div>
              <Verdict tone={sc.weakest ? 'warn' : 'ok'} title={sc.weakest ? `Work on: ${sc.weakest}` : 'Every step was strong'}>
                In the original SPIKES survey only 26.1% of clinicians reported a consistent strategy for giving bad news; structure helps.
                <Next>{sc.weakest ? `Replay and try the strong option at ${sc.weakest}.` : 'Try NURSE match to practice responding to emotion.'}</Next>
              </Verdict>
              <Button variant="outline" onClick={reset}><RotateCcw className="h-4 w-4" aria-hidden />Start over</Button>
            </div>
          )}
        </div>
      </div>
    </Frame>
  );
}

/* ═════════════ NURSE match */
export function NurseMatch() {
  const [i, setI] = useState(0);
  const [picks, setPicks] = useState<number[]>([]);
  const [labels, setLabels] = useState<(NurseKey | null)[]>([]);
  const done = i >= NURSE_ITEMS.length;
  const it = NURSE_ITEMS[Math.min(i, NURSE_ITEMS.length - 1)];
  const pick = picks[i]; const label = labels[i] ?? null;
  const score = nurseScore(picks, labels);
  const bestType = it.replies[it.best].type as NurseKey;
  const learned = new Set(NURSE_ITEMS.map((x, j) => (labels[j] && labels[j] === x.replies[x.best].type ? labels[j] : null)).filter(Boolean));
  const reset = () => { setI(0); setPicks([]); setLabels([]); };

  return (
    <Frame id="nurse-match" title="NURSE match" sub="Pick the reply that responds to the emotion, then name the NURSE skill it uses." src={['fd-vitaltalk', 'fd-back2005']}>
      <div className="grid gap-4 md:grid-cols-[1fr_170px]">
        <div className="min-w-0">
          {!done ? (
            <div key={i} className="fade-in space-y-3">
              <div className="text-xs font-semibold text-muted-foreground">Statement {i + 1} of {NURSE_ITEMS.length}</div>
              <blockquote className="rounded-xl border-l-4 border-primary bg-muted/50 p-3 text-sm">{it.patient}</blockquote>
              <div className="space-y-1.5" role="radiogroup" aria-label="Choose the best reply">
                {it.replies.map((r, j) => {
                  const sel = pick === j; const reveal = pick !== undefined;
                  const good = j === it.best;
                  return (
                    <button key={j} type="button" role="radio" aria-checked={sel} disabled={reveal}
                      onClick={() => setPicks((p) => { const n = [...p]; n[i] = j; return n; })}
                      className={cn('flex w-full items-start gap-2 rounded-xl border px-3 py-2 text-left text-sm transition', !reveal && 'hover:bg-muted', reveal && good && 'border-emerald-500 bg-emerald-500/10', reveal && sel && !good && 'border-rose-500 bg-rose-500/10', reveal && !sel && !good && 'opacity-60')}>
                      {reveal && (good ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-label="best reply" /> : sel ? <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-label="blocks the emotion" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 opacity-30" aria-hidden />)}
                      <span>{r.text}{reveal && !good && <span className="ml-1 text-xs text-muted-foreground">(blocks)</span>}</span>
                    </button>
                  );
                })}
              </div>
              {pick !== undefined && (
                <div className="fade-in space-y-2">
                  <div className="text-sm font-medium">Which NURSE skill does the best reply use?</div>
                  <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="NURSE skill">
                    {NURSE.map((n) => {
                      const sel = label === n.k; const reveal = label !== null;
                      return (
                        <button key={n.k} type="button" role="radio" aria-checked={sel} disabled={reveal}
                          onClick={() => setLabels((l) => { const x = [...l]; x[i] = n.k; return x; })}
                          className={cn('rounded-lg border px-3 py-1.5 text-sm font-medium', reveal && n.k === bestType && 'border-emerald-500 bg-emerald-500/10', reveal && sel && n.k !== bestType && 'border-rose-500 bg-rose-500/10', !reveal && 'hover:bg-muted')}>
                          <span className="font-bold">{n.k}</span> {n.label}
                        </button>
                      );
                    })}
                  </div>
                  {label !== null && (
                    <Verdict tone={pick === it.best && label === bestType ? 'ok' : 'warn'} title={`${NURSE.find((n) => n.k === bestType)!.label}${pick === it.best ? '' : ': the best reply was a different one'}`}>
                      {it.why} Model phrase: {NURSE.find((n) => n.k === bestType)!.example}
                      <div className="mt-2"><Button onClick={() => setI((x) => x + 1)}>{i === NURSE_ITEMS.length - 1 ? 'See results' : 'Next statement'}</Button></div>
                    </Verdict>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3 fade-in">
              <div className="grid grid-cols-2 gap-2">
                <Stat label="Best reply chosen" value={`${score.best}/${score.total}`} />
                <Stat label="Skill named" value={`${score.labeled}/${score.total}`} />
              </div>
              <Verdict tone={score.best === score.total ? 'ok' : 'info'} title="Respond to emotion before adding data">
                Blocking moves (reassurance, correction, explaining the system) feel helpful but shut the emotion down. Avoid overclaiming ("I know exactly how you feel").
                <Next>Use one NURSE statement, then pause and let the person respond.</Next>
              </Verdict>
              <Button variant="outline" onClick={reset}><RotateCcw className="h-4 w-4" aria-hidden />Start over</Button>
            </div>
          )}
        </div>
        <div className="min-w-0">
          <svg viewBox="0 0 170 190" className="mx-auto h-auto w-full max-w-[200px]" role="img" aria-label={`NURSE skills named correctly: ${[...learned].join(', ') || 'none yet'}`}>
            {NURSE.map((n, j) => {
              const on = learned.has(n.k); const y = 8 + j * 36;
              return (
                <g key={n.k}>
                  <rect x={4} y={y} width={162} height={30} rx={8} fill={on ? 'hsl(200 70% 50%)' : 'hsl(var(--muted))'} className="transition-all" />
                  <text x={20} y={y + 20} fontSize={15} fontWeight={800} fill={on ? 'white' : 'currentColor'}>{n.k}</text>
                  <text x={40} y={y + 20} fontSize={11} fill={on ? 'white' : 'currentColor'} opacity={on ? 1 : 0.7}>{n.label}{on ? ' ✓' : ''}</text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </Frame>
  );
}

/* ═════════════ Shared decision-making */
const TALK_LABEL: Record<Talk, string> = { team: 'Team talk', option: 'Option talk', decision: 'Decision talk' };
const TALK_HUE: Record<Talk, number> = { team: 200, option: 160, decision: 260 };
const SDM_PRESETS: { v: string; l: string; ids: string[] }[] = [
  { v: 'directive', l: 'Directive visit', ids: ['h1', 'l8'] },
  { v: 'abandon', l: '"It\'s your call"', ids: ['l4', 'h2', 'h3'] },
  { v: 'partial', l: 'Options, no goals', ids: ['l1', 'l4', 'l5', 'l8'] },
  { v: 'full', l: 'Full three-talk', ids: SDM_LINES.filter((l) => l.talk !== 'hazard').map((l) => l.id) },
  { v: 'clear', l: 'Clear', ids: [] },
];

export function SdmThreeTalk() {
  const [sel, setSel] = useState<string[]>(['h1', 'l8']);
  const [preset, setPreset] = useState<string | null>('directive');
  const a = sdmAudit(sel);
  const flip = (id: string) => { setPreset(null); setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id])); };
  const talks: Talk[] = ['team', 'option', 'decision'];
  const tone: Tone = a.hazards.length ? 'stop' : a.score === a.max ? 'ok' : 'warn';
  return (
    <Frame id="sdm-three-talk" title="Three-talk builder" sub="Zoe, 20 months, has nonsevere unilateral AOM. Build the visit from the lines below; the bars show which talk is covered." src={['fd-elwyn', 'fd-aom']}>
      <Presets label="Sample visits" value={preset} options={SDM_PRESETS.map((p) => ({ v: p.v, l: p.l }))} onPick={(v) => { setPreset(v); setSel(SDM_PRESETS.find((p) => p.v === v)!.ids); }} />
      <div className="mt-3 grid gap-4 md:grid-cols-[1fr_220px]">
        <div className="min-w-0 space-y-1.5">
          {SDM_LINES.map((l) => {
            const on = sel.includes(l.id);
            return (
              <button key={l.id} type="button" aria-pressed={on} onClick={() => flip(l.id)}
                className={cn('flex w-full items-start gap-2 rounded-xl border px-3 py-2 text-left text-sm transition', on ? 'border-primary bg-primary/10' : 'hover:bg-muted')}>
                {on ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 opacity-40" aria-hidden />}
                <span>{l.text}</span>
              </button>
            );
          })}
        </div>
        <div className="min-w-0 space-y-3">
          <svg viewBox="0 0 220 150" className="h-auto w-full" role="img" aria-label={talks.map((t) => `${TALK_LABEL[t]} ${a.present[t]} of ${a.need[t]}`).join(', ')}>
            {talks.map((t, j) => {
              const x = 18 + j * 70; const h = 100 * (a.present[t] / a.need[t]);
              return (
                <g key={t}>
                  <rect x={x} y={10} width={44} height={100} rx={6} className="fill-muted" />
                  <rect x={x} y={110 - h} width={44} height={h} rx={6} fill={`hsl(${TALK_HUE[t]} 70% 50%)`} className="transition-all" />
                  <text x={x + 22} y={104} textAnchor="middle" fontSize={12} fontWeight={700} fill="currentColor">{a.present[t]}/{a.need[t]}</text>
                  <text x={x + 22} y={128} textAnchor="middle" fontSize={11} fill="currentColor">{TALK_LABEL[t].split(' ')[0]}</text>
                </g>
              );
            })}
            {a.hazards.length > 0 && <text x={110} y={146} textAnchor="middle" fontSize={10} fill="hsl(350 70% 50%)">− {a.hazards.length} for pitfalls</text>}
          </svg>
          <Verdict tone={tone} title={`Score ${a.score}/${a.max}`}>
            {a.hazards.length > 0 && <p>Pitfalls: {a.hazards.join('; ')}.</p>}
            {a.missingTasks.length > 0 ? <p className="mt-1">Missing: {a.missingTasks.slice(0, 3).join('; ')}{a.missingTasks.length > 3 ? ` and ${a.missingTasks.length - 3} more` : ''}.</p> : <p>All three talks covered.</p>}
            <Next>{a.missingTasks.length ? 'Add the missing line, then close with teach-back and a follow-up call.' : 'Arrange the 48-72 hour follow-up before they leave.'}</Next>
          </Verdict>
        </div>
      </div>
      <div className="mt-4 min-w-0">
        <div className="mb-1 text-sm font-semibold">Option grid (option talk) <Cite ids={['fd-aom']} /></div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-xs">
            <thead><tr className="border-b"><th className="py-1 pr-2">Question</th><th className="py-1 pr-2">Antibiotics now</th><th className="py-1">Watch and wait</th></tr></thead>
            <tbody>{OPTION_GRID.map((r) => <tr key={r.q} className="border-b align-top last:border-0"><td className="py-1.5 pr-2 font-medium">{r.q}</td><td className="py-1.5 pr-2">{r.antibiotics}</td><td className="py-1.5">{r.observe}</td></tr>)}</tbody>
          </table>
        </div>
      </div>
    </Frame>
  );
}

/* ═════════════ Interpreter check */
const VMARK = { ok: { m: '✓', l: 'OK', hue: 150 }, temp: { m: '!', l: 'Limited', hue: 38 }, no: { m: '✗', l: 'No', hue: 350 } } as const;
const SIT_SHORT: Record<Situation, string> = { routine: 'Routine', consent: 'Consent', emergency: 'Emergency*', 'patient-request': 'Patient asks*' };

export function InterpreterCheck() {
  const [cell, setCell] = useState<[Who, Situation]>(['minor', 'routine']);
  const v = interpreterVerdict(cell[0], cell[1]);
  const tone: Tone = v.v === 'ok' ? 'ok' : v.v === 'temp' ? 'warn' : 'stop';
  const presets: { v: string; l: string; c: [Who, Situation] }[] = [
    { v: 'a', l: '11-year-old at discharge', c: ['minor', 'routine'] },
    { v: 'b', l: 'Son in a code, none available', c: ['adult-family', 'emergency'] },
    { v: 'c', l: 'Patient asks for her son', c: ['adult-family', 'patient-request'] },
    { v: 'd', l: '"Some Spanish" consent', c: ['untested-clinician', 'consent'] },
    { v: 'e', l: 'Video interpreter, consent', c: ['qualified', 'consent'] },
  ];
  const cur = presets.find((p) => p.c[0] === cell[0] && p.c[1] === cell[1])?.v ?? null;
  return (
    <Frame id="interpreter-check" title="Who may interpret?" sub="Section 1557 rule, 45 CFR 92.201. Tap a cell to see the rule. Still in force in 2026." src={['fd-1557-201', 'fd-1557-4']}>
      <Presets label="Common situations" value={cur} options={presets.map((p) => ({ v: p.v, l: p.l }))} onPick={(x) => setCell(presets.find((p) => p.v === x)!.c)} />
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[520px] border-separate border-spacing-1 text-xs">
          <thead>
            <tr><th className="text-left font-medium text-muted-foreground">Who</th>{SITUATIONS.map((s) => <th key={s.id} className="font-medium" title={s.label}>{SIT_SHORT[s.id]}</th>)}</tr>
          </thead>
          <tbody>
            {WHO.map((w) => (
              <tr key={w.id}>
                <th scope="row" className="max-w-[180px] pr-1 text-left font-normal">{w.label}</th>
                {SITUATIONS.map((s) => {
                  const r = interpreterVerdict(w.id, s.id); const mk = VMARK[r.v];
                  const sel = cell[0] === w.id && cell[1] === s.id;
                  return (
                    <td key={s.id} className="p-0">
                      <button type="button" aria-pressed={sel} aria-label={`${w.label}, ${s.label}: ${mk.l}`} onClick={() => setCell([w.id, s.id])}
                        className={cn('flex h-10 w-full items-center justify-center gap-1 rounded-lg text-xs font-semibold transition', sel && 'ring-2 ring-primary ring-offset-1 ring-offset-background')}
                        style={{ background: `hsl(${mk.hue} 70% 50% / ${sel ? 0.35 : 0.18})` }}>
                        <span aria-hidden>{mk.m}</span>{mk.l}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">*Emergency = imminent threat and no qualified interpreter immediately available. Patient asks = private request with a qualified interpreter present; the adult agrees; documented.</p>
      <div className="mt-3">
        <Verdict tone={tone} title={`${WHO.find((w) => w.id === cell[0])!.label}, ${SITUATIONS.find((s) => s.id === cell[1])!.label.toLowerCase()}: ${v.title}`}>
          <p>{v.why}</p>
          <Next>{v.v === 'ok' ? 'Document the interpreter\'s name or ID number.' : v.v === 'temp' ? 'Switch to a qualified interpreter as soon as one is available, and document why.' : 'Call the phone or video interpreter line; never ask the patient to bring someone.'}</Next>
          <div className="mt-2"><Cite ids={['fd-1557-201', 'fd-1557-vacatur', 'fd-flores2012']} /></div>
        </Verdict>
      </div>
    </Frame>
  );
}
