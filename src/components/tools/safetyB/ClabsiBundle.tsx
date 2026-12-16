import { useMemo, useState } from 'react';
import { Cite } from '@/components/ui/Cite';
import { Slider, Toggle, Verdict } from '@/components/ui/Controls';
import { BUNDLE, PRONOVOST, bundleCompliance, simulateAudits, type BundleId, pct } from '@/lib/clinical/safetyB';
import { Frame, Stat } from '../Frame';
import { Presets } from './shared';

type P = Record<BundleId, number>;
const PRESETS: { label: string; v: P }[] = [
  { label: 'Reliable unit', v: { hh: 0.98, barrier: 0.97, chg: 0.99, site: 0.97, remove: 0.95 } },
  { label: 'Barrier shortcuts', v: { hh: 0.95, barrier: 0.7, chg: 0.95, site: 0.95, remove: 0.9 } },
  { label: 'Femoral habit', v: { hh: 0.95, barrier: 0.95, chg: 0.95, site: 0.6, remove: 0.9 } },
  { label: 'Lines left in', v: { hh: 0.95, barrier: 0.95, chg: 0.95, site: 0.95, remove: 0.6 } },
  { label: '"90% on everything"', v: { hh: 0.9, barrier: 0.9, chg: 0.9, site: 0.9, remove: 0.9 } },
];

export function ClabsiBundle() {
  const [p, setP] = useState<P>(PRESETS[4].v);
  const [pi, setPi] = useState(4);
  const [line, setLine] = useState<Record<BundleId, boolean>>({ hh: true, barrier: true, chg: true, site: true, remove: true });
  const audits = useMemo(() => simulateAudits(7, 20, p), [p]);
  const c = bundleCompliance(audits);
  const allFive = BUNDLE.every((b) => line[b.id]);
  const expected = BUNDLE.reduce((s, b) => s * p[b.id], 1);

  return (
    <Frame id="clabsi-bundle" title="Central line bundle" sub="Check one insertion against the five practices, then audit a unit: average compliance can look fine while few lines get the whole bundle." src={['sb-pronovost2006', 'sb-ahrq-clabsi']}>
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <div className="mb-1 text-sm font-semibold">This insertion</div>
          <div className="space-y-1.5">
            {BUNDLE.map((b) => (
              <Toggle key={b.id} label={b.label} hint={b.detail} on={line[b.id]} onChange={(v) => setLine({ ...line, [b.id]: v })} />
            ))}
          </div>
          <div className="mt-2" aria-live="polite">
            <Verdict tone={allFive ? 'ok' : 'stop'} title={allFive ? 'Bundle complete for this line' : `Bundle not met: ${BUNDLE.filter((b) => !line[b.id]).map((b) => b.label.toLowerCase()).join(', ')} missing`}>
              The bundle is scored all-or-none: a line counts only if all five practices were done. <Cite ids={['sb-pronovost2006', 'sb-ahrq-clabsi']} />
            </Verdict>
          </div>
        </div>

        <div>
          <div className="mb-1 text-sm font-semibold">Unit audit: 20 insertions</div>
          <Presets items={PRESETS} active={pi} onPick={(v, i) => { setP(v); setPi(i); }} label="Unit" />
          <div className="mt-2 grid grid-cols-1 gap-1 sm:grid-cols-2">
            {BUNDLE.map((b) => (
              <Slider key={b.id} label={b.label} value={Math.round(p[b.id] * 100)} min={40} max={100} unit="%" onChange={(v) => { setP({ ...p, [b.id]: v / 100 }); setPi(-1); }} />
            ))}
          </div>
          <svg viewBox="0 0 300 120" className="mt-2 w-full h-auto" role="img" aria-label={`Audit grid: ${Math.round(c.allOrNone * 20)} of 20 lines got all five practices`}>
            {BUNDLE.map((b, r) => <text key={b.id} x="0" y={14 + r * 20} fontSize="8" fill="currentColor">{b.label.split(' ')[0]}</text>)}
            {audits.map((a, i) => {
              const full = BUNDLE.every((b) => a[b.id]);
              return (
                <g key={i}>
                  {BUNDLE.map((b, r) => <rect key={b.id} x={62 + i * 11.5} y={5 + r * 20} width="9" height="12" rx="2" fill={a[b.id] ? 'hsl(120 50% 45%)' : 'hsl(0 72% 52%)'} />)}
                  <circle cx={66.5 + i * 11.5} cy="112" r="3.5" fill={full ? 'hsl(120 50% 40%)' : 'none'} stroke="hsl(var(--foreground))" strokeOpacity=".4" />
                </g>
              );
            })}
          </svg>
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Average element compliance" value={pct(c.item)} />
            <Stat label="All-or-none compliance" value={pct(c.allOrNone)} tone={c.allOrNone < 0.8 ? 'hsl(0 72% 50%)' : 'hsl(120 50% 38%)'} />
          </div>
          <p className="mt-1 text-xs text-muted-foreground" aria-live="polite">Expected all-or-none = product of the five rates = {pct(expected)}. At 90% on each, only about 59% of lines get the full bundle.</p>
        </div>
      </div>

      <div className="mt-4 rounded-xl bg-muted/40 p-3">
        <div className="text-sm font-semibold">Pronovost 2006: catheter-related bloodstream infections per 1000 catheter-days ({PRONOVOST.icus} Michigan ICUs, {PRONOVOST.catheterDays.toLocaleString()} catheter-days)</div>
        <svg viewBox="0 0 320 130" className="mt-2 w-full h-auto" role="img" aria-label="Median 2.7 at baseline to 0 at 3 months; mean 7.7 at baseline to 1.4 at 16 to 18 months">
          {[
            { x: 20, title: 'Median rate', a: ['Baseline', PRONOVOST.median.baseline], b: ['3 months after', PRONOVOST.median.threeMonths] },
            { x: 180, title: 'Mean rate', a: ['Baseline', PRONOVOST.mean.baseline], b: ['16-18 months after', PRONOVOST.mean.months16to18] },
          ].map((g) => (
            <g key={g.title}>
              <text x={g.x} y="12" fontSize="10" fontWeight="600" fill="currentColor">{g.title}</text>
              <line x1={g.x} y1="104" x2={g.x + 130} y2="104" stroke="hsl(var(--foreground))" strokeOpacity=".3" />
              {[g.a, g.b].map(([lab, v], k) => {
                const h = (Number(v) / 8) * 80;
                return (
                  <g key={String(lab)}>
                    <rect x={g.x + 12 + k * 62} y={104 - h} width="44" height={Math.max(h, 0.5)} rx="3" fill={k === 0 ? 'hsl(220 10% 55%)' : 'hsl(120 55% 42%)'} />
                    <text x={g.x + 34 + k * 62} y={100 - h} fontSize="10" textAnchor="middle" fill="currentColor">{Number(v).toFixed(1)}</text>
                    <text x={g.x + 34 + k * 62} y="118" fontSize="8" textAnchor="middle" fill="currentColor">{String(lab)}</text>
                  </g>
                );
              })}
            </g>
          ))}
        </svg>
        <p className="text-sm">
          The incidence-rate ratio fell to {PRONOVOST.irr.months0to3} at 0-3 months and {PRONOVOST.irr.months16to18} at 16-18 months after implementation, a reduction of up to 66% across the study period. A collaborative cohort study, not a randomized trial. The study measured catheter-related bloodstream infection; femoral avoidance applies to adult patients. <Cite ids={['sb-pronovost2006', 'sb-ahrq-clabsi', 'sb-who-5']} />
        </p>
      </div>
    </Frame>
  );
}
