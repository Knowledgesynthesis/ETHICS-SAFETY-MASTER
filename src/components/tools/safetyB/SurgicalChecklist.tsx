import { useState } from 'react';
import { AlertTriangle, Check, Lock, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Cite } from '@/components/ui/Cite';
import { Verdict } from '@/components/ui/Controls';
import { cn } from '@/lib/utils';
import { CHECK_ITEMS, CHECKLIST_DATA, PHASES, phaseState, relReduction, pct } from '@/lib/clinical/safetyB';
import { Frame } from '../Frame';
import { Presets } from './shared';

const CASES = [
  { label: 'Child, forearm fracture: 3 problems', v: ['si2', 'si5', 'si7'], who: 'Amara Diallo, 9 y, 28 kg: left forearm fracture repair' },
  { label: 'Adult hernia: count problem', v: ['so2'], who: 'Jorge Mendoza, 52 y: right inguinal hernia repair' },
  { label: 'Adult knee: no problems', v: [], who: 'Mei Tanaka, 61 y: left knee arthroscopy' },
  { label: 'All problems', v: ['si2', 'si5', 'si7', 'so2'], who: 'Amara Diallo, 9 y, 28 kg: left forearm fracture repair' },
];

function Panel({ title, max, rows }: { title: string; max: number; rows: { label: string; before: number; after: number; sig: boolean }[] }) {
  const W = 320, x0 = 96, bw = W - x0 - 40;
  return (
    <svg viewBox={`0 0 ${W} 96`} className="w-full h-auto" role="img" aria-label={`${title}: ${rows.map((r) => `${r.label} ${r.before.toFixed(r.label.startsWith('Urbach') ? 2 : 1)}% before, ${r.after.toFixed(r.label.startsWith('Urbach') ? 2 : 1)}% after`).join('; ')}`}>
      <text x="0" y="11" fontSize="10" fontWeight="600" fill="currentColor">{title}</text>
      {rows.map((r, i) => {
        const y = 20 + i * 38;
        return (
          <g key={r.label}>
            <text x="0" y={y + 10} fontSize="9" fill="currentColor">{r.label}</text>
            <text x="0" y={y + 22} fontSize="8" fill="currentColor" fillOpacity=".65">{r.sig ? '8-hospital pilot' : 'not significant'}</text>
            <rect x={x0} y={y} width={(r.before / max) * bw} height="12" rx="2" fill="hsl(220 10% 55%)" />
            <text x={x0 + (r.before / max) * bw + 3} y={y + 10} fontSize="9" fill="currentColor">{r.before.toFixed(r.label.startsWith('Urbach') ? 2 : 1)}% before</text>
            <rect x={x0} y={y + 14} width={(r.after / max) * bw} height="12" rx="2" fill="hsl(120 55% 42%)" />
            <text x={x0 + (r.after / max) * bw + 3} y={y + 24} fontSize="9" fill="currentColor">{r.after.toFixed(r.label.startsWith('Urbach') ? 2 : 1)}% after</text>
          </g>
        );
      })}
    </svg>
  );
}

