import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { emptyBrain, ingestDocument } from "../server/brain-pipeline.mjs";
import { buildPmPlan, customerRequests, formatDubai, qualityGate } from "../server/pm-plan.mjs";
import { buildBotsBoard, buildWorkspace } from "../server/bots-board.mjs";
import { UTILISATION_TARGETS, utilisationTargetFor } from "../server/utilisation-targets.mjs";
import { publicBrain } from "../server/brain-api.mjs";

function contrast(hexA, hexB) {
  const channel = (hex, offset) => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  const lum = (hex) => 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);
  const left = lum(hexA);
  const right = lum(hexB);
  return (Math.max(left, right) + 0.05) / (Math.min(left, right) + 0.05);
}

test("an empty brain shows 13 unfinished steps and no customer hazard", () => {
  const plan = buildPmPlan(emptyBrain());
  assert.equal(plan.total, 13);
  assert.equal(plan.percent, 0);
  assert.equal(plan.hazardCount, 0);
  assert.deepEqual(customerRequests(emptyBrain()), []);
  assert.deepEqual(plan.steps.map((step) => step.status), Array(13).fill("not_started"));
  assert.equal(publicBrain(emptyBrain(), "customer", {}).percent, 0);
  assert.equal(publicBrain(emptyBrain(), "customer", {}).workspaces.sales.notStarted, true);
});

test("the quality gate uses quality.mjs", () => {
  const brain = { ...emptyBrain(), datasets: { targets: { rows: [{ metric_id: "" }], schema: [{ name: "metric_id", type: "string" }] } }, quality: { fetchedAt: "2026-11-11T05:10:00.000Z" } };
  assert.equal(qualityGate(brain).status, "blocked");
  assert.match(qualityGate(brain).reason, /metric_id/);
  assert.equal(buildPmPlan(brain).steps.find((step) => step.id === "quality").ranLabel, formatDubai("2026-11-11T05:10:00.000Z"));
});

test("a recorded customer request is the only hazard", () => {
  const plan = buildPmPlan({ ...emptyBrain(), requests: [{ id: "kpi", phase: 3, step: 9, title: "Approve definitions", detail: "Two definitions are waiting.", requestedAt: "2026-11-11T06:30:00.000Z" }] });
  assert.equal(plan.hazardCount, 1);
  assert.equal(plan.phases[2].hazards, 1);
  assert.equal(plan.phases[0].hazards, 0);
});

test("utilisation targets are one pending config", () => {
  assert.equal(UTILISATION_TARGETS.pendingConfirmation, true);
  assert.equal(utilisationTargetFor("delivery").percent, 80);
  assert.equal(utilisationTargetFor("sales").percent, 70);
  assert.equal(utilisationTargetFor("marketing").pendingConfirmation, true);
});

test("bots sort by status and a not-started workspace stays empty", () => {
  const hours = { sample: true, rows: [{ department: "Marketing", headcount: 4, hours_available_oct_2026: 100, hours_utilized_oct_2026: 60, billable_hours_oct_2026: 10 }] };
  const board = buildBotsBoard({ ...emptyBrain(), confirmed: { marketing: true }, datasets: { hours } });
  assert.equal(board.cards[0].id, "marketing");
  assert.equal(board.cards[0].status, "below");
  assert.equal(board.cards[0].target, 70);
  assert.equal(board.cards.every((card) => card.color == null), true);
  const quiet = buildWorkspace(emptyBrain(), "sales", board.cards.find((card) => card.id === "sales"));
  assert.equal(quiet.notStarted, true);
  assert.equal(quiet.kpis.every((kpi) => kpi.status === "not-started"), true);
  assert.equal(quiet.workflows.every((flow) => flow.status === "planned"), true);
  assert.equal(quiet.tasks.every((task) => task.assignee === "Not assigned"), true);
});

test("a complete corpus can finish the quality gate without starting unimplemented steps", () => {
  const ingested = ingestDocument(emptyBrain(), { name: "notes.md", text: "Ethikcorp sells leadership programmes.", sourceId: "sample" });
  const brain = {
    ...ingested.brain, ownershipReady: true, ownership: [{ ownerName: "Ada" }],
    semantic: { status: "built", synonyms: { sales: "Sales" }, serviceLineAliases: {}, departmentAliases: {} },
    instruction: { pairs: 1, validated: true },
    datasets: {
      revenue: { rows: [{ month: "2026-10", service_line: "A", revenue_aed: 10 }], schema: [{ name: "revenue_aed", type: "number" }] },
      clients: { rows: [{ client_id: "c1", revenue_recognized_ttm_aed: 10 }], schema: [] },
      pipeline: { rows: [{ deal_id: "d1", stage: "Closed Won", value_aed: 5, win_probability_pct: 100 }], schema: [] },
      hours: { rows: [{ department: "Sales & BD", headcount: 2, hours_available_oct_2026: 10, hours_utilized_oct_2026: 8, billable_hours_oct_2026: 4 }], schema: [] },
      targets: { rows: [{ metric_id: "u", metric: "utilisation_pct" }], schema: [] },
      consistency: { rows: [{ recognised_revenue_ttm: 10, ttm_bookings_closed_won: 5, open_pipeline_gross: 0, open_pipeline_weighted: 0, headcount_total: 2, hours_available_oct_2026: 10, hours_utilized_oct_2026: 8, billable_hours_oct_2026: 4 }] }
    }
  };
  const plan = buildPmPlan(brain);
  assert.equal(plan.steps.find((step) => step.id === "quality").status, "done");
  for (const id of ["access", "pii", "review", "publish", "monitor"]) assert.equal(plan.steps.find((step) => step.id === id).status, "not_started", id);
});

test("state colours pass WCAG AA, including the sidebar orange", () => {
  const pairs = [["#3D4751", "#EEF1F4", 4.5], ["#0B5CAD", "#E8F1FB", 4.5], ["#1E7B45", "#E8F5EC", 4.5], ["#B42318", "#FEF3F2", 4.5], ["#FFFFFF", "#C25400", 4.5], ["#C25400", "#FFFFFF", 4.5], ["#E07B39", "#0B0D10", 4.5], ["#0B0D10", "#FDB022", 4.5], ["#7A2E0E", "#FEF0C7", 4.5], ["#93370D", "#FFFFFF", 4.5], ["#5B6670", "#FFFFFF", 4.5]];
  for (const [ink, paper, minimum] of pairs) assert.ok(contrast(ink, paper) >= minimum, `${ink} on ${paper}`);
  assert.ok(contrast("#C25400", "#0B0D10") < 4.5);
  const css = readFileSync(new URL("../src/portal.css", import.meta.url), "utf8");
  for (const hex of ["#E07B39", "#FDB022", "#C25400", "#B42318", "#1E7B45", "#0B5CAD"]) assert.match(css, new RegExp(hex, "i"));
});
