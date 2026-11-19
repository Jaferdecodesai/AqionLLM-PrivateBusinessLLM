import React, { useState } from "react";
import catalog from "../shared/departments.json";

export type StepStatus = "not_started" | "in_progress" | "done" | "blocked";
export type PmStep = {
  n: number; id: string; phase: number; title: string; description: string; status: StepStatus;
  reason: string; metrics: { label: string; value: string }[]; owner: string; ranLabel: string;
  dependsOn: number | null; action: string; label: string;
};
export type PmPhase = { n: number; title: string; summary: string; owner: string; sub: string; done: number; total: number; status: StepStatus; hazards: number };
export type PmRequest = { id: string; phase: number; step: number; title: string; detail: string; requestedAt: string };
export type PmPlan = {
  steps: PmStep[]; phases: PmPhase[]; done: number; total: number; percent: number;
  counts: Record<StepStatus, number>; blocked: PmStep | null; requests: PmRequest[]; hazardCount: number;
  documents: number; passages: number; connected: number; sample: boolean;
};
export type BotCard = {
  id: string; code: string; name: string; mandate: string;
  status: "below" | "healthy" | "building" | "not_started"; statusLabel: string;
  utilisation: number | null; billable: number | null; sample: boolean; target: number;
  below: boolean; pointsBelow: number | null; workflowsReady: number; workflowsTotal: number; builtPct: number;
  note: string; owner: string; actionLabel: string;
};
export type BotsBoard = {
  sample: boolean; measured: boolean; targetNote: string; deliveryPercent: number; otherPercent: number;
  totals: { live: number; healthy: number; total: number; below: number; belowNames: string[]; belowIds: string[]; workflowsReady: number; workflowsTotal: number; averageUtilisation: number | null; measuredDepartments: number; people: number | null; period: string };
  cards: BotCard[];
};

const STATUS_LABEL: Record<StepStatus, string> = { not_started: "Not started", in_progress: "In progress", done: "Done", blocked: "Blocked" };

export function stepAction(step: PmStep, steps: PmStep[], portalMode?: string) {
  if (step.action === "unavailable" || (portalMode === "customer" && (step.action === "connections" || step.action === "upload"))) return { action: "unavailable", label: "Not available in this prototype", disabled: true };
  if (step.dependsOn && step.status === "not_started") {
    const previous = steps.find((item) => item.n === step.dependsOn);
    if (previous && (previous.status === "not_started" || previous.status === "blocked")) return { action: "wait", label: `Waiting for step ${previous.n}`, disabled: true };
  }
  return { action: step.action, label: step.label, disabled: false };
}

function Glyph({ kind }: { kind: string }) {
  const props = { width: 14, height: 14, viewBox: "0 0 16 16", "aria-hidden": true as const };
  if (kind === "done") return <svg {...props}><circle cx="8" cy="8" r="6.2" fill="currentColor" /><path d="M5.1 8.2 7 10.1 11 6.2" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;
  if (kind === "in_progress") return <svg {...props}><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M8 2.2a5.8 5.8 0 0 1 0 11.6z" fill="currentColor" /></svg>;
  if (kind === "blocked") return <svg {...props}><polygon points="5,1.6 11,1.6 14.4,5 14.4,11 11,14.4 5,14.4 1.6,11 1.6,5" fill="currentColor" /><path d="M8 4.6v4.2M8 11.2v.2" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" /></svg>;
  if (kind === "below" || kind === "hazard") return <svg {...props}><path d="M8 1.6 14.5 14H1.5z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" /><path d="M8 6.2v3.4M8 11.6v.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>;
  return <svg {...props}><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2.2 2" /></svg>;
}

export function StateChip({ kind, label }: { kind: string; label: string }) {
  const tone = kind === "optional" || kind === "hazard" ? kind : kind;
  return <span className={`state-chip ${tone}`}><Glyph kind={kind} /><span>{label}</span></span>;
}

