import departments from "../shared/departments.json" with { type: "json" };
import { SOURCES } from "../phase1/customer-logic.mjs";
import { KPI_TARGETS_PATH } from "./kpi-targets.mjs";
import { stageReport } from "./brain-pipeline.mjs";
import { crossCheck, validateTable } from "./quality.mjs";
import { KPI_DEFINITIONS } from "./semantic.mjs";

export const PM_TOTAL = 13;
const STATUSES = new Set(["not_started", "in_progress", "done", "blocked"]);
const TABLES = [
  ["revenue", "sample-data/monthly-revenue-by-service-line.csv"],
  ["clients", "sample-data/clients.csv"],
  ["pipeline", "sample-data/sales-pipeline.csv"],
  ["hours", "sample-data/department-headcount-and-hours.csv"],
  ["targets", KPI_TARGETS_PATH]
];
const PHASES = [
  { n: 1, title: "Prepare", summary: "Decide what goes in and who may see it", owner: "You", sub: "3 steps for your team. Aqionlabs runs phases 2–4 and shows their status here." },
  { n: 2, title: "Ingest & prepare", summary: "Bring files in, clean them and check them", owner: "Aqionlabs", sub: "Aqionlabs brings your files in and checks them. You see each step’s status." },
  { n: 3, title: "Build knowledge", summary: "Make it searchable and teach it the business", owner: "Aqionlabs", sub: "Your documents are made searchable and BusinessBrain learns your terms. You see each step’s status. We ask you only when your input is needed." },
  { n: 4, title: "Go live", summary: "Approve, publish and keep it fresh", owner: "Aqionlabs", sub: "Aqionlabs publishes the brain for approved roles and sets the refresh. You see each step’s status." }
];
const TARGET_METRIC = { utilisation: "utilisation_pct", billable_percent: "billable_pct", win_rate_count: "win_rate_count", win_rate_value: "win_rate_value", recognised_revenue: "revenue_aed" };

export function formatDubai(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dubai", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(date);
}

function num(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}
function shown(status, value) {
  return status === "not_started" ? "—" : value;
}
function stub(raw) {
  const source = raw && typeof raw === "object" ? raw : {};
  return {
    status: STATUSES.has(source.status) ? source.status : "not_started",
    rolesMapped: num(source.rolesMapped),
    sourcesRestricted: num(source.sourcesRestricted),
    filesScanned: num(source.filesScanned),
    fieldsMasked: num(source.fieldsMasked),
    signoffs: num(source.signoffs),
    openComments: num(source.openComments),
    rolesLive: num(source.rolesLive),
    version: String(source.version || ""),
    sourcesDue: num(source.sourcesDue),
    feedback: num(source.feedback),
    updatedAt: typeof source.updatedAt === "string" ? source.updatedAt : "",
    owner: typeof source.owner === "string" ? source.owner.trim() : ""
  };
}
function duplicateCount(checks) {
  return (checks || []).reduce((total, check) => {
    if (check.name !== "duplicate_keys") return total;
    const match = /(\d+) duplicate/.exec(check.detail || "");
    return total + (match ? Number(match[1]) : 0);
  }, 0);
}

