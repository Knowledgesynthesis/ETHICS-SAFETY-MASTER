import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Cite } from '@/components/ui/Cite';
import { Verdict } from '@/components/ui/Controls';
import { CL_NODES, CL_SCENARIOS, type ClChoice } from '@/lib/clinical/safetyB';
import { Frame, Stat } from '../Frame';
import { Presets, Tag } from './shared';

const TOOL_HUE: Record<string, number> = { 'Check-back': 200, 'Call-out': 120, CUS: 40, 'Two-challenge': 0 };

export function ClosedLoop() {
  const [si, setSi] = useState(0);
  const sc = CL_SCENARIOS[si];
  const [node, setNode] = useState(sc.start);
  const [path, setPath] = useState<{ from: string; c: ClChoice }[]>([]);
  const n = CL_NODES[node];
  const last = path[path.length - 1];
  const good = path.filter((p) => p.c.good).length;
  const reset = (i = si) => { setSi(i); setNode(CL_SCENARIOS[i].start); setPath([]); };
  const choose = (c: ClChoice) => { setPath([...path, { from: node, c }]); setNode(c.next); };

  return (
    <Frame id="closed-loop" title="Closed-loop communication drill" sub="Choose what you say. Each line shows which TeamSTEPPS tool it uses, or what it misses." src={sc.src}>
      <Presets items={CL_SCENARIOS.map((x) => ({ label: x.label, v: x.id }))} active={si} onPick={(_, i) => reset(i)} label="Scenario" />

      <svg viewBox="0 0 340 50" className="mt-3 w-full h-auto" role="img" aria-label={`${path.length} decisions so far, ${good} closed the loop`}>
        <line x1="14" y1="22" x2="326" y2="22" stroke="hsl(var(--foreground))" strokeOpacity=".2" strokeWidth="2" />
        {[...path, null].slice(0, 6).map((p, i) => {
          const x = 20 + i * 60;
          const end = !p && n.end;
          const fill = p ? (p.c.good ? 'hsl(150 60% 42%)' : 'hsl(0 72% 52%)') : end ? (n.end!.tone === 'ok' ? 'hsl(150 60% 42%)' : n.end!.tone === 'warn' ? 'hsl(40 85% 50%)' : 'hsl(0 72% 52%)') : 'hsl(220 10% 60% / .5)';
          return (
            <g key={i}>
              <circle cx={x} cy="22" r="10" fill={fill} />
              <text x={x} y="26" fontSize="10" textAnchor="middle" fill="white">{p ? (p.c.good ? '✓' : '✕') : end ? '■' : '…'}</text>
              {p?.c.tool && <text x={x} y="46" fontSize="8" textAnchor="middle" fill="currentColor">{p.c.tool}</text>}
            </g>
          );
        })}
      </svg>

      {last && (
        <div className="mt-2 rounded-xl bg-muted/60 p-3 text-sm" aria-live="polite">
          <div className="flex flex-wrap items-center gap-2">
            <b>{last.c.good ? 'Good move.' : 'Loop left open.'}</b>
            {last.c.tool && <Tag hue={TOOL_HUE[last.c.tool] ?? 220}>{last.c.tool}</Tag>}
          </div>
          <p className="mt-1">{last.c.feedback}</p>
        </div>
      )}

      {n.end ? (
        <div className="mt-3 space-y-3">
          <Verdict tone={n.end.tone} title={n.end.title}>{n.end.body}</Verdict>
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Decisions" value={path.length} />
            <Stat label="Closed-loop choices" value={`${good}/${path.length}`} />
          </div>
          <div className="rounded-xl border p-3 text-sm">
            <b>The tools:</b> <i>Call-out</i> states critical information to the whole team. <i>Check-back</i>: sender states, receiver repeats, sender confirms. <i>CUS</i>: "I am Concerned, I am Uncomfortable, this is a Safety issue." <i>Two-challenge rule</i>: voice the concern at least twice, then take stronger action up the chain of command; anyone may stop the line. <Cite ids={['sb-teamstepps-pg', 'sb-cus', 'sb-two-challenge']} />
          </div>
          <Button variant="outline" onClick={() => reset()}><RotateCcw className="h-4 w-4" /> Run again</Button>
        </div>
      ) : (
        <div className="mt-3">
          <div className="text-xs font-semibold text-muted-foreground">{n.speaker}</div>
          <div className="mt-0.5 rounded-xl border-l-4 border-primary bg-primary/5 px-3 py-2 font-medium">{n.line}</div>
          <div className="mt-3 grid gap-2">
            {n.choices.map((c) => (
              <button key={c.text} type="button" onClick={() => choose(c)} className="rounded-xl border p-2.5 text-left text-sm transition hover:border-primary hover:bg-primary/5">{c.text}</button>
            ))}
          </div>
        </div>
      )}
    </Frame>
  );
}