export function SurgicalChecklist() {
  const [ci, setCi] = useState(0);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<string | null>(null);
  const active = new Set(CASES[ci].v);
  const st = phaseState(done);
  const reset = (i = ci) => { setCi(i); setDone(new Set()); setOpen(null); };
  const tick = (id: string, hasFinding: boolean) => {
    if (done.has(id)) return;
    if (hasFinding && open !== id) { setOpen(id); return; }
    setDone(new Set([...done, id]));
    setOpen(null);
  };
  const allDone = st.complete.signout;
  const H = CHECKLIST_DATA.haynes, U = CHECKLIST_DATA.urbach;

  return (
    <Frame id="surgical-checklist" title="WHO Surgical Safety Checklist" sub="Run the three pauses in order. Some cases hide a problem: resolve it before you tick the item." src={['sb-who-guide', 'sb-who-checklist', 'sb-haynes2009']}>
      <Presets items={CASES} active={ci} onPick={(_, i) => reset(i)} label="Case" />
      <p className="mt-2 text-sm text-muted-foreground">{CASES[ci].who}</p>

      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        {PHASES.map((p) => {
          const items = CHECK_ITEMS.filter((c) => c.phase === p.id);
          const isOpen = st.open[p.id];
          return (
            <section key={p.id} className={cn('rounded-xl border p-3', !isOpen && 'opacity-50', st.complete[p.id] && 'border-emerald-500/60')} aria-label={p.name}>
              <div className="flex items-center justify-between">
                <h4 className="font-semibold">{p.name}</h4>
                {!isOpen ? <Lock className="h-4 w-4" aria-label="locked" /> : st.complete[p.id] ? <Check className="h-4 w-4 text-emerald-600" aria-label="complete" /> : null}
              </div>
              <div className="text-xs text-muted-foreground">{p.when}</div>
              <ul className="mt-2 space-y-1.5">
                {items.map((it) => {
                  const f = active.has(it.id) && it.finding;
                  const on = done.has(it.id);
                  return (
                    <li key={it.id}>
                      <button type="button" disabled={!isOpen || on} onClick={() => tick(it.id, !!f)} className={cn('flex w-full items-start gap-2 rounded-lg border px-2 py-1.5 text-left text-sm transition', on ? 'border-emerald-500/50 bg-emerald-500/10' : 'hover:bg-muted', open === it.id && 'border-amber-500 bg-amber-400/10')}>
                        <span className={cn('mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border', on && 'border-emerald-600 bg-emerald-600 text-white')}>{on && <Check className="h-3 w-3" />}</span>
                        <span>{it.text}</span>
                      </button>
                      {open === it.id && f && (
                        <div className="fade-in mt-1 rounded-lg border border-amber-500/50 bg-amber-500/10 p-2 text-xs" aria-live="assertive">
                          <div className="flex items-center gap-1 font-semibold"><AlertTriangle className="h-3.5 w-3.5" /> {it.finding}</div>
                          <p className="mt-1">{it.fix}</p>
                          <Button className="mt-1.5 px-2 py-1 text-xs" onClick={() => tick(it.id, true)}>Resolved: tick it</Button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>

      <div className="mt-3" aria-live="polite">
        {allDone ? (
          <Verdict tone="ok" title="All three pauses complete">{active.size ? `${active.size} problem${active.size > 1 ? 's' : ''} caught by the team before harm. ` : ''}The checklist works when the team actually stops and anyone can speak up.</Verdict>
        ) : (
          <Verdict tone="info" title={st.complete.signin ? (st.complete.timeout ? 'Sign Out in progress' : 'Time Out: before skin incision') : 'Sign In: before induction'}>Later pauses stay locked until every item before them is done. Blood-loss threshold: more than 500 mL, or 7 mL/kg in children. <Cite ids={['sb-who-guide']} /></Verdict>
        )}
      </div>

      <div className="mt-4 rounded-xl bg-muted/40 p-3">
        <div className="mb-1 text-sm font-semibold">What the checklist did in studies (percent of patients)</div>
        <div className="grid gap-2 sm:grid-cols-2">
          <Panel title="Deaths" max={2} rows={[{ label: 'Haynes 2009', before: H.deaths[0], after: H.deaths[1], sig: true }, { label: 'Urbach 2014', before: U.deaths[0], after: U.deaths[1], sig: false }]} />
          <Panel title="Complications" max={12} rows={[{ label: 'Haynes 2009', before: H.complications[0], after: H.complications[1], sig: true }, { label: 'Urbach 2014', before: U.complications[0], after: U.complications[1], sig: false }]} />
        </div>
        <p className="mt-2 text-sm">
          Haynes 2009 (8 hospitals in 8 cities, noncardiac surgery, age 16 or older; {H.n[0].toLocaleString()} before, {H.n[1].toLocaleString()} after): deaths 1.5% → 0.8% (a {pct(relReduction(H.deaths[0], H.deaths[1]))} relative fall) and complications 11.0% → 7.0%, in a before-after design. Later evidence: after Ontario mandated the checklist in 101 hospitals, adjusted mortality (0.71% → 0.65%) and complications (3.86% → 3.82%) did not change significantly (Urbach 2014). Engagement, not paperwork, seems to carry the effect. <Cite ids={['sb-haynes2009', 'sb-urbach2014']} />
        </p>
      </div>
      {done.size > 0 && <Button variant="ghost" className="mt-2 text-xs" onClick={() => reset()}><RotateCcw className="h-3 w-3" /> Restart case</Button>}
    </Frame>
  );
}