function ranText(step: PmStep) {
  if (step.ranLabel) return `Owner · last run ${step.ranLabel}`;
  if (step.status === "not_started") return "Owner · not run yet";
  return "Owner · run time not recorded";
}

function StatTile({ label, value, caption, percent, warn }: { label: string; value: string; caption: string; percent?: number | null; warn?: boolean }) {
  return <article className={warn ? "stat-tile is-below" : "stat-tile"}><span className="stat-label">{label}</span><b className="stat-value">{value}</b><span className={warn ? "stat-caption warn" : "stat-caption"}>{caption}</span>{percent == null ? <span className="stat-bar spacer" aria-hidden="true" /> : <span className="stat-bar" aria-hidden="true"><i style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} /></span>}</article>;
}

export function StepCard({ step, steps, portalMode, onAction }: { step: PmStep; steps: PmStep[]; portalMode?: string; onAction: (action: string) => void }) {
  const action = stepAction(step, steps, portalMode);
  const primary = !action.disabled && (step.status === "blocked" || step.status === "in_progress");
  return <article className={step.status === "blocked" ? "card step-card is-blocked" : "card step-card"} id={`pm-step-${step.n}`} aria-label={`Step ${step.n}, ${step.title}, ${STATUS_LABEL[step.status]}`}>
    <div className="step-top"><span className="step-no">{step.n}</span><StateChip kind={step.status} label={STATUS_LABEL[step.status]} /></div>
    <h3 className="step-title">{step.title}</h3>
    <p className="step-desc">{step.description}</p>
    {step.status === "blocked" && step.reason ? <p className="reason"><span className="sr-only">Blocked because: </span>{step.reason}</p> : null}
    <div className="metric-box">{step.metrics.map((metric) => <div key={metric.label}><span>{metric.label}</span><b>{metric.value}</b></div>)}</div>
    <div className="step-foot"><div className="owner-line"><span className="owner-mark" aria-hidden="true">—</span><span><b>{step.owner}</b><small>{ranText(step)}</small></span></div><button type="button" className={primary ? "btn" : "btn ghost"} aria-disabled={action.disabled || undefined} onClick={() => { if (!action.disabled) onAction(action.action); }}>{action.label}</button></div>
  </article>;
}

