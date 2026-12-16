import { useEffect, useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { Frame } from '../Frame';
import { Segmented, Toggle, Verdict } from '@/components/ui/Controls';
import { Button } from '@/components/ui/Button';
import { Cite } from '@/components/ui/Cite';
import { cn } from '@/lib/utils';
import { WHO_DEFAULT, whoDecides, type Cap, type FlowNode, type WhoInput } from '@/lib/clinical/decisions';
import { Chip, Label, Presets, VariesBadge } from './ui';

const HUE = 265;
type Pos = { x: number; y: number; w: number; kind: 'q' | 'o'; text: string[] };

const ADULT: Partial<Record<FlowNode, Pos>> = {
  age: { x: 80, y: 30, w: 130, kind: 'q', text: ['Adult patient?'] },
  cap: { x: 80, y: 105, w: 130, kind: 'q', text: ['Capacity for', 'this decision?'] },
  'o-patient': { x: 372, y: 40, w: 150, kind: 'o', text: ['Patient decides'] },
  'u-emerg': { x: 232, y: 135, w: 104, kind: 'q', text: ['Emergency?'] },
  'o-emerg-u': { x: 372, y: 100, w: 150, kind: 'o', text: ['Treat now', '(implied consent)'] },
  'o-assess': { x: 372, y: 160, w: 150, kind: 'o', text: ['Assess, restore', 'capacity first'] },
  directive: { x: 80, y: 220, w: 130, kind: 'q', text: ['Valid directive', 'on point?'] },
  'o-directive': { x: 372, y: 220, w: 150, kind: 'o', text: ['Follow the', 'directive / POLST'] },
  emerg: { x: 80, y: 285, w: 130, kind: 'q', text: ['Emergency,', 'no time?'] },
  'o-emerg': { x: 372, y: 285, w: 150, kind: 'o', text: ['Treat now', '(implied consent)'] },
  agent: { x: 80, y: 350, w: 130, kind: 'q', text: ['Named health', 'care agent?'] },
  'o-agent': { x: 372, y: 350, w: 150, kind: 'o', text: ['Agent decides'] },
  guardian: { x: 80, y: 415, w: 130, kind: 'q', text: ['Court', 'guardian?'] },
  'o-guardian': { x: 372, y: 415, w: 150, kind: 'o', text: ['Guardian decides'] },
  statute: { x: 80, y: 480, w: 130, kind: 'q', text: ['Default-surrogate', 'ladder'] },
  'o-surrogate': { x: 372, y: 480, w: 150, kind: 'o', text: ['Top available', 'relative decides'] },
  tie: { x: 232, y: 545, w: 104, kind: 'q', text: ['Class split?'] },
  'o-tie': { x: 372, y: 545, w: 150, kind: 'o', text: ['Tie rule, then', 'ethics, then court'] },
  'o-unrep': { x: 80, y: 545, w: 130, kind: 'o', text: ['Unrepresented', 'process'] },
};
const ADULT_EDGES: [FlowNode, FlowNode, string][] = [
  ['age', 'cap', 'yes'], ['cap', 'o-patient', 'has'], ['cap', 'u-emerg', 'unsure'], ['u-emerg', 'o-emerg-u', 'yes'], ['u-emerg', 'o-assess', 'no'],
  ['cap', 'directive', 'lacks'], ['directive', 'o-directive', 'yes'], ['directive', 'emerg', 'no'], ['emerg', 'o-emerg', 'yes'], ['emerg', 'agent', 'no'],
  ['agent', 'o-agent', 'yes'], ['agent', 'guardian', 'no'], ['guardian', 'o-guardian', 'yes'], ['guardian', 'statute', 'no'],
  ['statute', 'o-surrogate', 'relative'], ['statute', 'tie', 'split'], ['tie', 'o-tie', ''], ['statute', 'o-unrep', 'nobody'],
];
const MINOR: Partial<Record<FlowNode, Pos>> = {
  age: { x: 80, y: 30, w: 130, kind: 'q', text: ['Adult patient?'] },
  'm-emerg': { x: 80, y: 115, w: 130, kind: 'q', text: ['Emergency,', 'parent unreachable?'] },
  'o-emerg-minor': { x: 372, y: 115, w: 150, kind: 'o', text: ['Treat now,', 'call parents ASAP'] },
  'm-self': { x: 80, y: 205, w: 130, kind: 'q', text: ['Emancipated or', 'minor-consent law?'] },
  'o-minor': { x: 372, y: 205, w: 150, kind: 'o', text: ['Minor consents'] },
  'o-parent': { x: 80, y: 295, w: 130, kind: 'o', text: ['Parent permission', '+ child assent'] },
};
const MINOR_EDGES: [FlowNode, FlowNode, string][] = [
  ['age', 'm-emerg', 'minor'], ['m-emerg', 'o-emerg-minor', 'yes'], ['m-emerg', 'm-self', 'no'], ['m-self', 'o-minor', 'yes'], ['m-self', 'o-parent', 'no'],
];

type PresetId = 'trauma' | 'jw' | 'agent' | 'delirium' | 'polst' | 'split' | 'teen';
const PRESETS: { id: PresetId; label: string; input: Partial<WhoInput>; story: string }[] = [
  { id: 'trauma', label: 'Unconscious trauma, no ID', input: { capacity: 'absent', emergency: true, spouse: false, children: false }, story: 'A 26-year-old arrives unconscious and hypotensive with a ruptured spleen; nobody knows who she is.' },
  { id: 'jw', label: 'Alert patient refusing blood', input: { capacity: 'present', emergency: true, spouse: true }, story: 'A capable Jehovah\'s Witness with a bleeding ulcer refuses transfusion; her husband begs you to transfuse.' },
  { id: 'agent', label: 'Named niece vs wife', input: { capacity: 'absent', agent: true, spouse: true }, story: 'A man intubated after a stroke named his niece in a health care power of attorney; his wife disagrees with her.' },
  { id: 'delirium', label: 'Delirious, refusing surgery', input: { capacity: 'uncertain', emergency: false, children: true }, story: 'An 81-year-old with a hip fracture, hypoxia and a UTI refuses surgery at night; surgery can wait a day.' },
  { id: 'polst', label: 'Home arrest with POLST', input: { capacity: 'absent', emergency: true, directive: true, spouse: true }, story: 'Paramedics find an 87-year-old pulseless; her husband shows a POLST marked Do Not Attempt Resuscitation.' },
  { id: 'split', label: 'Three children disagree', input: { capacity: 'absent', spouse: false, children: true, disagree: true }, story: 'A widower lacks capacity after cardiac arrest; his three adult children disagree about a tracheostomy.' },
  { id: 'teen', label: '15-year-old seeking STI care', input: { minor: true, minorSelf: true, emergency: false }, story: 'A 15-year-old asks for STI testing and treatment without her parents knowing.' },
];

const REL: { key: 'spouse' | 'children' | 'parents' | 'siblings' | 'friend'; label: string }[] = [
  { key: 'spouse', label: 'Spouse' }, { key: 'children', label: 'Adult children' }, { key: 'parents', label: 'Parents' }, { key: 'siblings', label: 'Siblings' }, { key: 'friend', label: 'Close friend' },
];

function Node({ p, lit, end }: { p: Pos; lit: boolean; end: boolean }) {
  const h = p.text.length > 1 ? 40 : 30;
  const fill = lit ? `hsl(${HUE} 70% 50% / ${end ? 0.32 : 0.16})` : 'hsl(var(--muted))';
  const stroke = lit ? `hsl(${HUE} 70% 50%)` : 'hsl(var(--border))';
  return (
    <g style={{ transition: 'opacity .3s' }} opacity={lit ? 1 : 0.55}>
      {p.kind === 'q'
        ? <rect x={p.x - p.w / 2} y={p.y - h / 2} width={p.w} height={h} rx={6} fill={fill} stroke={stroke} strokeWidth={lit ? 2 : 1} strokeDasharray={lit ? undefined : '0'} />
        : <rect x={p.x - p.w / 2} y={p.y - h / 2} width={p.w} height={h} rx={h / 2} fill={fill} stroke={stroke} strokeWidth={end ? 3 : lit ? 2 : 1} />}
      <text textAnchor="middle" fontSize={12} fill="hsl(var(--foreground))" fontWeight={end ? 700 : p.kind === 'o' ? 600 : 500}>
        {p.text.map((t, k) => <tspan key={k} x={p.x} y={p.y + (k - (p.text.length - 1) / 2) * 14 + 4}>{t}</tspan>)}
      </text>
    </g>
  );
}

function edgePts(a: Pos, b: Pos): [number, number, number, number] {
  const ha = a.text.length > 1 ? 20 : 15;
  const hb = b.text.length > 1 ? 20 : 15;
  if (Math.abs(a.x - b.x) < 2) return [a.x, a.y + ha, b.x, b.y - hb];
  const dir = b.x > a.x ? 1 : -1;
  return [a.x + dir * a.w / 2, a.y, b.x - dir * b.w / 2, b.y];
}

function Flow({ layout, edges, path, shown, outLabel }: { layout: Partial<Record<FlowNode, Pos>>; edges: [FlowNode, FlowNode, string][]; path: FlowNode[]; shown: number; outLabel?: string }) {
  const visible = path.slice(0, shown);
  const litEdge = (a: FlowNode, b: FlowNode) => { const i = visible.indexOf(a); return i >= 0 && visible[i + 1] === b; };
  const maxY = Math.max(...Object.values(layout).map((p) => p!.y)) + 30;
  const end = path[path.length - 1];
  return (
    <svg viewBox={`0 0 450 ${maxY}`} className="h-auto w-full" role="img" aria-label="Decision flowchart; the highlighted path shows who decides">
      <defs>
        <marker id="wd-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill="hsl(var(--muted-foreground))" />
        </marker>
        <marker id="wd-arrow-lit" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill={`hsl(${HUE} 70% 50%)`} />
        </marker>
      </defs>
      {edges.map(([a, b, l]) => {
        const pa = layout[a]; const pb = layout[b];
        if (!pa || !pb) return null;
        const [x1, y1, x2, y2] = edgePts(pa, pb);
        const lit = litEdge(a, b);
        return (
          <g key={`${a}-${b}`}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={lit ? `hsl(${HUE} 70% 50%)` : 'hsl(var(--muted-foreground) / .45)'} strokeWidth={lit ? 3 : 1.2} markerEnd={`url(#${lit ? 'wd-arrow-lit' : 'wd-arrow'})`} className={lit ? 'wd-flow' : undefined} />
            {l && <text x={(x1 + x2) / 2 + (x1 === x2 ? 6 : 0)} y={(y1 + y2) / 2 - 3} fontSize={10} fill="hsl(var(--muted-foreground))" textAnchor={x1 === x2 ? 'start' : 'middle'} fontWeight={lit ? 700 : 400}>{l}</text>}
          </g>
        );
      })}
      {(Object.entries(layout) as [FlowNode, Pos][]).map(([id, p]) => {
        const label = id === end && outLabel && id === 'o-surrogate' ? { ...p, text: ['Top class:', outLabel] } : p;
        return <Node key={id} p={label} lit={visible.includes(id)} end={id === end && shown >= path.length} />;
      })}
      <style>{'.wd-flow{stroke-dasharray:6 4;animation:wd-dash 1s linear infinite}@keyframes wd-dash{to{stroke-dashoffset:-20}}@media (prefers-reduced-motion: reduce){.wd-flow{animation:none}}'}</style>
    </svg>
  );
}

export function WhoDecides() {
  const [x, setX] = useState<WhoInput>(WHO_DEFAULT);
  const [preset, setPreset] = useState<PresetId | null>(null);
  const [shown, setShown] = useState(99);
  const r = useMemo(() => whoDecides(x), [x]);
  const set = (patch: Partial<WhoInput>) => { setX((v) => ({ ...v, ...patch })); setPreset(null); };
  const pathKey = r.path.join('>');
  useEffect(() => {
    setShown(1);
    const t = setInterval(() => setShown((s) => { if (s >= r.path.length) { clearInterval(t); return s; } return s + 1; }), 260);
    return () => clearInterval(t);
  }, [pathKey, r.path.length]);
  const pick = (id: PresetId) => { const p = PRESETS.find((q) => q.id === id)!; setX({ ...WHO_DEFAULT, spouse: false, children: false, ...p.input }); setPreset(id); };
  const tierLabel: Record<string, string> = { spouse: 'Spouse', children: 'Adult children', parents: 'Parents', siblings: 'Siblings', friend: 'Close friend' };
  const story = PRESETS.find((p) => p.id === preset)?.story;
  const NODE_TEXT: Partial<Record<FlowNode, string>> = {
    age: x.minor ? 'Minor' : 'Adult', cap: `Capacity: ${x.capacity}`, 'u-emerg': x.emergency ? 'Emergency: yes' : 'Emergency: no', directive: x.directive ? 'Directive on point: yes' : 'No directive on point',
    emerg: x.emergency ? 'Emergency: yes' : 'Not an emergency', agent: x.agent ? 'Agent named' : 'No agent', guardian: x.guardian ? 'Guardian appointed' : 'No guardian', statute: 'Default-surrogate ladder', tie: 'Top class split',
    'm-emerg': x.emergency ? 'Emergency: yes' : 'Not an emergency', 'm-self': x.minorSelf ? 'Minor may consent' : 'No minor-consent route',
  };

  return (
    <Frame id="who-decides" title="Who decides?" sub="Set the facts; the flowchart lights the legal path and names the decision-maker, the standard and the next step." src={['dc-ama-211', 'dc-ama-212', 'dc-ama-52', 'dc-demartino2017']}>
      <Presets items={PRESETS} active={preset} onPick={pick} />
      {story && <p className="fade-in mt-2 rounded-lg bg-muted/60 p-2 text-sm italic">{story}</p>}
      <div className="mt-3 grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="min-w-0 space-y-3">
          <Segmented label="Patient" value={x.minor ? 'minor' : 'adult'} options={[{ v: 'adult', l: 'Adult' }, { v: 'minor', l: 'Minor' }]} onChange={(v) => set({ minor: v === 'minor' })} />
          {x.minor ? (
            <div className="space-y-2">
              <Toggle label="Emergency, parent unreachable" on={x.emergency} onChange={(v) => set({ emergency: v })} />
              <Toggle label="Emancipated, or a minor-consent law covers this service" hint="e.g., STI care; which services and ages qualify varies by state" on={x.minorSelf} onChange={(v) => set({ minorSelf: v })} />
            </div>
          ) : (
            <>
              <Segmented<Cap> label="Capacity for this decision" value={x.capacity} options={[{ v: 'present', l: 'Has it' }, { v: 'uncertain', l: 'Uncertain' }, { v: 'absent', l: 'Lacks it' }]} onChange={(v) => set({ capacity: v })} />
              <div className="grid gap-2 sm:grid-cols-2">
                <Toggle label="Emergency" hint="Delay to reach anyone would cause serious harm" on={x.emergency} onChange={(v) => set({ emergency: v })} />
                <Toggle label="Valid directive covers this" hint="Living will on point, POLST or DNR" on={x.directive} onChange={(v) => set({ directive: v })} />
                <Toggle label="Named health care agent" hint="Durable power of attorney for health care" on={x.agent} onChange={(v) => set({ agent: v })} />
                <Toggle label="Court-appointed guardian" on={x.guardian} onChange={(v) => set({ guardian: v })} />
              </div>
              <div>
                <Label>Relatives and friends available</Label>
                <div className="flex flex-wrap gap-1.5">
                  {REL.map((q) => <Chip key={q.key} hue={HUE} on={x[q.key]} onClick={() => set({ [q.key]: !x[q.key] } as Partial<WhoInput>)}>{q.label}</Chip>)}
                </div>
              </div>
              <Toggle label="Family members disagree" on={x.disagree} onChange={(v) => set({ disagree: v })} />
            </>
          )}
        </div>
        <div className="min-w-0">
          <div className="rounded-xl border bg-background/40 p-2">
            <Flow layout={x.minor ? MINOR : ADULT} edges={x.minor ? MINOR_EDGES : ADULT_EDGES} path={r.path} shown={shown} outLabel={tierLabel[r.decider]} />
          </div>
          <div className="mt-1 flex items-center justify-between gap-2">
            <ol className="flex min-w-0 flex-wrap gap-1 text-[11px] text-muted-foreground" aria-label="Path taken">
              {r.path.filter((n) => !n.startsWith('o-')).map((n, k) => <li key={n} className="rounded bg-muted px-1.5 py-0.5">{k + 1}. {NODE_TEXT[n] ?? n}</li>)}
            </ol>
            <Button variant="ghost" className="shrink-0 px-2 py-1 text-xs" onClick={() => setShown(1)} aria-label="Replay the path animation"><RotateCcw className="h-3.5 w-3.5" /> Replay</Button>
          </div>
        </div>
      </div>
      <div className="mt-3">
        <Verdict tone={r.tone} title={r.who}>
          <div className="space-y-1.5">
            <p><b>Standard:</b> {r.standard}<VariesBadge show={r.varies} /></p>
            <p><b>Rule:</b> {r.rule}</p>
            <p className={cn('rounded-lg bg-background/60 p-2 text-foreground')}><b>Best next step:</b> {r.next}</p>
            <Cite ids={r.src} />
          </div>
        </Verdict>
      </div>
    </Frame>
  );
}
