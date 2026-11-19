import React from "react";
import { StateChip, StepCard, type PmPlan, type PmRequest, type StepStatus } from "./build-pages";

const LABEL: Record<StepStatus, string> = { not_started: "Not started", in_progress: "In progress", done: "Completed", blocked: "Blocked" };

function formatWhen(iso: string) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dubai", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(date)} (UTC+4)`;
}

export function CustomerPm({ plan, phase, notice, onSpeak, onAction, work }: {
  plan: PmPlan; phase: number; notice: string; onSpeak: () => void; onAction: (action: string) => void; work: React.ReactNode;
}) {
  const current = plan.phases.find((item) => item.n === phase) || plan.phases[0];
  const steps = plan.steps.filter((step) => step.phase === current.n);
  const hazards = plan.requests.filter((item) => item.phase === current.n);
  const first = plan.requests[0];
  return <div className="board pm-board customer-pm">
    <header className="pm-head">
      <div>
        <p className="eyebrow">Phase {current.n} of 4 · {current.owner === "You" ? "your part of the build" : "run by Aqionlabs"}</p>
        <h1>{current.title}</h1>
        <p className="sub">{current.sub}</p>
      </div>
      {current.n === 1 ? <button type="button" className="btn ghost" onClick={onSpeak}>Speak status</button> : <span className="state-chip not_started">Status only</span>}
    </header>
    {notice ? <p className="note" role="status">{notice}</p> : null}
    {first ? <div className="hazard-banner" role="status"><StateChip kind="hazard" label="Action needed" /><p>Action needed from you in Phase {first.phase} · {plan.phases.find((item) => item.n === first.phase)?.title}. {first.title}.</p><a href={`#pm/phase-${first.phase}`}>Go to step {first.step}</a></div> : null}
    <section className="card glance" aria-label="Your build at a glance">
      <div className="progress-h"><h3>Your build at a glance</h3><p>{plan.done} of {plan.total} steps completed · overall {plan.percent}%</p></div>
      <div className="phase-cols">{plan.phases.map((item) => <a className={`glance-card${item.n === current.n ? " current" : ""}${item.hazards ? " hazard" : ""}`} key={item.n} href={`#pm/phase-${item.n}`}>
        <span>Phase {item.n} · {item.owner}</span>
        <b>{item.title}</b>
        {item.hazards ? <StateChip kind="hazard" label="Action needed" /> : <StateChip kind={item.status} label={LABEL[item.status]} />}
        <div className="psegs">{plan.steps.filter((step) => step.phase === item.n).map((step) => <span key={step.n} className={`pseg ${step.status}`} title={`Step ${step.n}, ${step.title}, ${LABEL[step.status]}`} />)}</div>
        <small>{item.done} of {item.total} completed</small>
      </a>)}</div>
    </section>
    <section className="phase-block" aria-label={`Phase ${current.n} steps`}>
      <header className="phase-h"><h2>Phase {current.n} · {current.owner === "You" ? "Your steps" : "Steps in this phase"}</h2><p className="phase-meta">{current.done} of {current.total} completed{current.owner === "You" ? " · each step has an owner on your side" : " · status only"}</p></header>
      {current.n === 1 ? <div className="step-grid">{steps.map((step) => <StepCard key={step.id} step={step} steps={plan.steps} onAction={onAction} />)}</div> : <div className="ro-list">{steps.map((step) => {
        const request = hazards.find((item) => item.step === step.n);
        return <article className={request ? "ro-row hazard" : "ro-row"} key={step.id} aria-label={`Step ${step.n}, ${step.title}, ${LABEL[step.status]}${request ? ", action needed from you" : ""}`}>
          <span className="step-no">{step.n}</span>
          <div><b>{step.title}</b><p>{step.description}</p>{request ? <HazardCallout request={request} /> : null}</div>
          {request ? <StateChip kind="hazard" label="Action needed" /> : <StateChip kind={step.status} label={LABEL[step.status]} />}
        </article>;
      })}</div>}
    </section>
    {work}
    {current.n === 1 ? <section className="card note-card"><h2>What happens after Phase 1</h2><p>Aqionlabs brings your files in, builds the knowledge layer and prepares BusinessBrain for your sign-off. You only see status for those steps. If we need anything from you, a yellow marker appears on BusinessBrain PM, on the phase and on the step.</p></section> : <nav className="phase-nav"><a href={`#pm/phase-${Math.max(1, current.n - 1)}`}>‹ Phase {current.n - 1} · {plan.phases[current.n - 2]?.title}</a>{current.n < 4 ? <a href={`#pm/phase-${current.n + 1}`}>Phase {current.n + 1} · {plan.phases[current.n]?.title} ›</a> : <span />}</nav>}
  </div>;
}

function HazardCallout({ request }: { request: PmRequest }) {
  return <div className="hazard-call"><p><b>Action needed from you</b></p><p>{request.detail || request.title}</p>{request.requestedAt ? <p className="note">Requested {formatWhen(request.requestedAt)}</p> : null}<button type="button" className="btn" onClick={() => { const node = document.getElementById("pm-work"); node?.scrollIntoView({ block: "start" }); }}>{request.title}</button></div>;
}
