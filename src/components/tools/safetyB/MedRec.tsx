import { useMemo, useState } from 'react';
import { Eye, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Cite } from '@/components/ui/Cite';
import { Segmented, Verdict } from '@/components/ui/Controls';
import { cn } from '@/lib/utils';
import { REC_CASES, medBase, reconcile, type DiscKind, type Med } from '@/lib/clinical/safetyB';
import { Frame, Stat } from '../Frame';
import { Presets, Tag } from './shared';

const KIND: Record<DiscKind, { label: string; hue: number }> = {
  omission: { label: 'Omission', hue: 0 },
  duplication: { label: 'Duplication', hue: 280 },
  dose: { label: 'Dose or form change', hue: 40 },
  interaction: { label: 'Interaction', hue: 330 },
  new: { label: 'New drug', hue: 200 },
};

export function MedRec() {
  const [ci, setCi] = useState(0);
  const [step, setStep] = useState<'admit' | 'discharge'>('admit');
  const [flags, setFlags] = useState<Set<string>>(new Set());
  const [shown, setShown] = useState(false);
  const c = REC_CASES[ci];
  const left: Med[] = c.home;
  const right: Med[] = step === 'admit' ? c.admit : c.discharge;
  const discs = useMemo(() => reconcile(left, right, c.interactions), [left, right, c]);
  const truth = new Set(discs.map((d) => medBase(d.drug)));
  const hits = [...flags].filter((f) => truth.has(f)).length;
  const falseF = [...flags].filter((f) => !truth.has(f)).length;

  const reset = () => { setFlags(new Set()); setShown(false); };
  const flip = (m: Med) => {
    if (shown) return;
    const b = medBase(m.drug);
    const n = new Set(flags);
    if (n.has(b)) n.delete(b); else n.add(b);
    setFlags(n);
  };

  const rowH = 26, top = 24;
  const H = top + Math.max(left.length, right.length) * rowH + 6;
  const yL = (i: number) => top + i * rowH + 12;
  const rIdx = (m: Med) => right.findIndex((x) => medBase(x.drug) === medBase(m.drug));

  const List = ({ meds, title }: { meds: Med[]; title: string }) => (
    <div>
      <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</div>
      <ul className="space-y-1">
        {meds.map((m) => {
          const on = flags.has(medBase(m.drug));
          const bad = shown && truth.has(medBase(m.drug));
          return (
            <li key={m.drug}>
              <button type="button" onClick={() => flip(m)} aria-pressed={on}
                className={cn('w-full rounded-lg border px-2 py-1 text-left text-sm transition', !shown && 'hover:bg-muted', on && 'border-amber-500 bg-amber-400/15', bad && on && 'border-emerald-600 bg-emerald-500/10', bad && !on && 'border-rose-600 bg-rose-500/10')}>
                <span className="font-medium">{m.drug}</span> <span className="text-muted-foreground">{m.dose}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );

  return (
    <Frame id="med-rec" title="Medication reconciliation" sub="Compare the home list with the new list. Tap every drug that needs a decision, then reveal." src={['sb-tjc-npg', 'sb-cornish2005']}>
      <div className="grid gap-2 sm:grid-cols-2">
        <Presets items={REC_CASES.map((x) => ({ label: x.label, v: x.id }))} active={ci} onPick={(_, i) => { setCi(i); reset(); }} label="Patient" />
        <Segmented value={step} onChange={(v) => { setStep(v); reset(); }} options={[{ v: 'admit', l: 'Home → admission' }, { v: 'discharge', l: 'Home → discharge' }]} />
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{c.patient}</p>

      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        <List meds={left} title="Home (best possible history)" />
        <List meds={right} title={step === 'admit' ? 'Admission orders' : 'Discharge list'} />
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {!shown ? <Button onClick={() => setShown(true)}><Eye className="h-4 w-4" /> Reveal ({flags.size} flagged)</Button>
          : <Button variant="outline" onClick={reset}><RotateCcw className="h-4 w-4" /> Try again</Button>}
      </div>

      {shown && (
        <div className="fade-in mt-4 space-y-3">
          <svg viewBox={`0 0 340 ${H}`} className="w-full h-auto" role="img" aria-label="Lines link each home drug to its match; red marks an omission, blue a new drug">
            <text x="0" y="12" fontSize="10" fill="currentColor" fontWeight="600">Home</text>
            <text x="200" y="12" fontSize="10" fill="currentColor" fontWeight="600">{step === 'admit' ? 'Admission' : 'Discharge'}</text>
            {left.map((m, i) => {
              const j = rIdx(m);
              const changed = j >= 0 && (right[j].dose !== m.dose || right[j].drug !== m.drug);
              return (
                <g key={m.drug}>
                  <text x="0" y={yL(i) + 3} fontSize="10" fill="currentColor">{m.drug.length > 22 ? m.drug.slice(0, 21) + '…' : m.drug}</text>
                  {j >= 0 ? (
                    <path d={`M130 ${yL(i)} C160 ${yL(i)} 170 ${yL(j)} 194 ${yL(j)}`} fill="none" stroke={changed ? 'hsl(40 85% 50%)' : 'hsl(150 55% 45%)'} strokeWidth="2" />
                  ) : (
                    <g><line x1="130" y1={yL(i)} x2="160" y2={yL(i)} stroke="hsl(0 70% 50%)" strokeWidth="2" strokeDasharray="3 3" /><text x="164" y={yL(i) + 3} fontSize="10" fill="hsl(0 70% 50%)">✕</text></g>
                  )}
                </g>
              );
            })}
            {right.map((m, j) => {
              const isNew = !left.some((x) => medBase(x.drug) === medBase(m.drug));
              return <text key={m.drug} x="200" y={yL(j) + 3} fontSize="10" fill={isNew ? 'hsl(200 70% 45%)' : 'currentColor'}>{isNew ? '+ ' : ''}{m.drug.length > 22 ? m.drug.slice(0, 21) + '…' : m.drug}</text>;
            })}
          </svg>
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Found" value={`${hits}/${truth.size}`} tone="hsl(150 60% 38%)" />
            <Stat label="Missed" value={truth.size - hits} tone="hsl(0 70% 50%)" />
            <Stat label="Flagged in error" value={falseF} />
          </div>
          <ul className="space-y-2" aria-live="polite">
            {discs.map((d, i) => (
              <li key={i} className="rounded-xl border p-2.5 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <Tag hue={KIND[d.kind].hue}>{KIND[d.kind].label}</Tag>
                  <Tag hue={d.harm === 'high' ? 0 : d.harm === 'moderate' ? 40 : 150}>{d.harm} risk</Tag>
                  <span className="font-medium">{d.detail}</span>
                </div>
                <p className="mt-1 text-muted-foreground">{d.kind === 'interaction' ? 'Resolve it on purpose: stop one drug, change it, or keep both with monitoring and a documented reason.' : c.notes[d.drug] ?? c.notes[medBase(d.drug)] ?? 'Decide whether this change is intended, and document why.'}</p>
              </li>
            ))}
          </ul>
          <Verdict tone="info" title="The standard (NPG.14.05.01)">
            Obtain the current list, compare it with what is ordered, and resolve omissions, duplications, contraindications, unclear information and changes. Give written medication information at discharge. Omission is the most common unintended discrepancy at admission (46.4% in Cornish 2005). <Cite ids={['sb-tjc-npg', 'sb-cornish2005', 'sb-cdc-opioid']} />
          </Verdict>
        </div>
      )}
    </Frame>
  );
}
