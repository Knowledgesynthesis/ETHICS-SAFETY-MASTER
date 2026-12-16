import { useMemo, useState } from 'react';
import { Segmented, Slider, Toggle, Verdict } from '@/components/ui/Controls';
import { Cite } from '@/components/ui/Cite';
import { IRB_PRESETS, LEVEL_NUM, bloodLimit, irbRoute, type Activity, type IrbInput, type Population, type Risk } from '@/lib/clinical/profession';
import { Frame } from '../Frame';
import { Presets } from './ui';

const ACTS: { v: Activity; l: string }[] = [
  { v: 'education', l: 'Classroom' }, { v: 'survey', l: 'Survey' }, { v: 'benign', l: 'Benign behavioral' },
  { v: 'secondary', l: 'Chart/data review' }, { v: 'biobank', l: 'Biobank' }, { v: 'blood', l: 'Blood draw' },
  { v: 'noninvasive', l: 'Noninvasive measure' }, { v: 'drug', l: 'Drug trial' }, { v: 'procedure', l: 'Research procedure' },
];
const POPS: { v: Population; l: string }[] = [{ v: 'adults', l: 'Adults' }, { v: 'children', l: 'Children' }, { v: 'prisoners', l: 'Prisoners' }, { v: 'pregnant', l: 'Pregnant women' }];
const RISKS: { v: Risk; l: string }[] = [{ v: 'minimal', l: 'Minimal' }, { v: 'minor', l: 'Minor increase' }, { v: 'greater', l: 'Greater' }];

const ROWS = [
  { q: 'Identifiable data or interaction with people?', out: 'Not human subjects research', lvl: 0 },
  { q: 'Minimal risk and fits a 46.104(d) exemption?', out: 'Exempt', lvl: 1 },
  { q: 'Minimal risk and on the 1998 expedited list?', out: 'Expedited', lvl: 2 },
  { q: 'Otherwise', out: 'Full (convened) board', lvl: 3 },
];

