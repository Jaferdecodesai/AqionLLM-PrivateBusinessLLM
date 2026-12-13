# AqionLLM

[![License: AGPL-3.0-only](https://img.shields.io/badge/license-AGPL--3.0--only-blue.svg)](LICENSE)
[![Node.js 22](https://img.shields.io/badge/node-22-339933)](https://nodejs.org/)

A local portal for building a private company brain: Superbrain PM, nine department workspaces, Sim workflow starters, and Lobu role packs. Ethikcorp is the first pilot.

## Overview

Company knowledge is scattered across files, systems, and people. Putting a model in front of that material without an owner, a source list, or a review step produces answers nobody can stand behind.

AqionLLM is the operating shell for that work. Superbrain PM walks a client through nine creation stages, from source inventory to a read-only pilot gate. Department workspaces give Sales, Marketing, Consulting Delivery, Technology & AI, Finance, HR & Talent, Operations, Client Success, and Legal & Compliance a workboard, a lead conversation, workflow drafts, and a human review queue. Sim is the workflow execution candidate. Lobu is the persistent department-lead candidate. GBrain is the separately evaluated candidate for curated-document retrieval.

The loopback preview runs without a model key. Local lead replies and workflow drafts are produced from rules and templates. Live Sim and Lobu calls stay off until `RUNTIME_EGRESS_APPROVED=true` and the server has the matching URL and credential.

## Features

- Nine-stage creation PM with checklists, evidence gates, and an 18-category source inventory.
- Plan export, and save/load of plan metadata to a private GitHub repository when `GITHUB_TOKEN` is set on the server.
- Approved small-file upload (Markdown, text, PDF, DOCX, up to 5 MB) for Public/Internal source categories, after the server confirms the repository is private.
- Nine department workspaces, each with Dashboard, Workboard, Lead workspace, Workflows, Review queue, Knowledge, and Activity & handoffs.
- Local draft generation for the nineteen department workflows, with review bound to the saved output hash.
- Server adapters for Sim v2 execution and Lobu sessions. Both refuse to call out unless egress is approved.
- A Cloudflare Worker preview that stores department records in a browser-scoped Durable Object. The public preview has no GitHub token and no live Sim or Lobu connector.
- Blank client intake CSV, discovery templates, and a downloadable runtime starter ZIP.

## Tech stack

- React 18, TypeScript, and Vite 5 for the portal UI
- Node.js HTTP server in `web/server/` for the loopback API
- Cloudflare Workers, Wrangler, and a SQLite Durable Object for the hosted preview
- Sim workflow JSON and Lobu role files under `integrations/`
- Python helpers in `tools/` for PDFs, the discovery DOCX, and the starter ZIP

## Architecture

```mermaid
flowchart LR
  browser[Browser]
  pm[Superbrain PM]
  dept[Department workspaces]
  api[Loopback API]
  store[web/.data/departments.json]
  gh[Private GitHub]
  sim[Sim adapter]
  lobu[Lobu adapter]
  worker[Cloudflare Worker]
  do[Durable Object]

  browser --> pm
  browser --> dept
  pm --> browser
  dept --> api
  api --> store
  api --> gh
  api --> sim
  api --> lobu
  worker --> do
```

PM checklist state stays in browser `localStorage` on the local server. Department records persist in `web/.data/departments.json`. On Cloudflare, department records live in a signed browser session, and PM progress stays in that browser.

## Prerequisites

- Node.js 22 and npm
- A private GitHub fine-grained token only if you want the repository connector
- Separate Sim and Lobu deployments only if you enable live runtimes
- Python 3, with the font and library notes in [CONTRIBUTING.md](CONTRIBUTING.md), only if you regenerate PDFs or the discovery DOCX

Docker is not required for the local preview.

## Local install and setup

```bash
git clone https://github.com/Jaferdecodesai/AqionLLM-PrivateBusinessLLM.git
cd AqionLLM-PrivateBusinessLLM/web
npm ci
cp .env.example .env.local
npm run build
npm test
npm run dev
```

Open [Superbrain PM](http://127.0.0.1:5052/#pm), [department workspaces](http://127.0.0.1:5052/#departments), or [runtime setup](http://127.0.0.1:5052/#departments/runtime).

The server reads `web/.env.local` and binds to `127.0.0.1`. Leave secrets out of the browser. `.env.local` is gitignored. `.env.example` is the tracked template.

### `web/.env.example`

| Variable | Purpose |
| --- | --- |
| `GITHUB_TOKEN` | Server-side token for a private repository. Empty disables GitHub calls. |
| `PORT` | Loopback port. Default `5052`. |
| `RUNTIME_EGRESS_APPROVED` | `false` keeps Sim and Lobu calls disabled. |
| `SIM_BASE_URL` | Base URL of a private Sim deployment. |
| `SIM_API_KEY` | Server-side Sim API key. |
| `SIM_WORKFLOW_MAP` | JSON map from portal workflow id to deployed Sim workflow id. |
| `LOBU_BASE_URL` | Base URL of a private Lobu deployment. |
| `LOBU_API_TOKEN` | Server-side Lobu token. |
| `LOBU_ORG` | Lobu organization slug. |
| `LOBU_AGENT_MAP` | Optional JSON overrides for department agent ids. |

### `integrations/lobu/.env.example`

| Variable | Purpose |
| --- | --- |
| `LOBU_MODEL_BASE_URL` | Approved inference endpoint. |
| `LOBU_MODEL_ID` | Concrete model id. |
| `UAE_MODEL_API_KEY` | Key read by the Lobu config through `secret()`. |

Copy that file to `integrations/lobu/.env` when you configure a model. `npm run validate` checks the nine role definitions and does not need those values filled in.

## Usage

From `web/`:

```bash
npm run dev                 # loopback preview on port 5052
npm run build               # tsc --noEmit and Vite production build
npm test                    # node:test suite; run after build so dist/ exists
npm run build:cloudflare    # production build with VITE_HOSTING=cloudflare
npm run cloudflare:dev      # local Worker on port 8787
```

`npm run cloudflare:deploy` publishes the Worker named in `web/wrangler.toml`. Put `SESSION_SECRET` in the Wrangler secret store before a real deployment. The hosted synthetic preview is [ethikcorp-superbrain.aqionlabs.workers.dev/pm](https://ethikcorp-superbrain.aqionlabs.workers.dev/pm). It is a global preview with browser-scoped workspaces. Use an approved private environment for company records.

Validate the Lobu role pack:

```bash
cd integrations/lobu
npm ci --ignore-scripts
npm run validate
```

Regenerate the starter ZIP and the guide PDFs with the commands in [CONTRIBUTING.md](CONTRIBUTING.md).

A local lead reply and a workflow draft can be exercised in the Sales workspace with synthetic text. Approving a draft records an approved local draft. It does not send email or write to a business system.

## Project structure

```text
web/                     React portal, loopback server, tests, Cloudflare Worker
web/src/                 PM UI, department UI, source catalogue
web/server/              HTTP API, GitHub connector, department store, Sim/Lobu adapters
web/cloudflare/          Worker, session cookies, synthetic smoke script
web/shared/              Department catalogue shared by UI and server
integrations/sim/        Nineteen workflow JSON files and matching briefs
integrations/lobu/       Nine Lobu role packs and pinned CLI config
templates/               Blank Ethikcorp discovery inventory DOCX and PDF
tools/                   PDF, DOCX, and runtime-starter builders
output/pdf/              Generated guide PDFs
verification/            Deployment notes from the restored release
```

Longer guides:

| Guide | Contents |
| --- | --- |
| [SUPERBRAIN_REBUILD_GUIDE.md](SUPERBRAIN_REBUILD_GUIDE.md) | Architecture, build order, deployment boundaries |
| [BUSINESS_SUPERBRAIN_SPEC.md](BUSINESS_SUPERBRAIN_SPEC.md) | Creation stages, evidence, source categories |
| [SUPERBRAIN_PM_GUIDE.md](SUPERBRAIN_PM_GUIDE.md) | PM screens and GitHub intake |
| [DEPARTMENT_WORKSPACES_GUIDE.md](DEPARTMENT_WORKSPACES_GUIDE.md) | Workboards, leads, review, handoffs |
| [SIM_LOBU_RESEARCH_AND_SETUP.md](SIM_LOBU_RESEARCH_AND_SETUP.md) | Sim and Lobu findings and setup sequence |
| [ETHIKCORP_TEST_PLAN.md](ETHIKCORP_TEST_PLAN.md) | Pilot access and answer-quality checks |
| [TECHNICAL_COMPARISON_APPENDIX.md](TECHNICAL_COMPARISON_APPENDIX.md) | Brain-platform research notes |
| [SUPERBRAIN_DESIGN_PHILOSOPHY.md](SUPERBRAIN_DESIGN_PHILOSOPHY.md) | UX decisions |
| [web/cloudflare/README.md](web/cloudflare/README.md) | Worker deployment runbook |

## Roadmap

The current handoff, recorded in the rebuild guide and the previous developer notes, is:

1. Import the Sales proposal starter into a pinned private Sim deployment. Run synthetic input and reconcile the receipt before review.
2. Run the Sales Lobu specialist against an approved model. Confirm one correlated reply and that restricted tools stay unavailable.
3. Add verified identity, tenant permissions, scoped session keys, and durable team storage before employee access.
4. Add source retrieval after the corpus and the storage, embedding, inference, and logging route are approved.
5. Expand the remaining department leads and workflows after that first path is accepted.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Report vulnerabilities privately using [SECURITY.md](SECURITY.md).

## License

This project is AGPL-3.0, licensed under the GNU Affero General Public License v3.0 only. The full text is in [LICENSE](LICENSE).

Commercial licenses without AGPL obligations (for example closed-source or hosted use without releasing source) are available from AqionLabs at jaferm@aqionlabs.com, https://aqionlabs.ai.

SPDX-License-Identifier: AGPL-3.0-only

## Credits

Built by Mohammed Jafer at AqionLabs (https://aqionlabs.ai).

This repository does not vendor the Sim, Lobu, or GBrain source trees. It ships original portal code, Sim workflow documents shaped for Sim's import format, and Lobu role files validated with the pinned CLI.

| Project | Role in this repo | License |
| --- | --- | --- |
| [Sim](https://github.com/simstudioai/sim) (Sim Studio, Inc.) | External workflow runtime. Nineteen starter JSON files target its documented import shape. | Apache License 2.0 |
| [Lobu](https://github.com/lobu-ai/lobu) | External specialist runtime. `@lobu/cli` 22.0.0 is a devDependency used to validate `integrations/lobu`. | Apache License 2.0 (`license` field in the Lobu repository) |
| [GBrain](https://github.com/garrytan/gbrain) (Garry Tan) | Referenced retrieval candidate. Not an npm dependency and not included as source. | MIT License |

Portal dependencies include React (MIT), Vite (MIT), TypeScript (Apache-2.0), and Wrangler (MIT OR Apache-2.0). `@lobu/cli` 22.0.0, the pinned validator, is Apache-2.0. Their license texts ship with the installed packages.