export function PmPage({ plan, finetune, residency, portalMode, notice, onSpeak, onExport, onAction, work }: {
  plan: PmPlan; finetune: string; residency: { prototype: string; embedding: string; llm: string; production: string };
  portalMode?: string; notice: string; onSpeak: () => void; onExport: () => void; onAction: (action: string) => void; work: React.ReactNode;
}) {
  const quality = plan.steps.find((step) => step.id === "quality");
  const qualityCaption = quality?.status === "blocked" ? "Files held at step 7" : quality?.status === "done" ? "All checked files passed" : quality?.status === "in_progress" ? "Checks still in progress" : "Not run yet";
  return <div className="board pm-board">
    <header className="pm-head"><div><h1>Build the company brain</h1><p className="sub">13 steps in 4 phases. Each step has an owner, evidence and an exit check.</p></div><div className="pm-actions"><button type="button" className="btn ghost" onClick={onSpeak}>Speak status</button><button type="button" className="btn ghost" onClick={onExport}>Export plan</button></div></header>
    {notice ? <p className="note" role="status">{notice}</p> : null}
    {plan.blocked ? <div className="block-banner" role="status"><StateChip kind="blocked" label="Blocked" /><p><span className="sr-only">Blocked because: </span>Step {plan.blocked.n}, {plan.blocked.title}. {plan.blocked.reason}</p><a href={`#pm-step-${plan.blocked.n}`}>Go to step {plan.blocked.n}</a></div> : null}
    <div className="stat-row">
      <StatTile label="Build progress" value={`${plan.percent}%`} caption={`${plan.done} of ${plan.total} steps done`} percent={plan.percent} />
      <StatTile label="Documents ingested" value={String(plan.documents)} caption={plan.documents === 0 ? "No documents yet" : plan.sample ? "Sample files from the demo corpus" : `From ${plan.connected} connected sources`} />
      <StatTile label="Passing quality gate" value={quality?.status === "not_started" ? "—" : quality?.metrics[0].value || "—"} caption={qualityCaption} />
      <StatTile label="Passages indexed" value={String(plan.passages)} caption={plan.passages ? "In the retrieval index" : "None indexed yet"} />
    </div>
    <section className="card progress-card" aria-label="Progress by phase">
      <div className="progress-h"><h3>Progress by phase</h3><p>{plan.done} of {plan.total} steps done · counts finished steps, not a forecast</p></div>
      <div className="phase-cols">{plan.phases.map((phase) => <div key={phase.n}><div className="phase-line"><b>Phase {phase.n} · {phase.title}</b><span>{phase.done} / {phase.total} done</span></div><div className="psegs">{plan.steps.filter((step) => step.phase === phase.n).map((step) => <span key={step.n} className={`pseg ${step.status}`} title={`Step ${step.n}, ${step.title}, ${STATUS_LABEL[step.status]}`} />)}</div></div>)}</div>
      <div className="legend-row">{(["done", "in_progress", "blocked", "not_started"] as StepStatus[]).map((status) => <span className="legend-item" key={status}><StateChip kind={status} label={STATUS_LABEL[status]} /><span className="count">{plan.counts[status]}</span></span>)}</div>
    </section>
    {plan.phases.map((phase) => {
      const items = plan.steps.filter((step) => step.phase === phase.n);
      return <section className="phase-block" key={phase.n}><header className="phase-h"><h2><span>Phase {phase.n}</span> {phase.title}</h2><p className="phase-meta">{phase.summary}</p></header><div className={items.length === 4 ? "step-grid wide" : "step-grid"}>{items.map((step) => <StepCard key={step.id} step={step} steps={plan.steps} portalMode={portalMode} onAction={onAction} />)}</div></section>;
    })}
    {work}
    <section className="card optional-row"><StateChip kind="optional" label="Optional" /><div><b>Fine-tune (LoRA)</b><p>{finetune} Considered only after step 10 evals show retrieval is not enough.</p></div><button type="button" className="btn ghost" onClick={() => onAction("criteria")}>Read the criteria</button></section>
    <section className="card note-card"><h2>Where this prototype runs</h2><p>{residency.prototype}</p><p className="note">{residency.embedding} {residency.llm}</p><p className="note">{residency.production}</p></section>
  </div>;
}

