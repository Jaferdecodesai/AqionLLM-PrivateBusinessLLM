# Contributing to AqionLLM

Thanks for helping improve the Superbrain portal, the department workspaces, and the Sim and Lobu starter files. This repository is maintained by Mohammed Jafer at AqionLabs.

## Report a bug

Open a [bug report](https://github.com/Jaferdecodesai/AqionLLM-PrivateBusinessLLM/issues/new?template=bug_report.md). Include:

- What you expected and what happened
- The command you ran and the Node.js version (`node -v`)
- The view you used (`#pm` or a `#departments/...` route)
- Whether Sim, Lobu, or GitHub was configured

Leave tokens, client documents, and workspace dumps out of the issue. If the report describes a security vulnerability, use [SECURITY.md](SECURITY.md) instead of a public issue.

## Suggest a feature

Open a [feature request](https://github.com/Jaferdecodesai/AqionLLM-PrivateBusinessLLM/issues/new?template=feature_request.md). Describe the department or PM stage it serves, and how a reviewer would know it works. The product does not invent baseline business measures; proposals should keep unknown client numbers unknown.

## Development setup

Requirements: Node.js 22 and npm. Python 3 is only needed for the document builders below.

```bash
git clone https://github.com/Jaferdecodesai/AqionLLM-PrivateBusinessLLM.git
cd AqionLLM-PrivateBusinessLLM/web
npm ci
cp .env.example .env.local
npm run dev
```

The app listens on `http://127.0.0.1:5052`. Copy `integrations/lobu/.env.example` to `integrations/lobu/.env` only when you are configuring a model. Do not commit either local env file.

### Project map

| Path | Responsibility |
| --- | --- |
| `web/src/main.tsx` and `web/src/data.ts` | PM stages, source inventory, GitHub collection, browser plan state |
| `web/src/DepartmentsApp.tsx` and `web/shared/departments.json` | Department UI, mandates, workflows, starter tasks |
| `web/server/index.mjs`, `github.mjs`, `departments.mjs` | Loopback HTTP host, private-repo intake, file persistence |
| `web/server/department-core.mjs` | Tasks, messages, runs, reviews, notes, and handoffs shared by Node and the Worker |
| `web/server/runtimes.mjs` | Sim v2 execution and Lobu session handling |
| `web/cloudflare/` and `web/wrangler.toml` | Synthetic preview and its browser-scoped Durable Object |
| `integrations/sim/` and `integrations/lobu/` | Workflow JSON, briefs, specialist instructions, evaluation notes |
| `tools/` and `web/public/` | Rebuild helpers and static downloads |

### Tests and checks

There is no separate lint script. `npm run build` runs `tsc --noEmit` before the Vite build.

In `web/`:

```bash
npm run build
npm test
npm run build:cloudflare
```

`npm run build` typechecks with `tsc --noEmit` and writes `web/dist`. `npm test` runs `node --test tests/*.test.mjs`. One HTTP test starts the server with `NODE_ENV=production` and requests the starter ZIP from `dist/`, so run the build first. The suite covers the portal and mocked runtime protocols. A passing run does not prove a live Sim or Lobu deployment.

In `integrations/lobu/`:

```bash
npm ci --ignore-scripts
npm run validate
```

That validates the nine role definitions against `@lobu/cli` 22.0.0.

`node web/cloudflare/smoke.mjs` is for an authorised synthetic preview. It writes synthetic tasks, conversations, and drafts in an isolated session.

### Regenerating supporting files

- `node tools/build_runtime_starter.mjs` regenerates starter definitions from the shared catalogue. Review the diff before replacing edited role or workflow files.
- `python3 tools/package_runtime_starter.py` rebuilds the downloadable starter ZIP and copies the two runtime notes into `web/public/integrations/`.
- `python3 tools/build_pdfs.py` rebuilds the guide PDFs with ReportLab. On non-macOS systems set `SUPERBRAIN_PDF_FONT_DIR` to a folder containing `Arial Unicode.ttf` and `Arial Bold.ttf`. `python3 tools/pdf_qa.py` uses Pillow, pypdf, and Poppler for QA contact sheets.
- `node tools/build_discovery_template.cjs` rebuilds the discovery DOCX. It needs TypeScript installed under `web/` and `docx` installed at the repo root.

## Branch and pull request flow

1. Branch from `main`.
2. Keep the change focused. Do not mix an unrelated docs rewrite with a runtime change.
3. Run the tests and build in `web/` when you touch the portal, server, or Worker. Run `npm run validate` in `integrations/lobu/` when you touch role files.
4. Open a pull request using the repository template. Describe the behaviour change and the commands you ran.
5. A maintainer reviews the pull request. Do not force-push over review unless a maintainer asks you to.

## Commit style

Write the subject as one imperative sentence, in the style already used in this repository:

```text
Add the Sales proposal receipt check to the review queue.

Signed-off-by: Your Name <you@example.com>
```

Use the body when the reason is not obvious from the subject. Keep secrets, client records, and local workspace paths out of commits. `git commit -s` adds the `Signed-off-by` line.

## Contributor license

By submitting a contribution, you license it to AqionLabs under AGPL-3.0, and you also grant AqionLabs a perpetual, worldwide, non-exclusive, royalty-free right to relicense it under other terms, including commercial licenses.

Each commit must include a `Signed-off-by` line. That line is your [Developer Certificate of Origin](https://developercertificate.org/) (DCO) sign-off: you certify that you can submit the change under the license in [LICENSE](LICENSE).

## Working boundaries

Start integration work with one Sales proposal in a private Sim deployment and one Sales lead in a private Lobu deployment. Use synthetic inputs, keep run receipts, and confirm approval, source access, and model behaviour before expanding.

Keep `RUNTIME_EGRESS_APPROVED=false` unless the operator has approved the destination and the data that may leave the machine. Keep draft review bound to the saved output hash. Do not retry an uncertain Sim start before reconciling its run id. Do not commit company content, runtime tokens, or session stores.

The Cloudflare configuration names the existing preview Worker. Use a separate Worker and account configuration for a new environment. This repository has no automatic deploy workflow on `main`. Obtain the preview owner's approval before publishing to the existing Worker.

## Code of conduct

This project follows the [Contributor Covenant](CODE_OF_CONDUCT.md). Report conduct issues to jaferm@aqionlabs.com.
