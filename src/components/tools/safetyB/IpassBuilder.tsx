import { useMemo, useState } from 'react';
import { ClipboardCheck, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Cite } from '@/components/ui/Cite';
import { Verdict } from '@/components/ui/Controls';
import { cn } from '@/lib/utils';
import { IPASS_CASES, IPASS_SLOTS, SBAR_MAP, ipassCheck, type IpassSlot } from '@/lib/clinical/safetyB';
import { Frame } from '../Frame';
import { Presets } from './shared';

/** Fixed shuffle so statements do not appear in I-P-A-S-S order. */
const ORDER = [5, 2, 0, 6, 3, 1, 4];

export function IpassBuilder() {
  const [ci, setCi] = useState(0);
  const [placed, setPlaced] = useState<Record<string, IpassSlot | undefined>>({});
  const [checked, setChecked] = useState(false);
  const c = IPASS_CASES[ci];
  const stmts = ORDER.map((i) => c.statements[i]).filter(Boolean);
  const res = useMemo(() => ipassCheck(c, placed), [c, placed]);
  const reset = (i = ci) => { setCi(i); setPlaced({}); setChecked(false); };
  const put = (id: string, v: string) => { setPlaced({ ...placed, [id]: v === '' ? undefined : (v as IpassSlot) }); setChecked(false); };

  const slotOk = (s: IpassSlot) => c.statements.some((st) => st.slot === s && placed[st.id] === s);
  const slotFilled = (s: IpassSlot) => c.statements.some((st) => placed[st.id] === s);

  return (
    <Frame id="ipass-builder" title="Build an I-PASS handoff" sub="Put each statement under its letter, or leave it out. Then check the handoff." src={['sb-starmer2014', 'sb-teamstepps-pg']}>
      <Presets items={IPASS_CASES.map((x) => ({ label: x.label, v: x.id }))} active={ci} onPick={(_, i) => reset(i)} label="Patient" />
      <p className="mt-2 text-sm text-muted-foreground">{c.patient}: you are the day resident handing off to the night intern.</p>

      <svg viewBox="0 0 340 64" className="mt-3 w-full h-auto" role="img" aria-label="The five I-PASS elements and whether each is filled">
        {IPASS_SLOTS.map((s, i) => {
          const x = 8 + i * 66;
          const fill = checked ? (slotOk(s.id) ? 'hsl(150 60% 42%)' : 'hsl(0 72% 52%)') : slotFilled(s.id) ? 'hsl(120 45% 50%)' : 'hsl(220 10% 60% / .35)';
          return (
            <g key={s.id}>
              <rect x={x} y="4" width="58" height="36" rx="8" fill={fill} />
              <text x={x + 29} y="29" fontSize="18" fontWeight="700" textAnchor="middle" fill="white">{s.letter}</text>
              <text x={x + 29} y="56" fontSize="8" textAnchor="middle" fill="currentColor">{s.id === 'S1' ? 'Contingency' : s.id === 'S2' ? 'Synthesis' : s.name.split(' ')[0]}</text>
            </g>
          );
        })}
      </svg>

      <ul className="mt-3 space-y-2">
        {stmts.map((st) => {
          const p = placed[st.id];
          const right = checked && (p ?? 'none') === st.slot;
          const wrong = checked && !right;
          return (
            <li key={st.id} className={cn('rounded-xl border p-2.5', right && 'border-emerald-500/60', wrong && 'border-rose-500/60')}>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
                <p className="min-w-0 flex-1 text-sm">{st.text}</p>
                <select aria-label="Place this statement" value={p ?? ''} onChange={(e) => put(st.id, e.target.value)} className="shrink-0 rounded-lg border bg-background px-2 py-1 text-sm">
                  <option value="">Leave out</option>
                  {IPASS_SLOTS.map((s) => <option key={s.id} value={s.id}>{s.letter}: {s.name}</option>)}
                </select>
              </div>
              {checked && <p className={cn('mt-1 text-xs', right ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300')}>{right ? 'Right. ' : `Belongs ${st.slot === 'none' ? 'out of the handoff' : `under ${IPASS_SLOTS.find((s) => s.id === st.slot)!.letter} (${IPASS_SLOTS.find((s) => s.id === st.slot)!.name})`}. `}{st.why}</p>}
            </li>
          );
        })}
      </ul>

      <div className="mt-3 flex flex-wrap gap-2">
        <Button onClick={() => setChecked(true)}><ClipboardCheck className="h-4 w-4" /> Check handoff</Button>
        <Button variant="outline" onClick={() => reset()}><RotateCcw className="h-4 w-4" /> Clear</Button>
      </div>

      {checked && (
        <div className="fade-in mt-3 space-y-3" aria-live="polite">
          <Verdict tone={res.complete ? 'ok' : res.missingContingency || res.missingSynthesis ? 'stop' : 'warn'} title={res.complete ? 'Complete I-PASS handoff' : `${res.correct} of 5 elements in place`}>
            {res.missingContingency && 'Missing a contingency plan: the night team has no "if X, then Y". '}
            {res.missingSynthesis && 'Missing receiver synthesis: nobody confirmed the plan was understood. '}
            {res.filler > 0 && `${res.filler} statement${res.filler > 1 ? 's' : ''} that should be left out (vague or irrelevant). `}
            {res.misplaced > 0 && `${res.misplaced} under the wrong letter. `}
            I-PASS cut medical errors 23% and preventable adverse events 30% without lengthening handoffs (Starmer 2014). <Cite ids={['sb-starmer2014']} />
          </Verdict>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="mb-1 text-left text-sm font-semibold">SBAR vs I-PASS</caption>
              <thead><tr className="text-xs text-muted-foreground"><th className="py-1 pr-2">SBAR</th><th className="py-1 pr-2">Closest I-PASS element</th><th className="py-1">Gap</th></tr></thead>
              <tbody>
                {SBAR_MAP.map((r, i) => (
                  <tr key={i} className="border-t align-top"><td className="py-1 pr-2">{r.sbar}</td><td className="py-1 pr-2">{r.ipass}</td><td className="py-1 text-rose-700 dark:text-rose-300">{r.gap ?? ''}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-sm text-muted-foreground">Use SBAR to escalate an urgent change (a nurse calling about a deteriorating patient); use I-PASS to hand over responsibility. <Cite ids={['sb-teamstepps-pg']} /></p>
        </div>
      )}
    </Frame>
  );
}
