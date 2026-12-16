import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, CheckCircle2, Circle, Pause, Play, Plus, X } from 'lucide-react';
import { Frame, Stat } from '../Frame';
import { Slider, Verdict, type Tone } from '@/components/ui/Controls';
import { Button } from '@/components/ui/Button';
import { Cite } from '@/components/ui/Cite';
import { cn } from '@/lib/utils';
import { CANDOR_MARKS, DISCLOSURE_ELEMENTS, IDEAL_ORDER, candorPhase, disclosureScore, timeScale } from '@/lib/clinical/foundations';
import { Next, Presets } from './ui';

/* ═════════════ Disclosure builder */
// pool order mixes good and harmful moves so the list itself gives nothing away
const POOL = ['apology', 'speculate', 'facts', 'minimize', 'prevent', 'blame', 'harm', 'follow', 'legal', 'now'];
const DPRESETS: { v: string; l: string; seq: string[] }[] = [
  { v: 'model', l: 'Model disclosure', seq: [...IDEAL_ORDER] },
  { v: 'hedge', l: 'Hedged', seq: ['minimize', 'now', 'legal'] },
  { v: 'blame', l: 'Blame first', seq: ['blame', 'facts', 'apology', 'speculate'] },
  { v: 'late', l: 'Apology last', seq: ['facts', 'harm', 'now', 'prevent', 'follow', 'apology'] },
  { v: 'clear', l: 'Start empty', seq: [] },
];
const el = (id: string) => DISCLOSURE_ELEMENTS.find((e) => e.id === id)!;

