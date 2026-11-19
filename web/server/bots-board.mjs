import departments from "../shared/departments.json" with { type: "json" };
import { UTILISATION_TARGETS, utilisationTargetFor } from "./utilisation-targets.mjs";

const RANK = { below: 0, healthy: 1, building: 2, not_started: 3 };

function ratio(part, whole) {
  const available = Number(whole);
  if (!available) return null;
  return Math.round((Number(part) / available) * 1000) / 10;
}

export function buildBotsBoard(brain) {
  const current = brain || {};
  const rows = current.datasets?.hours?.rows || [];
  const sample = Boolean(current.datasets?.hours?.sample || rows.some((row) => row.sample));
  const confirmed = current.confirmed || {};
  const build = current.departmentBuild || {};
  const cards = departments.map((department) => {
    const row = rows.find((item) => item.department === department.name) || null;
    const utilisation = row ? ratio(row.hours_utilized_oct_2026, row.hours_available_oct_2026) : null;
    const billable = row ? ratio(row.billable_hours_oct_2026, row.hours_available_oct_2026) : null;
    const target = utilisationTargetFor(department.id);
    const below = utilisation != null && utilisation < target.percent;
    const pointsBelow = below ? Math.round((target.percent - utilisation) * 10) / 10 : null;
    const recorded = build[department.id] || {};
    const inBuild = !confirmed[department.id] && recorded.status === "in_progress";
    const isLive = Boolean(confirmed[department.id]);
    const workflowsTotal = department.workflows.length;
    const workflowsReady = isLive ? workflowsTotal : inBuild ? Math.max(0, Number(recorded.workflowsReady) || 0) : 0;
    const builtPct = isLive ? 100 : inBuild ? Math.max(0, Math.min(100, Number(recorded.builtPct) || 0)) : 0;
    let status = "not_started";
    if (inBuild) status = "building";
    else if (isLive && below) status = "below";
    else if (isLive) status = "healthy";
    const statusLabel = status === "below" ? "Live · below target" : status === "healthy" ? "Live · healthy" : status === "building" ? "In build" : "Not started";
    const note = status === "below"
      ? `Utilisation is ${pointsBelow} ${pointsBelow === 1 ? "point" : "points"} below the pending target.`
      : status === "healthy"
        ? (utilisation == null ? "Confirmed. Utilisation is not measured yet." : "Confirmed. Utilisation is at or above the pending target.")
        : status === "building"
          ? "Build work is recorded. The department is not confirmed."
          : "No build work is recorded for this department.";
    return {
      id: department.id, code: department.code, name: department.name, mandate: department.mandate,
      status, statusLabel, utilisation, billable, sample: Boolean(sample && row),
      target: target.percent, targetPending: true, targetGroup: target.group, below, pointsBelow,
      workflowsReady, workflowsTotal, builtPct, note, owner: "Owner not assigned",
      action: status === "below" ? "review" : status === "healthy" ? "open" : status === "building" ? "continue" : "start",
      actionLabel: "Open workspace"
    };
  });
  const order = new Map(departments.map((department, index) => [department.id, index]));
  cards.sort((left, right) => RANK[left.status] - RANK[right.status] || order.get(left.id) - order.get(right.id));
  const live = cards.filter((card) => card.status === "healthy" || card.status === "below");
  const belowCards = cards.filter((card) => card.status === "below");
  const measuredCards = cards.filter((card) => card.utilisation != null);
  const average = measuredCards.length ? Math.round((measuredCards.reduce((total, card) => total + card.utilisation, 0) / measuredCards.length) * 10) / 10 : null;
  const people = rows.reduce((total, row) => total + (Number(row.headcount) || 0), 0);
  return {
    sample, measured: rows.length > 0, pendingTargets: true, targetNote: UTILISATION_TARGETS.note,
    deliveryPercent: UTILISATION_TARGETS.deliveryPercent, otherPercent: UTILISATION_TARGETS.otherPercent,
    totals: {
      live: live.length, healthy: cards.filter((card) => card.status === "healthy").length, total: departments.length,
      below: belowCards.length, belowNames: belowCards.map((card) => card.name), belowIds: belowCards.map((card) => card.id),
      workflowsReady: cards.reduce((total, card) => total + card.workflowsReady, 0),
      workflowsTotal: departments.reduce((total, department) => total + department.workflows.length, 0),
      averageUtilisation: average, measuredDepartments: measuredCards.length, people: people || null,
      period: rows.length ? "October 2026" : ""
    },
    cards
  };
}

