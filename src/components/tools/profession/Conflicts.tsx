import { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Segmented, Verdict } from '@/components/ui/Controls';
import { cn } from '@/lib/utils';
import { OP_NATURE, OP_THRESHOLDS, authorship, openPayments, type AuthVerdict, type Contributor, type OpItem, type OpNature } from '@/lib/clinical/profession';
import { Frame, Stat } from '../Frame';
import { Pill, Presets } from './ui';

/* ═════════════ Open Payments stream ═════════════ */
const COMPANIES = ['Acme Pharma', 'Bexley Devices', 'Corvane Bio'];
const mk = (rows: [string, OpNature, number, string?, boolean?][]): OpItem[] => rows.map(([company, nature, amount, note, patientBenefit], i) => ({ id: i + 1, company, nature, amount, note, patientBenefit }));
const OP_PRESETS: { label: string; v: OpItem[] }[] = [
  { label: 'Eleven $13 coffees', v: mk(Array.from({ length: 11 }, (_, i) => ['Acme Pharma', 'food', 13, `Coffee, meeting ${i + 1}`] as [string, OpNature, number, string])) },
  { label: 'Ten $13 coffees', v: mk(Array.from({ length: 10 }, (_, i) => ['Acme Pharma', 'food', 13, `Coffee, meeting ${i + 1}`] as [string, OpNature, number, string])) },
  { label: 'Typical clinic year', v: mk([
    ['Acme Pharma', 'food', 22, 'Office lunch'], ['Acme Pharma', 'food', 9, 'Coffee'], ['Bexley Devices', 'patient-ed', 40, 'Anatomy models for patient teaching', true],
    ['Corvane Bio', 'sample', 300, 'Inhaler samples for patients'], ['Corvane Bio', 'cash', 50, '$50 gift card'], ['Bexley Devices', 'food', 180, 'Steakhouse dinner'],
  ]) },
  { label: 'Speakers bureau', v: mk([
    ['Corvane Bio', 'speaking', 2500, 'Promotional talk, company slides'], ['Corvane Bio', 'travel', 640, 'Flight and hotel for the talk'], ['Corvane Bio', 'food', 85, 'Speaker dinner'], ['Acme Pharma', 'consulting', 1500, 'Advisory board, fair market value'],
  ]) },
  { label: 'Small gifts, two companies', v: mk([
    ['Acme Pharma', 'food', 12, 'Bagels'], ['Acme Pharma', 'food', 12, 'Bagels'], ['Acme Pharma', 'gift', 8, 'Pen and notepad'], ['Bexley Devices', 'food', 13, 'Coffee'],
    ['Bexley Devices', 'food', 13, 'Coffee'], ['Bexley Devices', 'education', 60, 'Textbook for the clinic library', true],
  ]) },
];