export function BotsHome({ board }: { board: BotsBoard }) {
  const [show, setShow] = useState("all");
  const [banner, setBanner] = useState(() => sessionStorage.getItem("bos-bots-banner") !== "off");
  const visible = show === "all" ? board.cards : board.cards.filter((card) => card.id === show);
  return <div className="board bots-board">
    <header className="pm-head"><div><h1>Businessbots</h1><p className="sub">One bot per department, answering only from approved BusinessBrain sources.</p></div><label className="show-filter">Show<select aria-label="Show departments" value={show} onChange={(event) => setShow(event.target.value)}><option value="all">All {board.totals.total} departments</option>{catalog.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label></header>
    {banner ? <div className="info-banner" role="status"><span>{board.measured ? (board.sample ? "Sample data — utilisation is illustrative until live sources are connected. " : "") : "No utilisation is recorded yet. "}{board.targetNote}</span><button type="button" onClick={() => { sessionStorage.setItem("bos-bots-banner", "off"); setBanner(false); }}>Dismiss</button></div> : null}
    <div className="stat-row">
      <StatTile label="Bots live" value={`${board.totals.live} / ${board.totals.total}`} caption={board.totals.live ? `${board.totals.healthy} healthy · ${board.totals.below} below the pending target` : "None confirmed yet"} percent={board.totals.total ? Math.round((board.totals.live / board.totals.total) * 100) : 0} />
      <StatTile label="Below target" value={String(board.totals.below)} caption={board.totals.below ? `▼ ${board.totals.belowNames.join(", ")}` : "None below the pending target"} warn={board.totals.below > 0} />
      <StatTile label="Workflows ready" value={`${board.totals.workflowsReady} / ${board.totals.workflowsTotal}`} caption={board.totals.workflowsReady ? "Confirmed departments and recorded build work" : "None recorded yet"} percent={board.totals.workflowsTotal ? Math.round((board.totals.workflowsReady / board.totals.workflowsTotal) * 100) : 0} />
      <StatTile label="Average utilisation" value={board.totals.averageUtilisation == null ? "—" : `${board.totals.averageUtilisation.toFixed(1)}%`} caption={board.totals.averageUtilisation == null ? "Not measured" : `${board.totals.period} · mean of ${board.totals.measuredDepartments}`} percent={board.totals.averageUtilisation} />
    </div>
    <section className="card colour-key" aria-label="What the colours mean"><h3>What the colours mean</h3><ul>
      <li><StateChip kind="done" label="Live · healthy" /><span>Green: confirmed and at or above the pending target</span></li>
      <li><StateChip kind="in_progress" label="In build" /><span>Blue: being built or active work</span></li>
      <li><StateChip kind="below" label="Live · below target" /><span>Orange: a KPI is below the pending target</span></li>
      <li><StateChip kind="not_started" label="Not started" /><span>Grey: no build work recorded yet</span></li>
    </ul><p className="note">Delivery-type teams default to {board.deliveryPercent}%. Other departments default to {board.otherPercent}%. Pending Jafer's confirmation.</p></section>
    <header className="phase-h"><h2>Department bots</h2><p className="phase-meta">Sorted by status: below target first, then live, in build, not started</p></header>
    <div className="bot-grid">{visible.map((card) => {
      const live = card.status === "healthy" || card.status === "below";
      return <article className={`card bot-card ${card.status}`} key={card.id} aria-label={`${card.name} bot, ${card.statusLabel}`}>
        <div className="bot-top"><span className="mono">{card.code}</span><StateChip kind={card.status === "healthy" ? "done" : card.status === "building" ? "in_progress" : card.status === "below" ? "below" : "not_started"} label={card.statusLabel} /></div>
        <h3><a href={`#bots/${card.id}`}>{card.name}</a></h3>
        <p className="mandate">{card.mandate}</p>
        <div className="util-block"><div className="util-h"><span>Utilisation{card.sample ? " · sample" : ""}</span><b className={card.below ? "below" : ""}>{card.utilisation == null ? "—" : card.below ? `▼ ${card.utilisation.toFixed(1)}%` : `${card.utilisation.toFixed(1)}%`}</b></div><div className="util-track" aria-hidden="true">{card.utilisation != null ? <span style={{ width: `${Math.min(100, card.utilisation)}%`, background: card.below ? "#C25400" : "#1F5FBF" }} /> : null}<i style={{ left: `${Math.min(100, card.target)}%` }} /></div><small className={card.below ? "util-note below" : "util-note"}>{card.utilisation == null ? `Pending target ${card.target}% · not measured` : card.below ? `Pending target ${card.target}% · below target` : `Pending target ${card.target}% · at or above target`}</small></div>
        <div className="metric-box">{live ? <><div><span>Workflows</span><b>{card.workflowsTotal}</b></div><div><span>Billable</span><b>{card.billable == null ? "—" : `${card.billable.toFixed(1)}%`}</b></div></> : <><div><span>Workflows ready</span><b>{card.workflowsReady} / {card.workflowsTotal}</b></div><div><span>Bot built</span><b>{card.builtPct}%</b></div></>}</div>
        <p className="status-note">{card.note}</p>
        <div className="step-foot"><div className="owner-line"><span className="owner-mark" aria-hidden="true">—</span><span><b>{card.owner}</b><small>Bot owner</small></span></div><a className={card.status === "below" ? "btn" : "btn ghost"} href={`#bots/${card.id}`}>{card.actionLabel}</a></div>
      </article>;
    })}</div>
  </div>;
}