export function IrbRouter() {
  const [x, setX] = useState<IrbInput>(IRB_PRESETS[0].v);
  const [pi, setPi] = useState<number | undefined>(0);
  const r = useMemo(() => irbRoute(x), [x]);
  const n = LEVEL_NUM[r.level];
  const set = (p: Partial<IrbInput>) => { setX({ ...x, ...p }); setPi(undefined); };
  const limit = bloodLimit(x.population, x.weightKg);
  const tone = r.level === 'full' ? 'warn' : r.level === 'nhsr' ? 'info' : 'ok';
  return (
    <Frame id="irb-router" title="IRB review router" sub="Describe the study; follow the lit path to the review level, consent, continuing review and Subpart D category." src={['pr-ecfr-46', 'pr-ohrp-expedited', 'pr-ecfr-46d', 'pr-ecfr-56109', 'pr-ecfr-5024', 'pr-ecfr-5022']}>
      <Presets items={IRB_PRESETS} active={pi} onPick={(v, i) => { setX(v); setPi(i); }} />
      <div className="mt-3 grid gap-4 lg:grid-cols-[1fr_1fr]">
        <div className="min-w-0 space-y-3">
          <Segmented label="Activity" value={x.activity} options={ACTS} onChange={(v) => set({ activity: v })} />
          <Segmented label="Population" value={x.population} options={POPS} onChange={(v) => set({ population: v })} />
          <Segmented label="Risk" value={x.risk} options={RISKS} onChange={(v) => set({ risk: v })} />
          <div className="grid gap-2 sm:grid-cols-2">
            <Toggle label="Identifiable" on={x.identifiable} onChange={(v) => set({ identifiable: v })} hint="Investigators can link data to people" />
            <Toggle label="Sensitive if disclosed" on={x.sensitive} onChange={(v) => set({ sensitive: v })} hint="Legal, financial, job or reputation harm" />
            <Toggle label="Prospect of direct benefit" on={x.directBenefit} onChange={(v) => set({ directBenefit: v })} />
            <Toggle label="FDA-regulated" on={x.fda} onChange={(v) => set({ fda: v })} hint="IND/IDE or FDA-regulated product" />
            <Toggle label="Consent impracticable" on={x.consentImpracticable} onChange={(v) => set({ consentImpracticable: v })} />
            <Toggle label="Emergency, cannot consent" on={x.emergency} onChange={(v) => set({ emergency: v })} hint="Life-threatening condition" />
          </div>
          {x.activity === 'blood' && (
            <div className="grid gap-3 rounded-xl bg-muted/50 p-3 sm:grid-cols-2">
              <Slider label="Research blood per 8 weeks" value={x.bloodMl} min={5} max={600} step={5} unit=" mL" onChange={(v) => set({ bloodMl: v })} hint={`Expedited limit: ${limit} mL`} />
              <Slider label="Weight" value={x.weightKg} min={3} max={100} unit=" kg" onChange={(v) => set({ weightKg: v })} hint={x.population === 'adults' && x.weightKg >= 49.9 ? 'Adult ≥110 lb: 550 mL' : 'Lesser of 50 mL or 3 mL/kg'} />
            </div>
          )}
        </div>
        <div className="min-w-0">
          <svg viewBox="0 0 360 300" className="h-auto w-full" role="img" aria-label={`Review path ends at ${r.category}`}>
            {ROWS.map((row, i) => {
              const y = 10 + i * 72;
              const passed = i < n;
              const stop = i === n;
              const dec = i < 3;
              return (
                <g key={row.q}>
                  {i < 3 && <line x1={100} x2={100} y1={y + 46} y2={y + 72} stroke={passed ? 'hsl(20 80% 50%)' : 'hsl(var(--foreground) / 0.25)'} strokeWidth={passed ? 3 : 1.5} />}
                  <line x1={200} x2={228} y1={y + 23} y2={y + 23} stroke={stop ? 'hsl(20 80% 50%)' : 'hsl(var(--foreground) / 0.25)'} strokeWidth={stop ? 3 : 1.5} />
                  <rect x={6} y={y} width={194} height={46} rx={dec ? 8 : 23} fill={passed || stop ? 'hsl(20 80% 50% / 0.15)' : 'transparent'} stroke={passed || stop ? 'hsl(20 80% 50%)' : 'hsl(var(--foreground) / 0.3)'} />
                  <foreignObject x={10} y={y + 2} width={186} height={42}><div className="flex h-full items-center text-[11px] leading-tight">{row.q}</div></foreignObject>
                  {dec && <text x={108} y={y + 62} fontSize={10} fill="currentColor">{i === 0 ? 'yes' : 'no'}</text>}
                  <text x={206} y={y + 18} fontSize={10} fill="currentColor">{i === 0 ? 'no' : i < 3 ? 'yes' : ''}</text>
                  <rect x={230} y={y + 3} width={124} height={40} rx={8} fill={stop ? 'hsl(20 80% 50%)' : 'transparent'} className={stop ? '' : 'fill-muted'} />
                  <foreignObject x={234} y={y + 5} width={116} height={36}><div className={`flex h-full items-center text-[11px] font-semibold leading-tight ${stop ? 'text-white' : 'text-muted-foreground'}`}>{row.out}</div></foreignObject>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
      <div className="mt-3 space-y-2" aria-live="polite">
        <Verdict tone={tone} title={r.category}>
          <ul className="list-disc space-y-0.5 pl-5 text-sm">{r.why.map((w) => <li key={w}>{w}</li>)}</ul>
          {r.limitedReview && <p className="mt-1 text-sm">Limited IRB review: the IRB confirms privacy and confidentiality protections (46.111(a)(7)).</p>}
        </Verdict>
        <div className="grid gap-2 md:grid-cols-2">
          <div className="rounded-xl border p-3 text-sm"><div className="font-semibold">Consent</div>{r.consent}</div>
          <div className="rounded-xl border p-3 text-sm"><div className="font-semibold">Continuing review {r.continuingNeeded ? '(required)' : '(not required)'}</div>{r.continuing}</div>
        </div>
        {r.subpartD && (
          <div className="rounded-xl border border-sky-500/40 bg-sky-500/10 p-3 text-sm">
            <div className="font-semibold">Children: 45 CFR 46.{r.subpartD.cat}</div>
            <p>{r.subpartD.extra}</p>
            <p className="mt-1"><b>Permission:</b> {r.subpartD.parents}</p>
            <p className="mt-1"><b>Assent:</b> {r.subpartD.assent}</p>
          </div>
        )}
        {r.extras.map((e) => <div key={e} className="rounded-xl bg-muted/60 p-2.5 text-sm">{e}</div>)}
        <Cite ids={r.src} />
      </div>
    </Frame>
  );
}