export function qualityGate(brain) {
  const current = brain || {};
  const datasets = current.datasets || {};
  const files = [];
  for (const [id, path] of TABLES) {
    const table = datasets[id];
    if (!table?.rows) continue;
    const result = validateTable(path, table);
    const failed = result.checks.filter((check) => !check.pass);
    files.push({ path, pass: result.pass, reason: failed.map((check) => check.detail).join("; "), checks: result.checks });
  }
  for (const file of Object.values(current.quality?.files || {})) {
    if (!file || file.status === "skipped" || files.some((item) => item.path === file.path)) continue;
    if (file.pass === false || file.status === "failed") files.push({ path: file.path, pass: false, reason: file.reason || "Failed a quality check.", checks: file.checks || [] });
  }
  const cross = datasets.consistency?.rows?.length ? crossCheck(datasets) : null;
  const failed = files.filter((file) => !file.pass);
  const crossFailed = failed.length === 0 && cross && cross.pass === false;
  const crossReason = crossFailed ? cross.checks.filter((check) => !check.pass).map((check) => check.detail).join("; ") : "";
  const missingTable = TABLES.some(([id]) => !datasets[id]?.rows?.length);
  let status = "not_started";
  if (!files.length && !cross) status = "not_started";
  else if (failed.length || crossFailed) status = "blocked";
  else if (missingTable || !cross) status = "in_progress";
  else status = "done";
  const reason = (failed[0] ? `${failed[0].path} is ${failed[0].reason}` : crossReason).replace(/\s+/g, " ").trim();
  return { status, passed: files.filter((file) => file.pass).length, failed: failed.length, total: files.length, reason: reason.slice(0, 280), at: current.quality?.fetchedAt || "", duplicates: files.reduce((total, file) => total + duplicateCount(file.checks), 0) };
}

function step(partial) {
  return { ...partial, owner: partial.owner || "Owner not assigned", ranAt: partial.ranAt || "", reason: partial.reason || "", dependsOn: partial.dependsOn ?? null };
}

export function customerRequests(brain) {
  return (Array.isArray(brain?.requests) ? brain.requests : []).filter((item) => item && Number(item.phase) >= 2 && Number(item.phase) <= 4 && item.title).map((item) => ({
    id: String(item.id || item.step),
    phase: Number(item.phase),
    step: Number(item.step),
    title: String(item.title),
    detail: String(item.detail || ""),
    requestedAt: typeof item.requestedAt === "string" ? item.requestedAt : ""
  }));
}

function rollup(items) {
  if (items.some((item) => item.status === "blocked")) return "blocked";
  if (items.length && items.every((item) => item.status === "done")) return "done";
  if (items.every((item) => item.status === "not_started")) return "not_started";
  return "in_progress";
}