export function buildWorkspace(brain, departmentId, card) {
  const department = departments.find((item) => item.id === departmentId);
  if (!department) return null;
  const current = brain || {};
  const status = card?.status || "not_started";
  const started = status !== "not_started";
  const rows = current.datasets?.pipeline?.rows || [];
  const openStages = ["Discovery", "Qualification", "Proposal", "Negotiation"];
  const mine = rows.filter((row) => row.department === department.name);
  const open = mine.filter((row) => openStages.includes(row.stage));
  const won = mine.filter((row) => row.stage === "Closed Won");
  const lost = mine.filter((row) => row.stage === "Closed Lost");
  const sample = Boolean(current.datasets?.pipeline?.sample || current.datasets?.hours?.sample);
  const deals = open.map((row) => ({ client: row.client_name || "Unnamed", stage: row.stage, value: Number(row.value_aed) || 0, weighted: Math.round((Number(row.value_aed) || 0) * (Number(row.win_probability_pct) || 0) / 100) }));
  const weighted = deals.reduce((total, deal) => total + deal.weighted, 0);
  const gross = deals.reduce((total, deal) => total + deal.value, 0);
  const winRate = won.length + lost.length ? Math.round((won.length / (won.length + lost.length)) * 1000) / 10 : null;
  const hours = current.datasets?.hours?.rows?.find((row) => row.department === department.name);
  const available = Number(hours?.hours_available_oct_2026) || 0;
  const utilisation = available ? Math.round((Number(hours.hours_utilized_oct_2026) / available) * 1000) / 10 : null;
  const tasks = [
    ...(department.starterTasks || []).map((title, index) => ({ id: `catalogue-${index}`, title, context: "From the department catalogue. Not assigned.", assignee: "Not assigned", due: "", status: "not_started", sample: false })),
    ...(current.tasks || []).filter((task) => task.department === department.name).map((task) => ({ id: task.id, title: task.title, context: task.sample ? "Sample task" : "", assignee: "Not assigned", due: "", status: "not_started", sample: Boolean(task.sample) }))
  ];
  const map = current.workflowMaps?.[department.id];
  const saved = (current.automations || []).filter((item) => item.departmentId === department.id);
  const workflows = department.workflows.map((workflow) => {
    const automation = saved.find((item) => item.id === workflow.id || item.name === workflow.name);
    const flow = map?.flows?.find((item) => item.title === workflow.name);
    const live = Boolean(automation?.enabled);
    const building = Boolean(automation) && !live;
    return {
      id: workflow.id,
      name: workflow.name,
      status: live ? "live" : building || (started && flow) ? "building" : "planned",
      trigger: automation?.trigger || "Not scheduled",
      steps: (flow?.steps?.length ? flow.steps : workflow.sections || []).map((step) => ({ label: step, kind: "auto" })),
      lastRun: automation?.runs?.length ? automation.runs[automation.runs.length - 1].at : "",
      nextRun: "",
      note: flow ? "Sample workflow file" : "Planned from the department catalogue",
      sample: Boolean(flow || automation?.sample)
    };
  });
  const notStarted = status === "not_started";
  return {
    id: department.id, code: department.code, name: department.name, mandate: department.mandate,
    status, statusLabel: card?.statusLabel || "Not started", owner: "Owner not assigned",
    people: hours ? Number(hours.headcount) || null : null,
    utilisation, target: card?.target ?? null, sample, notStarted,
    sources: department.sourceIds || [],
    kpis: notStarted ? [
      { id: "pipeline", label: "Weighted pipeline", value: "—", caption: "No figure recorded", status: "not-started" },
      { id: "win", label: "Win rate", value: "—", caption: "No figure recorded", status: "not-started" },
      { id: "util", label: "Utilisation", value: "—", caption: "No figure recorded", status: "not-started" },
      { id: "bill", label: department.metrics?.[0] || "Billable", value: "—", caption: "No figure recorded", status: "not-started" }
    ] : [
      { id: "pipeline", label: "Weighted pipeline", value: mine.length ? weighted : null, caption: mine.length ? `${deals.length} open deals · gross AED ${gross.toLocaleString("en-AE")}` : "Not measured", status: mine.length ? "measured" : "not-measured", unit: "AED", sample },
      { id: "win", label: "Win rate", value: winRate, caption: winRate == null ? "Not measured" : `${won.length} won of ${won.length + lost.length} closed`, status: winRate == null ? "not-measured" : "measured", unit: "%", sample },
      { id: "util", label: "Utilisation", value: utilisation, caption: utilisation == null ? "Not measured" : `Pending target ${card?.target}%`, status: utilisation == null ? "not-measured" : card?.below ? "below-target" : "on-target", unit: "%", sample: Boolean(hours && sample) },
      { id: "ready", label: "Workflows ready", value: `${card?.workflowsReady ?? 0} / ${department.workflows.length}`, caption: department.metrics?.[0] || "Catalogue workflows", status: "measured" }
    ],
    deals, stages: [...open.reduce((map, row) => { const stage = row.stage; map.set(stage, (map.get(stage) || 0) + (Number(row.value_aed) || 0)); return map; }, new Map())].map(([name, value]) => ({ name, value: Math.round(value) })),
    lines: [...open.reduce((map, row) => { const line = row.service_line || "Other"; map.set(line, (map.get(line) || 0) + (Number(row.value_aed) || 0)); return map; }, new Map())].map(([name, value]) => ({ name, value: Math.round(value) })),
    hours: (map?.flows || []).filter((flow) => flow.steps?.length).map((flow) => ({ name: flow.title, value: flow.weeklyHours || 0 })),
    tasks, pending: tasks.filter((task) => task.status !== "done"), workflows,
    emptyCharts: notStarted || (!mine.length && !(map?.flows || []).length)
  };
}
