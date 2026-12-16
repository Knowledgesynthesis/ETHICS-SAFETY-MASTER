import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Frame } from '../Frame';
import { Segmented, Slider, Toggle, Verdict } from '@/components/ui/Controls';
import { Cite } from '@/components/ui/Cite';
import { cn } from '@/lib/utils';
import { LADDERS, ladderDecision, surrogateStandard, type LadderModel, type Member, type Rel } from '@/lib/clinical/decisions';
import { Label, Presets, VariesBadge } from './ui';

const HUE = 250;
const REL_LABEL: Record<Rel, string> = { spouse: 'Spouse', partner: 'Unmarried partner', child: 'Adult child', parent: 'Parent', sibling: 'Sibling', grand: 'Grandchild', friend: 'Close friend' };
const RELS = Object.keys(REL_LABEL) as Rel[];

type FamId = 'kids' | 'partner' | 'parents' | 'alone';
const FAMS: { id: FamId; label: string; story: string; family: Omit<Member, 'id'>[] }[] = [
  { id: 'kids', label: 'Three children split', story: 'Widowed father on a ventilator after a stroke. One daughter wants a trial of tracheostomy (A); two sons want comfort care (B).', family: [{ rel: 'child', view: 'A' }, { rel: 'child', view: 'B' }, { rel: 'child', view: 'B' }] },
  { id: 'partner', label: 'Partner vs son', story: 'Partner of 12 years, not married, wants to continue dialysis (A); estranged adult son wants to stop (B).', family: [{ rel: 'partner', view: 'A' }, { rel: 'child', view: 'B' }] },
  { id: 'parents', label: 'Child and parents', story: 'Woman, 40, unmarried. Her adult son favors surgery (A); her two parents oppose it (B).', family: [{ rel: 'child', view: 'A' }, { rel: 'parent', view: 'B' }, { rel: 'parent', view: 'B' }] },
  { id: 'alone', label: 'Only a friend', story: 'Man, 70, no relatives; a neighbor who drives him to every appointment wants to follow his stated wish for comfort care (B).', family: [{ rel: 'friend', view: 'B' }] },
];
let seq = 0;
const withIds = (f: Omit<Member, 'id'>[]): Member[] => f.map((m) => ({ ...m, id: `m${seq++}` }));