export function OpenPaymentsTool() {
  const [year, setYear] = useState<'2025' | '2026' | '2027'>('2026');
  const [items, setItems] = useState<OpItem[]>(OP_PRESETS[2].v);
  const [preset, setPreset] = useState<number | undefined>(2);
  const [draft, setDraft] = useState<{ company: string; nature: OpNature; amount: number }>({ company: COMPANIES[0], nature: 'food', amount: 13 });
  const t = OP_THRESHOLDS[Number(year)];
  const res = useMemo(() => openPayments(items, Number(year)), [items, year]);
  const comps = Object.entries(res.byCompany);
  const maxSmall = Math.max(t.aggregate * 1.3, ...comps.map(([, c]) => c.small));
  const add = () => { setItems([...items, { id: Math.max(0, ...items.map((i) => i.id)) + 1, ...draft, note: 'Added', patientBenefit: draft.nature === 'patient-ed' || draft.nature === 'sample' }]); setPreset(undefined); };
  const W = 360; const rowH = 34; const H = 28 + comps.length * rowH;
  const x = (v: number) => 110 + (v / maxSmall) * (W - 125);
  return (
    <Frame id="open-payments" title="Open Payments stream" sub="Which industry transfers get published, and which an ethical physician would accept." src={['pr-cms-op', 'pr-ecfr-403', 'pr-ama-962']}>
      <div className="flex flex-col gap-3">
        <Segmented label="Program year" value={year} onChange={setYear} options={[{ v: '2025', l: '2025' }, { v: '2026', l: '2026' }, { v: '2027', l: '2027' }]} />
        <Presets items={OP_PRESETS} active={preset} onPick={(v, i) => { setItems(v); setPreset(i); }} />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Small-payment amount" value={`$${t.small.toFixed(2)}`} />
          <Stat label="Annual aggregate" value={`$${t.aggregate.toFixed(2)}`} />
          <Stat label="Transfers reported" value={`${res.rows.filter((r) => r.reportable).length}/${res.rows.length}`} />
          <Stat label="Dollars reported" value={`$${res.reportedTotal.toFixed(0)}`} />
        </div>
        {comps.length > 0 && (
          <figure>
            <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Sum of sub-threshold transfers by company compared with the aggregate amount">
              <text x={x(t.aggregate)} y={12} textAnchor="middle" fontSize={10} fill="currentColor">aggregate ${t.aggregate.toFixed(2)}</text>
              <line x1={x(t.aggregate)} x2={x(t.aggregate)} y1={16} y2={H - 4} stroke="hsl(var(--foreground))" strokeDasharray="4 3" />
              {comps.map(([name, c], i) => {
                const y = 22 + i * rowH;
                return (
                  <g key={name}>
                    <text x={4} y={y + 15} fontSize={11} fill="currentColor">{name}</text>
                    <rect x={110} y={y + 4} width={W - 125} height={16} rx={4} className="fill-muted" />
                    <rect x={110} y={y + 4} width={Math.max(0, x(c.small) - 110)} height={16} rx={4} fill={c.aggregateMet ? 'hsl(350 70% 52%)' : 'hsl(50 85% 50%)'} />
                    <text x={Math.min(x(c.small) + 4, W - 40)} y={y + 16} fontSize={10} fill="currentColor">${c.small.toFixed(0)}</text>
                  </g>
                );
              })}
            </svg>
            <figcaption className="text-xs text-muted-foreground">Bars sum each company&apos;s transfers below ${t.small.toFixed(2)}. Red: over the aggregate, so every small transfer from that company is reported. Excluded items (patient samples, patient education) are not counted.</figcaption>
          </figure>
        )}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="text-xs text-muted-foreground"><tr><th className="py-1">Transfer</th><th>Amount</th><th>Open Payments</th><th>AMA 9.6.2</th><th><span className="sr-only">Remove</span></th></tr></thead>
            <tbody>
              {res.rows.map((r) => (
                <tr key={r.id} className="border-t align-top">
                  <td className="py-1.5 pr-2"><div className="font-medium">{r.company}</div><div className="text-xs text-muted-foreground">{OP_NATURE[r.nature].label}{r.note ? ` · ${r.note}` : ''}</div></td>
                  <td className="pr-2 tabular-nums">${r.amount.toFixed(2)}</td>
                  <td className="pr-2"><Pill tone={r.reportable ? 'warn' : 'info'}>{r.reportable ? 'Reported' : 'Not reported'}</Pill><div className="mt-0.5 text-xs text-muted-foreground">{r.reason}</div></td>
                  <td className="pr-2"><Pill tone={r.ama}>{r.ama === 'ok' ? 'Acceptable' : r.ama === 'warn' ? 'Disclose / limit' : 'Decline'}</Pill><div className="mt-0.5 text-xs text-muted-foreground">{r.amaWhy}</div></td>
                  <td><button type="button" aria-label={`Remove ${r.company} ${r.amount}`} onClick={() => { setItems(items.filter((i) => i.id !== r.id)); setPreset(undefined); }} className="rounded p-1 hover:bg-muted"><Trash2 className="h-4 w-4" /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-end gap-2 rounded-xl bg-muted/50 p-2">
          <label className="text-xs">Company<select className="mt-0.5 block rounded-lg border bg-background px-2 py-1 text-sm" value={draft.company} onChange={(e) => setDraft({ ...draft, company: e.target.value })}>{COMPANIES.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label className="text-xs">Nature<select className="mt-0.5 block rounded-lg border bg-background px-2 py-1 text-sm" value={draft.nature} onChange={(e) => setDraft({ ...draft, nature: e.target.value as OpNature })}>{(Object.keys(OP_NATURE) as OpNature[]).map((n) => <option key={n} value={n}>{OP_NATURE[n].label}</option>)}</select></label>
          <label className="text-xs">Amount ($)<input type="number" min={0} step={0.01} className="mt-0.5 block w-24 rounded-lg border bg-background px-2 py-1 text-sm" value={draft.amount} onChange={(e) => setDraft({ ...draft, amount: Math.max(0, Number(e.target.value)) })} /></label>
          <Button variant="soft" className="px-3 py-1.5" onClick={add}><Plus className="h-4 w-4" /> Add</Button>
        </div>
        <p className="text-xs text-muted-foreground">Reportable is not the same as acceptable: a fair-market consulting fee is reported and may be ethical; a $50 gift card is reported and should be declined; a $9 coffee may go unreported and still carries implied reciprocity.</p>
      </div>
    </Frame>
  );
}

/* ═════════════ ICMJE authorship checker ═════════════ */
interface Person extends Contributor { ai?: boolean }
const P = (name: string, role: string, c: [boolean, boolean, boolean, boolean], listed: boolean, extra: Partial<Person> = {}): Person => ({ name, role, c1: c[0], c2: c[1], c3: c[2], c4: c[3], listed, ...extra });
const AUTH_PRESETS: { label: string; v: Person[] }[] = [
  { label: 'Sponsored trial', v: [
    P('Dr. Kofi Mensah', 'Designed study, wrote draft', [true, true, true, true], true),
    P('Dr. Ana Souza', 'Enrolled patients, revised draft', [true, true, true, true], true),
    P('J. Park, MS', 'Statistician, ran analysis only', [true, false, false, false], false),
    P('R. Lowe', 'Sponsor-paid medical writer, drafted text', [false, false, false, false], false, { sponsorWriter: true }),
    P('Dr. H. Brandt', 'Division chief, secured funding', [false, false, false, false], true),
  ] },
  { label: 'Resident case report', v: [
    P('Dr. Ifeoma Bello', 'Resident, wrote report', [true, true, true, true], true),
    P('Dr. Sam Ortiz', 'Attending, critical revision', [true, true, true, true], true),
    P('Chatbot', 'Language editing and outline', [false, false, false, false], true, { ai: true }),
  ] },
  { label: 'Missing author', v: [
    P('Dr. Leila Haddad', 'PI', [true, true, true, true], true),
    P('Dr. Wei Zhang', 'Fellow, did analysis and revisions, approved, accountable', [true, true, true, true], false),
    P('M. Davis, RN', 'Study coordinator, collected data', [true, false, false, false], false),
  ] },
];
const AV: Record<AuthVerdict | 'ai', { label: string; tone: 'ok' | 'warn' | 'stop' | 'info'; fix: string }> = {
  author: { label: 'Author', tone: 'ok', fix: 'Meets all four criteria and is listed.' },
  acknowledge: { label: 'Acknowledge', tone: 'info', fix: 'Fewer than four criteria: thank by name in the acknowledgments, with permission.' },
  ghost: { label: 'Ghost author', tone: 'stop', fix: 'Hidden contribution: name the writer and the funder in the acknowledgments.' },
  honorary: { label: 'Honorary author', tone: 'stop', fix: 'Listed without meeting all four criteria: move to the acknowledgments.' },
  'missing-author': { label: 'Missing author', tone: 'warn', fix: 'Meets all four criteria: must be offered authorship.' },
  ai: { label: 'Not eligible (AI)', tone: 'stop', fix: 'AI cannot be an author or cited as one; disclose its use in the cover letter and manuscript.' },
};
const CRIT = [['c1', 'Substantial contribution'], ['c2', 'Drafted or critically revised'], ['c3', 'Approved final version'], ['c4', 'Accountable for all of it']] as const;

export function AuthorshipCheck() {
  const [pi, setPi] = useState(0);
  const [people, setPeople] = useState<Person[]>(AUTH_PRESETS[0].v);
  const verdicts = people.map((p) => (p.ai ? 'ai' : authorship(p)) as AuthVerdict | 'ai');
  const problems = verdicts.filter((v) => v !== 'author' && v !== 'acknowledge').length;
  const set = (i: number, patch: Partial<Person>) => setPeople(people.map((p, k) => (k === i ? { ...p, ...patch } : p)));
  return (
    <Frame id="authorship-check" title="Authorship checker" sub="Tick what each contributor did; the byline and acknowledgments follow from ICMJE." src={['pr-icmje-roles', 'pr-icmje-ai']}>
      <Presets items={AUTH_PRESETS} active={pi} onPick={(v, i) => { setPeople(v); setPi(i); }} />
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="text-xs text-muted-foreground">
            <tr><th className="py-1">Contributor</th>{CRIT.map(([k, l]) => <th key={k} className="px-1 text-center font-normal">{l}</th>)}<th className="px-1 text-center font-normal">On byline</th><th>Verdict</th></tr>
          </thead>
          <tbody>
            {people.map((p, i) => {
              const v = AV[verdicts[i]];
              return (
                <tr key={p.name} className="border-t align-top">
                  <td className="py-1.5 pr-2"><div className="font-medium">{p.name}</div><div className="text-xs text-muted-foreground">{p.role}</div></td>
                  {CRIT.map(([k, l]) => (
                    <td key={k} className="px-1 text-center"><input type="checkbox" className="h-4 w-4" aria-label={`${p.name}: ${l}`} checked={p[k]} disabled={p.ai} onChange={(e) => set(i, { [k]: e.target.checked })} /></td>
                  ))}
                  <td className="px-1 text-center"><input type="checkbox" className="h-4 w-4" aria-label={`${p.name}: listed as author`} checked={p.listed} onChange={(e) => set(i, { listed: e.target.checked })} /></td>
                  <td className="min-w-[160px]"><Pill tone={v.tone}>{v.label}</Pill><div className="mt-0.5 text-xs text-muted-foreground">{v.fix}</div></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <div className="rounded-xl bg-muted/50 p-2 text-sm"><div className="text-xs font-medium text-muted-foreground">Byline</div>{people.filter((p, i) => p.listed && verdicts[i] === 'author').map((p) => p.name).join(', ') || '—'}</div>
        <div className="rounded-xl bg-muted/50 p-2 text-sm"><div className="text-xs font-medium text-muted-foreground">Acknowledgments</div>{people.filter((_, i) => ['acknowledge', 'ghost', 'honorary'].includes(verdicts[i])).map((p) => p.name).join(', ') || '—'}{people.some((p) => p.ai) && <div className="text-xs">AI use disclosed in the methods or acknowledgments.</div>}</div>
      </div>
      <div className={cn('mt-3')}>
        <Verdict tone={problems ? 'stop' : 'ok'} title={problems ? `${problems} authorship problem${problems > 1 ? 's' : ''}` : 'Byline matches the ICMJE criteria'}>
          All four criteria are required; writing help, funding or supervision alone do not qualify. Everyone who meets all four must be offered authorship.
        </Verdict>
      </div>
    </Frame>
  );
}
