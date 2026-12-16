import { useMemo, useState } from 'react';
import { BellRing, Check, RotateCcw, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Cite } from '@/components/ui/Cite';
import { Toggle, Verdict } from '@/components/ui/Controls';
import { cn } from '@/lib/utils';
import { acceptAfterRepeats, alertMetrics, alertStream, tierStream, pct } from '@/lib/clinical/safetyB';
import { Frame, Stat } from '../Frame';
import { Presets } from './shared';

const PRESETS = [
  { label: 'Day shift: 16 alerts, 3 critical', v: { seed: 5, n: 16, crit: 3 } },
  { label: 'Busy night: 24 alerts, 2 critical', v: { seed: 17, n: 24, crit: 2 } },
  { label: 'Admissions rush: 30 alerts, 4 critical', v: { seed: 41, n: 30, crit: 4 } },
  { label: 'Quiet: 10 alerts, 3 critical', v: { seed: 3, n: 10, crit: 3 } },
];

export function AlertFatigue() {
  const [pi, setPi] = useState(0);
  const [tiered, setTiered] = useState(false);
  const [dec, setDec] = useState<Record<number, 'accept' | 'override'>>({});
  const cfg = PRESETS[pi].v;
  const stream = useMemo(() => alertStream(cfg.seed, cfg.n, cfg.crit), [cfg]);
  const { interruptive, passive } = tierStream(stream, tiered);
  const idx = interruptive.findIndex((a) => !dec[a.id]);
  const cur = idx >= 0 ? interruptive[idx] : null;
  const m = alertMetrics(interruptive, dec);
  const allCrit = stream.filter((a) => a.critical).length;
  const missed = stream.filter((a) => a.critical && dec[a.id] === 'override').length;
  const done = !cur;

  const reset = (i = pi, t = tiered) => { setPi(i); setTiered(t); setDec({}); };
  const act = (d: 'accept' | 'override') => cur && setDec({ ...dec, [cur.id]: d });

  return (
    <Frame id="alert-fatigue" title="Alert fatigue" sub="Work through a shift of order alerts. Accept or override each, then see what slipped through." src={['sb-vandersijs2006', 'sb-ancker2017', 'sb-psnet-alert']}>
      <div className="grid gap-2 sm:grid-cols-[1.6fr_1fr]">
        <Presets items={PRESETS} active={pi} onPick={(_, i) => reset(i)} label="Shift" />
        <Toggle label="Tier alerts by severity" hint="Only high-severity alerts interrupt" on={tiered} onChange={(v) => reset(pi, v)} />
      </div>

      <svg viewBox="0 0 320 36" className="mt-3 w-full h-auto" role="img" aria-label={`${stream.length} alerts this shift; ${allCrit} critical`}>
        {stream.map((a, i) => {
          const w = 320 / stream.length;
          const d = dec[a.id];
          const isPassive = tiered && !a.critical;
          const fill = isPassive ? 'hsl(220 10% 60% / .35)' : !d ? 'hsl(220 10% 60% / .6)' : a.critical ? (d === 'accept' ? 'hsl(150 60% 42%)' : 'hsl(0 75% 50%)') : (d === 'accept' ? 'hsl(40 80% 55%)' : 'hsl(220 10% 45%)');
          return (
            <g key={a.id}>
              <rect x={i * w + 1} y={a.critical ? 4 : 12} width={w - 2} height={a.critical ? 24 : 16} rx="2" fill={fill} />
              {cur?.id === a.id && <rect x={i * w} y="1" width={w} height="30" rx="3" fill="none" stroke="hsl(var(--foreground))" strokeWidth="1.5" />}
            </g>
          );
        })}
      </svg>
      <div className="flex flex-wrap gap-x-3 text-[11px] text-muted-foreground"><span>tall bar = critical</span><span className="text-emerald-600">accepted critical</span><span className="text-rose-600">overridden critical</span><span className="text-amber-600">accepted low-value</span>{tiered && <span>faint = moved to passive list</span>}</div>

      {cur ? (
        <div className="mt-3 rounded-xl border-2 border-amber-500/50 bg-amber-500/5 p-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground"><BellRing className="h-4 w-4" /> Alert {idx + 1} of {interruptive.length}{cur.repeat && <span className="rounded bg-muted px-1.5">repeat</span>}</div>
          <div className="mt-1 font-medium">{cur.text}</div>
          <div className="mt-3 flex gap-2">
            <Button onClick={() => act('accept')}><Check className="h-4 w-4" /> Accept (change order)</Button>
            <Button variant="outline" onClick={() => act('override')}><X className="h-4 w-4" /> Override</Button>
          </div>
        </div>
      ) : null}

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Interruptions" value={interruptive.length} />
        <Stat label="Override rate" value={m.answered ? pct(m.overrideRate) : '–'} />
        <Stat label="Critical missed" value={`${missed}/${allCrit}`} tone={missed ? 'hsl(0 72% 50%)' : undefined} />
        <Stat label="Signal (critical share)" value={pct(m.signal)} />
      </div>

      {done && (
        <div className="fade-in mt-3 space-y-3" aria-live="polite">
          <Verdict tone={missed ? 'stop' : tiered ? 'ok' : 'warn'} title={missed ? `${missed} critical alert${missed > 1 ? 's' : ''} overridden` : tiered ? 'Tiering kept every interruption meaningful' : 'No critical alert missed, but most interruptions were noise'}>
            {tiered
              ? `Only the ${interruptive.length} high-severity alerts interrupted; ${passive.length} low-value ones went to a passive list. `
              : `Only ${allCrit} of ${stream.length} alerts (${pct(allCrit / stream.length)}) mattered. `}
            Clinicians override 49%-96% of drug safety alerts, and acceptance drops about 30% with each repeat reminder. Interrupt only for high severity, suppress repeats and tune rules to the site.
            <Cite ids={['sb-vandersijs2006', 'sb-ancker2017', 'sb-psnet-alert']} className="ml-1" />
          </Verdict>
          <div className="rounded-xl bg-muted/50 p-3">
            <div className="text-sm font-semibold">Acceptance after repeated reminders (from 50%, −30% per repeat)</div>
            <svg viewBox="0 0 300 80" className="mt-1 w-full h-auto" role="img" aria-label="Acceptance falls from 50% to about 8% after five repeats">
              {[0, 1, 2, 3, 4, 5].map((r) => {
                const v = acceptAfterRepeats(0.5, r);
                return (
                  <g key={r}>
                    <rect x={20 + r * 46} y={70 - v * 120} width="30" height={v * 120} rx="3" fill="hsl(95 55% 45%)" />
                    <text x={35 + r * 46} y={66 - v * 120} fontSize="9" textAnchor="middle" fill="currentColor">{pct(v)}</text>
                    <text x={35 + r * 46} y="79" fontSize="9" textAnchor="middle" fill="currentColor">{r === 0 ? 'first' : `+${r}`}</text>
                  </g>
                );
              })}
            </svg>
            <p className="text-xs text-muted-foreground">Illustration of the Ancker 2017 effect size applied to a 50% starting rate. Monitor alarms show the same problem: one set of ICU monitors produced more than 2 million alerts in a month. <Cite ids={['sb-ancker2017', 'sb-psnet-alert']} /></p>
          </div>
          <Button variant="outline" onClick={() => reset()}><RotateCcw className="h-4 w-4" /> Run the shift again</Button>
        </div>
      )}
      <p className={cn('mt-2 text-xs text-muted-foreground', done && 'hidden')}>Tip: run once untiered, then turn on tiering and run the same shift.</p>
    </Frame>
  );
}
