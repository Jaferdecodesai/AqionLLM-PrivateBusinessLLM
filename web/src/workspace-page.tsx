import React, { useState } from "react";
import { LiveChart, type ChartSpec } from "./charts";
import { StateChip } from "./build-pages";
import { formatCompact } from "./format";

type Task = { id: string; title: string; context: string; assignee: string; due: string; status: string; sample?: boolean };
type Flow = { id: string; name: string; status: string; trigger: string; steps: { label: string; kind: string }[]; lastRun: string; nextRun: string; note: string; sample?: boolean };
export type Workspace = {
  id: string; code: string; name: string; mandate: string; status: string; statusLabel: string; owner: string;
  people: number | null; utilisation: number | null; target: number | null; sample: boolean; notStarted: boolean; sources: string[];
  kpis: { id: string; label: string; value: number | string | null; caption: string; status: string; unit?: string; sample?: boolean }[];
  deals: { client: string; stage: string; value: number; weighted: number }[];
  stages: { name: string; value: number }[];
  lines: { name: string; value: number }[];
  hours: { name: string; value: number }[];
  tasks: Task[]; pending: Task[]; workflows: Flow[]; emptyCharts: boolean;
};

function money(value: number) {
  return formatCompact(value, "AED");
}

function kpiText(kpi: Workspace["kpis"][number]) {
  if (kpi.status === "not-started") return "—";
  if (kpi.value == null || kpi.status === "not-measured") return "—";
  if (typeof kpi.value === "string") return kpi.value;
  if (kpi.unit === "%") return `${kpi.value.toFixed(1)}%`;
  if (kpi.unit === "AED") return money(kpi.value);
  return String(kpi.value);
}

