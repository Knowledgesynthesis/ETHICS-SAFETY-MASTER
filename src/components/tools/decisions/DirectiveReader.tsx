import { useState } from 'react';
import { Check, Minus, X } from 'lucide-react';
import { Frame } from '../Frame';
import { Verdict } from '@/components/ui/Controls';
import { Cite } from '@/components/ui/Cite';
import { cn } from '@/lib/utils';
import { readDirective, type Applies, type Doc, type Sit } from '@/lib/clinical/decisions';
import { Label, VariesBadge } from './ui';

const DOCS: { id: Doc; label: string; short: string }[] = [
  { id: 'lw', label: 'Living will', short: 'Living will' },
  { id: 'dpoa', label: 'Durable power of attorney for health care', short: 'DPOA-HC' },
  { id: 'polst', label: 'POLST form (CPR: no; selective treatment)', short: 'POLST' },
  { id: 'dnr', label: 'Out-of-hospital DNR form', short: 'DNR' },
  { id: 'verbal', label: 'Oral statements to family', short: 'Oral' },
  { id: 'old', label: 'Living will signed 15 years ago', short: 'Old LW' },
];
const SITS: { id: Sit; label: string; short: string }[] = [
  { id: 'arrest-home', label: 'Cardiac arrest at home; EMS arrives', short: 'Arrest, home' },
  { id: 'arrest-hosp', label: 'Cardiac arrest on the ward', short: 'Arrest, ward' },
  { id: 'pvs', label: 'Persistent vegetative state for 6 months', short: 'PVS' },
  { id: 'pneumonia', label: 'Treatable pneumonia, delirious for now', short: 'Pneumonia' },
  { id: 'capable', label: 'Patient is awake, capable and asks for treatment', short: 'Capable' },
];
const TONE: Record<Applies, { hue: number; Icon: typeof Check; word: string; tone: 'ok' | 'warn' | 'stop' }> = {
  2: { hue: 150, Icon: Check, word: 'Applies', tone: 'ok' },
  1: { hue: 45, Icon: Minus, word: 'Guides only', tone: 'warn' },
  0: { hue: 0, Icon: X, word: 'Does not apply', tone: 'stop' },
};

export function DirectiveReader() {
  const [doc, setDoc] = useState<Doc>('dnr');
  const [sit, setSit] = useState<Sit>('pneumonia');
  const r = readDirective(doc, sit);
  const t = TONE[r.applies];
  return (
    <Frame id="directive-reader" title="Directive reader" sub="Pick a document and a situation: does it apply, and who interprets it? Every cell of the grid is clickable." src={['dc-ama-52', 'dc-polst2025', 'dc-ama-54', 'dc-cruzan1990']}>
      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="min-w-0 overflow-x-auto">
          <table className="w-full border-separate border-spacing-1 text-xs">
            <caption className="sr-only">Applicability of each document in each situation</caption>
            <thead>
              <tr>
                <th className="w-16" />
                {SITS.map((s) => <th key={s.id} scope="col" className={cn('px-1 pb-1 text-center font-semibold leading-tight', s.id === sit && 'text-primary')}>{s.short}</th>)}
              </tr>
            </thead>
            <tbody>
              {DOCS.map((d) => (
                <tr key={d.id}>
                  <th scope="row" className={cn('pr-1 text-left font-semibold leading-tight', d.id === doc && 'text-primary')}>{d.short}</th>
                  {SITS.map((s) => {
                    const c = readDirective(d.id, s.id);
                    const ct = TONE[c.applies];
                    const on = d.id === doc && s.id === sit;
                    return (
                      <td key={s.id} className="p-0">
                        <button type="button" onClick={() => { setDoc(d.id); setSit(s.id); }} aria-pressed={on} aria-label={`${d.label}, ${s.label}: ${ct.word}`}
                          className={cn('grid h-10 w-full place-items-center rounded-md border transition', on ? 'ring-2 ring-primary' : 'hover:scale-105')}
                          style={{ background: `hsl(${ct.hue} 70% 50% / ${on ? 0.35 : 0.15})`, borderColor: `hsl(${ct.hue} 60% 50% / .5)` }}>
                          <ct.Icon className="h-4 w-4" />
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
            {([2, 1, 0] as Applies[]).map((a) => { const x = TONE[a]; return <span key={a} className="inline-flex items-center gap-1"><span className="grid h-4 w-4 place-items-center rounded" style={{ background: `hsl(${x.hue} 70% 50% / .25)` }}><x.Icon className="h-3 w-3" /></span>{x.word}</span>; })}
          </div>
        </div>
        <div className="min-w-0 space-y-2" aria-live="polite">
          <Label>Document</Label>
          <p className="text-sm font-medium">{DOCS.find((d) => d.id === doc)?.label}</p>
          <Label>Situation</Label>
          <p className="text-sm font-medium">{SITS.find((s) => s.id === sit)?.label}</p>
          <Verdict tone={t.tone} title={`${t.word}: ${r.headline}`}>
            <p>{r.why}</p>
            <p className="mt-1"><b>Who acts or interprets:</b> {r.who}{r.varies && <VariesBadge />}</p>
          </Verdict>
          <p className="text-xs text-muted-foreground">Rules of thumb: a capable patient overrides any document; DNR means no CPR, not no care; POLST is a medical order, a living will is not; an agent decides whenever capacity is lost.</p>
          <Cite ids={['dc-ama-52', 'dc-ama-54', 'dc-polst2025']} />
        </div>
      </div>
    </Frame>
  );
}