export function SurrogateLadder() {
  const [fam, setFam] = useState<FamId>('kids');
  const [family, setFamily] = useState<Member[]>(() => withIds(FAMS[0].family));
  const [model, setModel] = useState<LadderModel>('typical');
  const [tie, setTie] = useState<'majority' | 'consensus'>('majority');
  const [agent, setAgent] = useState(false);
  const [guardian, setGuardian] = useState(false);
  const [evidence, setEvidence] = useState(1);
  const [cc, setCc] = useState(true);
  const [withdraw, setWithdraw] = useState(true);
  const [add, setAdd] = useState<Rel>('sibling');

  const L = LADDERS[model];
  const out = ladderDecision(model, family, tie);
  const std = surrogateStandard(evidence, cc, withdraw);
  const story = FAMS.find((f) => f.id === fam)?.story;
  const pick = (id: FamId) => { setFam(id); setFamily(withIds(FAMS.find((f) => f.id === id)!.family)); };
  const flip = (id: string) => setFamily(family.map((m) => (m.id === id ? { ...m, view: m.view === 'A' ? 'B' : 'A' } : m)));

  const top = agent ? 'agent' : guardian ? 'guardian' : 'ladder';
  const rows: { key: string; label: string; sub?: string; active: boolean; members: Member[] }[] = [
    { key: 'agent', label: 'Health care agent (DPOA-HC)', sub: 'Chosen by the patient', active: top === 'agent', members: [] },
    { key: 'guardian', label: 'Court-appointed guardian', sub: 'Rank vs agent varies; Utah: agent prevails unless the court orders otherwise', active: top === 'guardian', members: [] },
    ...L.rungs.map((r, k) => ({ key: `r${k}`, label: r.label, active: top === 'ladder' && out.rung === k, members: family.filter((m) => r.rels.includes(m.rel)) })),
  ];
  const H = 46, W = 420, top0 = 46;
  const vbH = top0 + rows.length * H + 10;
  const unplaced = family.filter((m) => !L.rungs.some((r) => r.rels.includes(m.rel)));

  return (
    <Frame id="surrogate-ladder" title="Surrogate ladder" sub="Who speaks for a patient without capacity, and by what standard. Build the family; switch the statute." src={['dc-demartino2017', 'dc-utah-uhcda', 'dc-ama-212', 'dc-cruzan1990']}>
      <Presets items={FAMS} active={fam} onPick={pick} label="Family scenarios" />
      {story && <p className="mt-2 text-sm text-muted-foreground">{story}</p>}
      <div className="mt-3 grid min-w-0 gap-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <svg viewBox={`0 0 ${W} ${vbH}`} className="h-auto w-full" role="img" aria-label={`Ladder: ${out.decision === 'none' ? 'no surrogate found' : `top class decides`}`}>
            <line x1={24} y1={8} x2={24} y2={vbH - 4} stroke="hsl(var(--muted-foreground) / .5)" strokeWidth={3} />
            <line x1={W - 24} y1={8} x2={W - 24} y2={vbH - 4} stroke="hsl(var(--muted-foreground) / .5)" strokeWidth={3} />
            <g>
              <rect x={34} y={6} width={W - 68} height={32} rx={8} fill="hsl(var(--foreground) / .06)" stroke="hsl(var(--foreground) / .3)" strokeDasharray="4 3" />
              <text x={W / 2} y={26} textAnchor="middle" fontSize={12} fill="hsl(var(--foreground))">Patient with capacity decides (ladder unused)</text>
            </g>
            {rows.map((r, i) => {
              const y = top0 + i * H;
              const dim = (r.key === 'agent' && !agent) || (r.key === 'guardian' && !guardian);
              return (
                <g key={r.key} opacity={dim ? 0.4 : 1}>
                  <rect x={34} y={y} width={W - 68} height={H - 8} rx={8} fill={r.active ? `hsl(${HUE} 70% 50% / .22)` : 'hsl(var(--muted) / .6)'} stroke={r.active ? `hsl(${HUE} 70% 50%)` : 'hsl(var(--border))'} strokeWidth={r.active ? 2.5 : 1} />
                  <text x={44} y={y + 16} fontSize={12} fontWeight={600} fill="hsl(var(--foreground))">{i + 1}. {r.label}{r.active ? '  ◀ decides' : ''}</text>
                  {r.sub && <text x={44} y={y + 31} fontSize={9.5} fill="hsl(var(--muted-foreground))">{r.sub}</text>}
                  {r.members.map((m, j) => (
                    <g key={m.id} transform={`translate(${44 + j * 26}, ${y + 21})`}>
                      <circle cx={8} cy={8} r={8} fill={m.view === 'A' ? 'hsl(200 70% 50%)' : 'hsl(30 85% 55%)'} />
                      <text x={8} y={12} textAnchor="middle" fontSize={10} fontWeight={700} fill="white">{m.view}</text>
                    </g>
                  ))}
                </g>
              );
            })}
            {L.rungs.length === 0 && <text x={W / 2} y={top0 + 2 * H + 20} textAnchor="middle" fontSize={12} fill="hsl(var(--muted-foreground))">No statutory ladder below this point</text>}
          </svg>
          <p className="text-xs text-muted-foreground">Circles show each member's view: A (blue) or B (orange). Tap a family member below to flip a view.</p>
        </div>
        <div className="min-w-0 space-y-3">
          <Segmented<LadderModel> label="Statute" value={model} options={[{ v: 'typical', l: 'Typical' }, { v: 'utah', l: 'Utah 2026' }, { v: 'none', l: 'None' }]} onChange={setModel} />
          {L.tie === 'choose' && <Segmented<'majority' | 'consensus'> label="Rule when a class disagrees" value={tie} options={[{ v: 'majority', l: 'Majority (14 states)' }, { v: 'consensus', l: 'Consensus (7)' }]} onChange={setTie} />}
          <p className="text-xs text-muted-foreground">{L.note} <VariesBadge /></p>
          <Toggle label="Patient named a health care agent" on={agent} onChange={setAgent} />
          <Toggle label="A guardian with health authority exists" on={guardian} onChange={setGuardian} />
          <div>
            <Label>Family at the bedside</Label>
            <div className="flex flex-wrap gap-1.5">
              {family.map((m) => (
                <span key={m.id} className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs', m.view === 'A' ? 'border-sky-500/60 bg-sky-500/10' : 'border-orange-500/60 bg-orange-500/10')}>
                  <button type="button" onClick={() => flip(m.id)} aria-label={`${REL_LABEL[m.rel]}, view ${m.view}; tap to flip`}>{REL_LABEL[m.rel]}: {m.view}</button>
                  <button type="button" onClick={() => setFamily(family.filter((x) => x.id !== m.id))} aria-label={`Remove ${REL_LABEL[m.rel]}`}><X className="h-3 w-3" /></button>
                </span>
              ))}
            </div>
            <div className="mt-1.5 flex items-center gap-1.5">
              <select value={add} onChange={(e) => setAdd(e.target.value as Rel)} aria-label="Relationship to add" className="min-w-0 rounded-lg border bg-background px-2 py-1 text-sm">
                {RELS.map((r) => <option key={r} value={r}>{REL_LABEL[r]}</option>)}
              </select>
              <button type="button" onClick={() => setFamily([...family, ...withIds([{ rel: add, view: 'A' }])])} className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-sm hover:bg-muted"><Plus className="h-3.5 w-3.5" /> Add</button>
            </div>
            {unplaced.length > 0 && model !== 'none' && <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">Not on this ladder: {unplaced.map((m) => REL_LABEL[m.rel]).join(', ')}.</p>}
          </div>
          <Verdict tone={top !== 'ladder' ? 'ok' : out.decision === 'tie' || out.decision === 'none' ? 'warn' : 'ok'}
            title={top === 'agent' ? 'The agent decides' : top === 'guardian' ? 'The guardian decides' : out.decision === 'tie' ? 'Deadlock' : out.decision === 'none' ? 'No surrogate on the ladder' : `Decision: ${out.decision}`}>
            {top === 'agent' ? 'A health care agent chosen by the patient outranks the default ladder; family members advise but do not decide.' : top === 'guardian' ? 'A guardian with health authority decides; the default ladder applies only when there is no agent or guardian.' : out.how}
          </Verdict>
        </div>
      </div>
      <div className="mt-4 rounded-xl border p-3">
        <Label>Which standard should the surrogate use?</Label>
        <div className="grid min-w-0 gap-3 md:grid-cols-2">
          <div className="min-w-0 space-y-2">
            <Slider label="Evidence of the patient's wishes" value={evidence} min={0} max={3} onChange={setEvidence} hint={['None known', 'General values only', 'Specific prior statements', 'Written instruction on point'][evidence]} accent={`hsl(${HUE} 70% 50%)`} />
            <div className="flex justify-between text-[10px] font-semibold uppercase text-muted-foreground"><span>Best interests</span><span>Substituted judgment</span><span>Own instruction</span></div>
            <Toggle label="Decision is to withdraw life support" on={withdraw} onChange={setWithdraw} />
            <Toggle label="State demands clear and convincing evidence" hint="Allowed by Cruzan (1990); only some states do" on={cc} onChange={setCc} />
          </div>
          <div className="min-w-0">
            <Verdict tone={std.tone} title={std.label}>{std.detail}</Verdict>
            <Cite ids={['dc-ama-212', 'dc-cruzan1990']} className="mt-1" />
          </div>
        </div>
      </div>
    </Frame>
  );
}