export function WorkspacePage({ workspace }: { workspace: Workspace }) {
  const [banner, setBanner] = useState(true);
  const [page, setPage] = useState(0);
  const pageSize = 7;
  const slice = workspace.tasks.slice(page * pageSize, page * pageSize + pageSize);
  const kind = workspace.status === "healthy" ? "done" : workspace.status === "building" ? "in_progress" : workspace.status === "below" ? "below" : "not_started";
  const stageChart: ChartSpec | null = workspace.stages.length ? { id: "ws-stages", type: "bar", title: "Pipeline by stage", unit: "AED", sample: workspace.sample, span: 6, series: workspace.stages.map((item) => ({ name: item.name, value: item.value })), aria: `Open pipeline by stage. ${workspace.stages.map((item) => `${item.name} AED ${item.value}`).join(", ")}.` } : null;
  const hoursChart: ChartSpec | null = workspace.hours.length ? { id: "ws-hours", type: "bar", title: "Manual hours per week", unit: "h", sample: true, span: 6, series: workspace.hours.map((item) => ({ name: item.name, value: item.value })), aria: "Manual hours per week from the sample workflow file." } : null;
  const mixChart: ChartSpec | null = workspace.lines.length ? { id: "ws-mix", type: "donut", title: "Pipeline mix", unit: "AED", sample: workspace.sample, span: 4, series: workspace.lines.map((item) => ({ name: item.name, value: item.value })), aria: `Open pipeline mix. ${workspace.lines.map((item) => `${item.name} AED ${item.value}`).join(", ")}.` } : null;
  return <div className="board workspace">
    <p className="back-link"><a href="#bots">‹ All departments</a></p>
    <header className="ws-head">
      <span className="mono lg">{workspace.code}</span>
      <div>
        <h1>{workspace.name}</h1>
        <p className="sub">{workspace.mandate}</p>
        <p className="note">{workspace.owner} · Department owner{workspace.people ? ` · ${workspace.people} people` : ""}{workspace.utilisation != null ? ` · Oct 2026 utilisation ${workspace.utilisation.toFixed(1)}% (pending target ${workspace.target}%)` : ""}. Sources: {workspace.sources.length ? workspace.sources.join(", ") : "none connected"}.</p>
      </div>
      <StateChip kind={kind} label={workspace.statusLabel} />
    </header>
    <div className="pm-actions"><a className="btn ghost" href="#bots">Ask the {workspace.name} bot</a><button type="button" className="btn ghost" onClick={() => exportWorkspace(workspace)}>Export</button></div>
    {banner && workspace.sample ? <div className="info-banner" role="status"><span>Sample data. Figures come from the indexed demo tables. Items marked catalogue are not live assignments.</span><button type="button" onClick={() => setBanner(false)}>Dismiss</button></div> : null}
    {!workspace.sample && workspace.notStarted ? <div className="info-banner" role="status"><span>This department bot has not started. Counts below are the catalogue, not live work.</span></div> : null}
    <div className="stat-row">{workspace.kpis.map((kpi) => <article className={`stat-tile${kpi.status === "below-target" ? " is-below" : ""}`} key={kpi.id}><span className="stat-label">{kpi.label}</span><b className="stat-value">{kpiText(kpi)}</b><span className={kpi.status === "below-target" ? "stat-caption warn" : "stat-caption"}>{kpi.caption}</span>{kpi.status === "not-started" ? <span className="state-chip not_started">Not started</span> : kpi.status === "below-target" ? <span className="state-chip below">▼ Below target</span> : kpi.status === "on-target" ? <span className="state-chip done">✓ On target</span> : <span className="stat-bar spacer" aria-hidden="true" />}</article>)}</div>
    {workspace.emptyCharts ? <section className="card note-card"><h2>Charts</h2><p>Charts appear when the first source is connected.</p></section> : <div className="chart-row">
      {mixChart ? <div className="chart-card span-4"><LiveChart spec={mixChart} /></div> : null}
      {stageChart ? <div className="chart-card span-6"><LiveChart spec={stageChart} /></div> : null}
      {hoursChart ? <div className="chart-card span-6"><LiveChart spec={hoursChart} /></div> : null}
    </div>}
    <section className="card chart-card data-table span-8"><div className="card-h"><h3>Tasks assigned</h3><span className="meta">{workspace.tasks.length} in the catalogue and saved tasks</span></div>
      <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Task</th><th>Assignee</th><th>Due</th><th>Status</th></tr></thead><tbody>{slice.map((task) => <tr key={task.id}><td className="task-cell"><b>{task.title}</b>{task.context ? <small>{task.context}</small> : null}</td><td>{task.assignee}</td><td>{task.due || "—"}</td><td><span className="state-chip not_started">Not started</span></td></tr>)}</tbody></table></div>
      <div className="pager"><span>{workspace.tasks.length ? `${page * pageSize + 1}–${Math.min(workspace.tasks.length, (page + 1) * pageSize)} of ${workspace.tasks.length}` : "None"}</span><button type="button" className="btn ghost sm" disabled={page === 0} onClick={() => setPage((value) => value - 1)}>Previous</button><button type="button" className="btn ghost sm" disabled={(page + 1) * pageSize >= workspace.tasks.length} onClick={() => setPage((value) => value + 1)}>Next</button></div>
    </section>
    <section className="card chart-card span-4"><div className="card-h"><h3>Pending tasks</h3><span className="meta">{workspace.pending.length} open</span></div>{workspace.pending.length ? <ul className="pending-list">{workspace.pending.slice(0, 7).map((task) => <li key={task.id}><b>{task.title}</b><span>{task.assignee}</span></li>)}</ul> : <p>No pending tasks are recorded.</p>}</section>
    <section className="span-12"><h2>Automated workflows</h2><p className="phase-meta">{workspace.workflows.filter((flow) => flow.status === "live").length} live · {workspace.workflows.filter((flow) => flow.status === "building").length} in build · {workspace.workflows.filter((flow) => flow.status === "planned").length} planned</p></section>
    {workspace.workflows.map((flow) => <article className={`card flow-card ${flow.status}`} key={flow.id}><div className="flow-h"><div><StateChip kind={flow.status === "live" ? "done" : flow.status === "building" ? "in_progress" : "not_started"} label={flow.status === "live" ? "Live" : flow.status === "building" ? "In build" : "Planned"} /><h3>{flow.name}</h3></div><p className="note">{flow.lastRun ? `Last run ${flow.lastRun}` : "No run recorded"} · {flow.nextRun || "Not scheduled"}</p></div><p><b>Trigger</b> {flow.trigger}</p><ol className="flow-steps">{flow.steps.map((step, index) => <li key={`${flow.id}-${index}`}><b>{index + 1}</b><span>{step.label}</span></li>)}</ol><p className="note">{flow.note}</p></article>)}
  </div>;
}

function exportWorkspace(workspace: Workspace) {
  const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), note: "Live department workspace. Catalogue tasks are not assignments.", workspace }, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${workspace.id}-workspace.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