export function buildPmPlan(brain) {
  const current = brain || {};
  const report = stageReport(current);
  const gate = qualityGate(current);
  const access = stub(current.access);
  const pii = stub(current.pii);
  const review = stub(current.review);
  const publish = stub(current.publish);
  const monitor = stub(current.monitor);
  const documents = current.documents || [];
  const chunks = current.chunks || [];
  const rows = Array.isArray(current.ownership) ? current.ownership : [];
  const ownersNamed = rows.filter((row) => String(row.ownerName || row.owner || "").trim()).length;
  const ownershipDone = Boolean(current.ownershipReady);
  const github = Boolean(current.demo?.sha || current.quality?.sha);
  const driveStatus = current.demo?.drive?.status || "";
  const driveOk = driveStatus === "ok";
  const linked = (github ? 1 : 0) + (driveOk ? 1 : 0);
  const connectStatus = linked === 2 ? "done" : linked > 0 || current.demo?.filesTotal || driveStatus ? "in_progress" : "not_started";
  const rejected = Object.values(current.quality?.files || {}).filter((file) => file && (file.pass === false || file.status === "failed")).length;
  const intakeStatus = documents.length > 0 ? "done" : (current.demo?.filesTotal || rejected) ? "in_progress" : "not_started";
  const parseDone = report.stages.parse.status === "done" && report.stages.clean.status === "done";
  const indexed = chunks.length > 0 && report.stages.index.status === "done";
  const semantic = current.semantic?.status === "built" ? current.semantic : null;
  const synonymCount = semantic ? Object.keys(semantic.synonyms || {}).length + Object.keys(semantic.serviceLineAliases || {}).length + Object.keys(semantic.departmentAliases || {}).length : 0;
  const targetRows = current.datasets?.targets?.rows || [];
  const defined = KPI_DEFINITIONS.length;
  const withTarget = semantic ? KPI_DEFINITIONS.filter((item) => targetRows.some((row) => row.metric === TARGET_METRIC[item.id])).length : 0;
  const pairs = num(current.instruction?.pairs);
  const evalStatus = current.instruction?.validated ? "done" : pairs > 0 ? "in_progress" : "not_started";
  const at = current.quality?.fetchedAt || "";
  const roles = departments.length;
  const lastCheck = !driveStatus && !github ? "—" : driveOk ? "OK" : driveStatus === "pending" ? "Pending" : "Failed";
  const steps = [
    step({ n: 1, id: "ownership", phase: 1, title: "Source ownership & inventory", description: "Name an owner and an include or exclude decision for each of the 18 source categories.", status: ownershipDone ? "done" : "not_started", metrics: [{ label: "Categories", value: ownershipDone ? `${rows.length || SOURCES.length} / ${SOURCES.length}` : `0 / ${SOURCES.length}` }, { label: "Owners named", value: ownershipDone ? String(ownersNamed || rows.length || SOURCES.length) : "0" }], action: "import", label: ownershipDone ? "View workbook" : "Import ownership" }),
    step({ n: 2, id: "access", phase: 1, title: "Access & permissions", description: "Map which roles may query which sources before indexing, so access labels travel with each passage.", status: access.status, owner: access.owner, ranAt: access.status === "not_started" ? "" : access.updatedAt, metrics: [{ label: "Roles mapped", value: shown(access.status, `${access.rolesMapped} / ${roles}`) }, { label: "Sources restricted", value: shown(access.status, String(access.sourcesRestricted)) }], action: "unavailable", label: "Not available in this prototype" }),
    step({ n: 3, id: "connect", phase: 1, title: "Connect sources", description: "Link the approved sources. A read-only connection check runs before every ingest.", status: connectStatus, ranAt: connectStatus === "not_started" ? "" : at, metrics: [{ label: "Connected", value: `${linked} / 2` }, { label: "Last check", value: lastCheck }], action: "connections", label: "Test connections" }),
    step({ n: 4, id: "intake", phase: 2, title: "Ingest & upload", description: "Bring files in from the connected sources and upload approved text, Markdown, and tables.", status: intakeStatus, ranAt: intakeStatus === "not_started" ? "" : at, metrics: [{ label: "Documents", value: String(documents.length) }, { label: "Rejected", value: String(rejected) }], dependsOn: 3, action: "upload", label: intakeStatus === "done" ? "Ingest again" : "Upload files" }),
    step({ n: 5, id: "parse", phase: 2, title: "Parse & clean", description: "Extract text and tables, normalise encoding, and remove duplicate rows.", status: parseDone ? "done" : "not_started", ranAt: parseDone ? at : "", metrics: [{ label: "Parsed", value: parseDone ? `${documents.length} / ${documents.length}` : "—" }, { label: "Duplicates removed", value: parseDone ? String(gate.duplicates) : "—" }], dependsOn: 4, action: "log", label: "View log" }),
    step({ n: 6, id: "pii", phase: 2, title: "PII & sensitivity redaction", description: "Detect and mask personal and confidential fields before chunking and embedding.", status: pii.status, owner: pii.owner, ranAt: pii.status === "not_started" ? "" : pii.updatedAt, metrics: [{ label: "Files scanned", value: shown(pii.status, String(pii.filesScanned)) }, { label: "Fields masked", value: shown(pii.status, String(pii.fieldsMasked)) }], action: "unavailable", label: "Not available in this prototype" }),
    step({ n: 7, id: "quality", phase: 2, title: "Data quality gate", description: "Schema, completeness, and freshness checks. Failing files stay out of the index.", status: gate.status, reason: gate.status === "blocked" ? gate.reason : "", ranAt: gate.status === "not_started" ? "" : gate.at, metrics: [{ label: "Passed", value: gate.status === "not_started" ? "—" : `${gate.passed} / ${gate.total}` }, { label: "Failed", value: gate.status === "not_started" ? "—" : String(gate.failed) }], dependsOn: 5, action: "quality", label: gate.status === "blocked" ? (gate.failed ? `Fix ${gate.failed} ${gate.failed === 1 ? "file" : "files"}` : "Review checks") : "View checks" }),
    step({ n: 8, id: "index", phase: 3, title: "Chunk, embed & index", description: "Split approved text into passages, embed them, and build the retrieval index.", status: indexed ? "done" : "not_started", ranAt: indexed ? at : "", metrics: [{ label: "Passages", value: String(chunks.length) }, { label: "Index", value: indexed ? "Built" : "Not built" }], dependsOn: 7, action: "index", label: indexed ? "View index" : "Build index" }),
    step({ n: 9, id: "semantic", phase: 3, title: "Semantic layer", description: "Synonyms, service-line aliases, KPI definitions, and numeric targets.", status: semantic ? "done" : "not_started", ranAt: semantic ? at : "", metrics: [{ label: "Synonyms", value: semantic ? String(synonymCount) : "0" }, { label: "KPI definitions", value: semantic ? `${withTarget} / ${defined}` : `0 / ${defined}` }], dependsOn: 8, action: "definitions", label: "View definitions" }),
    step({ n: 10, id: "evals", phase: 3, title: "Instruction pairs & evals", description: "Instruction pairs from the indexed tables, plus the citation check before anyone signs off.", status: evalStatus, ranAt: evalStatus === "not_started" ? "" : at, metrics: [{ label: "Pairs", value: String(pairs) }, { label: "Eval pass rate", value: "—" }], dependsOn: 9, action: "evals", label: "View evals" }),
    step({ n: 11, id: "review", phase: 4, title: "Review & approve", description: "Source owners and the CEO sign off on sources, access, and sample answers. A checklist tick is not an approval.", status: review.status, owner: review.owner, ranAt: review.status === "not_started" ? "" : review.updatedAt, metrics: [{ label: "Sign-offs", value: shown(review.status, String(review.signoffs)) }, { label: "Open comments", value: shown(review.status, String(review.openComments)) }], action: "unavailable", label: "Not available in this prototype" }),
    step({ n: 12, id: "publish", phase: 4, title: "Publish & go live", description: "Unlock BusinessBrain and Businessbots for approved roles, with a version recorded.", status: publish.status, owner: publish.owner, ranAt: publish.status === "not_started" ? "" : publish.updatedAt, metrics: [{ label: "Roles live", value: shown(publish.status, `${publish.rolesLive} / ${roles}`) }, { label: "Version", value: shown(publish.status, publish.version || "—") }], action: "unavailable", label: "Not available in this prototype" }),
    step({ n: 13, id: "monitor", phase: 4, title: "Monitor & refresh", description: "Set a refresh cadence per source, alert on stale sources, and collect answer feedback.", status: monitor.status, owner: monitor.owner, ranAt: monitor.status === "not_started" ? "" : monitor.updatedAt, metrics: [{ label: "Sources due", value: shown(monitor.status, String(monitor.sourcesDue)) }, { label: "Feedback items", value: shown(monitor.status, String(monitor.feedback)) }], action: "unavailable", label: "Not available in this prototype" })
  ].map((item) => ({ ...item, ranLabel: item.ranAt ? formatDubai(item.ranAt) : "" }));
  const requests = customerRequests(current);
  const done = steps.filter((item) => item.status === "done").length;
  const phases = PHASES.map((phase) => {
    const items = steps.filter((item) => item.phase === phase.n);
    const hazards = requests.filter((item) => item.phase === phase.n);
    return { ...phase, done: items.filter((item) => item.status === "done").length, total: items.length, status: rollup(items), hazards: hazards.length, steps: items.map((item) => item.n) };
  });
  return {
    steps, phases, done, total: PM_TOTAL, percent: Math.round((done / PM_TOTAL) * 100),
    counts: { not_started: steps.filter((item) => item.status === "not_started").length, in_progress: steps.filter((item) => item.status === "in_progress").length, done, blocked: steps.filter((item) => item.status === "blocked").length },
    blocked: steps.find((item) => item.status === "blocked") || null,
    requests, hazardCount: requests.length,
    documents: documents.length, passages: chunks.length, connected: linked,
    sample: Boolean(current.demoReady || documents.some((document) => document.sourceId === "sample" || String(document.name || "").startsWith("sample-data/")))
  };
}