export function DisclosureBuilder() {
  const [seq, setSeq] = useState<string[]>([]);
  const [preset, setPreset] = useState<string | null>('clear');
  const [reveal, setReveal] = useState(false);
  const s = disclosureScore(seq);
  const edit = (f: (x: string[]) => string[]) => { setPreset(null); setSeq(f); };
  const move = (i: number, d: number) => edit((x) => { const n = [...x]; const j = i + d; if (j < 0 || j >= n.length) return n; [n[i], n[j]] = [n[j], n[i]]; return n; });
  const tone: Tone = s.hazards.length ? 'stop' : s.score === s.max ? 'ok' : seq.length ? 'warn' : 'info';
  const W = 300;
  return (
    <Frame id="disclosure-builder" title="Disclosure builder" sub="Amara, 4, got ten times the intended morphine dose and needed naloxone. Build what you will say to her parents, in order." src={['fd-ama-8-6', 'fd-candor-m5']}>
      <Presets label="Examples" value={preset} options={DPRESETS.map((p) => ({ v: p.v, l: p.l }))} onPick={(v) => { setPreset(v); setSeq(DPRESETS.find((p) => p.v === v)!.seq); }} />
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div className="min-w-0">
          <div className="mb-1 text-sm font-semibold">Moves you could make</div>
          <div className="space-y-1.5">
            {POOL.map((id) => {
              const used = seq.includes(id); const e = el(id);
              return (
                <button key={id} type="button" disabled={used} onClick={() => edit((x) => [...x, id])}
                  className="flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm transition hover:bg-muted disabled:opacity-40">
                  <Plus className="h-4 w-4 shrink-0" aria-hidden /><span>{e.label}</span><span className="sr-only">{used ? '(added)' : '(add)'}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="min-w-0">
          <div className="mb-1 text-sm font-semibold">Your conversation ({seq.length})</div>
          {seq.length === 0 && <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">Tap moves on the left to add them here, then reorder.</p>}
          <ol className="space-y-1.5" aria-live="polite">
            {seq.map((id, i) => {
              const e = el(id);
              return (
                <li key={id} className={cn('rounded-xl border p-2 text-sm', !e.good && 'border-rose-500/50 bg-rose-500/5')}>
                  <div className="flex items-center gap-1">
                    <span className="w-5 shrink-0 text-xs font-bold text-muted-foreground">{i + 1}.</span>
                    <span className={cn('min-w-0 flex-1', !e.good && 'line-through decoration-rose-500/60')}>{e.label}</span>
                    <button type="button" aria-label={`Move ${e.label} up`} onClick={() => move(i, -1)} className="rounded p-1 hover:bg-muted disabled:opacity-30" disabled={i === 0}><ArrowUp className="h-4 w-4" /></button>
                    <button type="button" aria-label={`Move ${e.label} down`} onClick={() => move(i, 1)} className="rounded p-1 hover:bg-muted disabled:opacity-30" disabled={i === seq.length - 1}><ArrowDown className="h-4 w-4" /></button>
                    <button type="button" aria-label={`Remove ${e.label}`} onClick={() => edit((x) => x.filter((y) => y !== id))} className="rounded p-1 hover:bg-muted"><X className="h-4 w-4" /></button>
                  </div>
                  {!e.good && <p className="ml-6 mt-1 text-xs text-rose-700 dark:text-rose-300">{e.detail}</p>}
                  {e.good && reveal && e.model && <p className="ml-6 mt-1 text-xs italic text-muted-foreground">{e.model}</p>}
                </li>
              );
            })}
          </ol>
        </div>
      </div>
      <svg viewBox={`0 0 ${W} 46`} className="mt-4 h-auto w-full" role="img" aria-label={`Core elements present: ${IDEAL_ORDER.filter((x) => seq.includes(x)).length} of 6`}>
        {IDEAL_ORDER.map((id, i) => {
          const on = seq.includes(id); const x = 4 + i * (W - 8) / 6; const w = (W - 8) / 6 - 4;
          return (
            <g key={id}>
              <rect x={x} y={4} width={w} height={22} rx={5} fill={on ? 'hsl(230 70% 55%)' : 'hsl(var(--muted))'} className="transition-all" />
              <text x={x + w / 2} y={19} textAnchor="middle" fontSize={9} fontWeight={600} fill={on ? 'white' : 'currentColor'}>{on ? '✓ ' : ''}{['Facts', 'Harm', 'Sorry', 'Now', 'Prevent', 'Follow'][i]}</text>
            </g>
          );
        })}
        <text x={4} y={42} fontSize={9} fill="currentColor" opacity={0.7}>Ideal order, left to right: facts first, follow-up last</text>
      </svg>
      <div className="mt-2 grid gap-3 sm:grid-cols-[140px_1fr]">
        <Stat label="Score" value={`${s.score}/${s.max}`} tone={s.hazards.length ? 'hsl(350 70% 50%)' : undefined} />
        <Verdict tone={tone} title={s.score === s.max ? 'Complete and in a sound order' : seq.length ? 'Not there yet' : 'Build your disclosure'}>
          {s.missing.length > 0 && <p>Missing: {s.missing.map((m) => el(m).label.toLowerCase()).join('; ')}.</p>}
          {s.hazards.length > 0 && <p className="mt-1">Remove: {s.hazards.map((m) => el(m).label).join('; ')} (−2 each).</p>}
          {s.missing.length === 0 && !s.orderOk && <p className="mt-1">Reorder: lead with the facts, apologize early, end with follow-up.</p>}
          <Next>{s.score === s.max ? 'Document only the facts discussed and the follow-up plan.' : 'Patients want what happened, why, how harm will be mitigated, how it will be prevented, and an apology.'}</Next>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Button variant="outline" className="px-3 py-1 text-xs" onClick={() => setReveal((r) => !r)} aria-pressed={reveal}>{reveal ? 'Hide model words' : 'Show model words'}</Button>
            <Cite ids={['fd-ama-8-6', 'fd-gallagher2003', 'fd-candor-m5']} />
          </div>
        </Verdict>
      </div>
    </Frame>
  );
}

/* ═════════════ CANDOR timeline */
const MAXH = 1800;
const posToH = (p: number) => (Math.pow(1 + MAXH * 4, p / 100) - 1) / 4;
const hToPos = (h: number) => Math.round(100 * timeScale(h, MAXH));
const fmt = (h: number) => (h < 1 ? `${Math.round(h * 60)} min` : h < 48 ? `${h.toFixed(h < 10 ? 1 : 0)} h` : `${Math.round(h / 24)} days (${(h / 168).toFixed(1)} weeks)`);
const JUMPS = [{ v: '45m', l: '45 min', h: 0.75 }, { v: '2h', l: '2 hours', h: 2 }, { v: '4d', l: '4 days', h: 96 }, { v: '7w', l: '7 weeks', h: 49 * 24 }, { v: '10w', l: '10 weeks', h: 70 * 24 }];

export function CandorTimeline() {
  const [pos, setPos] = useState(hToPos(0.75));
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setPos((p) => { if (p >= 100) { setPlaying(false); return 100; } return p + 1; }), 80);
    return () => clearInterval(t);
  }, [playing]);
  const h = posToH(pos);
  const k = candorPhase(h);
  const next = CANDOR_MARKS[k + 1];
  const cur = CANDOR_MARKS[k];
  const W = 320; const X = (hh: number) => 12 + timeScale(hh, MAXH) * (W - 24);
  const jump = JUMPS.find((j) => Math.abs(hToPos(j.h) - pos) < 1)?.v ?? null;
  return (
    <Frame id="candor-timeline" title="CANDOR clock" sub="Slide through time after a harmful event is identified. The scale is logarithmic so minutes and weeks both fit." src={['fd-candor-m1', 'fd-candor-m4']}>
      <Presets label="Jump to" value={jump} options={JUMPS.map((j) => ({ v: j.v, l: j.l }))} onPick={(v) => { setPlaying(false); setPos(hToPos(JUMPS.find((j) => j.v === v)!.h)); }} />
      <svg viewBox={`0 0 ${W} 92`} className="mt-3 h-auto w-full" role="img" aria-label={`Time since event: ${fmt(h)}. Last milestone reached: ${cur.label}.`}>
        <line x1={12} y1={40} x2={W - 12} y2={40} stroke="currentColor" strokeOpacity={0.25} strokeWidth={4} strokeLinecap="round" />
        <line x1={12} y1={40} x2={X(h)} y2={40} stroke="hsl(230 70% 55%)" strokeWidth={4} strokeLinecap="round" />
        {CANDOR_MARKS.map((m, i) => {
          const x = X(m.h); const on = h >= m.h; const up = i % 2 === 0;
          return (
            <g key={m.label}>
              <circle cx={x} cy={40} r={i === k ? 7 : 5} fill={on ? 'hsl(230 70% 55%)' : 'hsl(var(--background))'} stroke={on ? 'hsl(230 70% 55%)' : 'currentColor'} strokeOpacity={on ? 1 : 0.5} strokeWidth={2} />
              <text x={x} y={up ? 24 : 64} textAnchor={i === 0 ? 'start' : i === CANDOR_MARKS.length - 1 ? 'end' : 'middle'} fontSize={10} fontWeight={i === k ? 700 : 500} fill="currentColor" opacity={on ? 1 : 0.6}>{m.short}</text>
            </g>
          );
        })}
        <polygon points={`${X(h) - 5},86 ${X(h) + 5},86 ${X(h)},78`} fill="hsl(230 70% 55%)" />
      </svg>
      <div className="mt-1 flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1"><Slider label="Time since identification" value={pos} min={0} max={100} onChange={(v) => { setPlaying(false); setPos(v); }} hint={fmt(h)} /></div>
        <Button variant="outline" onClick={() => { if (pos >= 100) setPos(0); setPlaying((p) => !p); }} aria-label={playing ? 'Pause' : 'Play'}>
          {playing ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}{playing ? 'Pause' : 'Play'}
        </Button>
      </div>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <ol className="min-w-0 space-y-1 text-sm">
          {CANDOR_MARKS.map((m, i) => (
            <li key={m.label} className={cn('flex items-start gap-2', i === k ? 'font-semibold' : h < m.h && 'text-muted-foreground')}>
              {h >= m.h ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-label="reached" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 opacity-40" aria-label="not yet" />}
              <span><span className="tabular-nums">{m.short}</span>: {m.label}</span>
            </li>
          ))}
        </ol>
        <Verdict tone={k <= 1 ? 'warn' : 'info'} title={`${fmt(h)}: ${cur.label}`}>
          <p>{cur.detail}</p>
          {next && <Next>{next.label} {next.h <= 1 ? `by ${next.short}` : next.h <= 72 ? `by ${next.short}` : 'comes next'}.</Next>}
          <p className="mt-1 text-xs opacity-80">Business days are converted at 5 per 7 calendar days, without holidays.</p>
          <div className="mt-2"><Cite ids={cur.src} /></div>
        </Verdict>
      </div>
    </Frame>
  );
}
