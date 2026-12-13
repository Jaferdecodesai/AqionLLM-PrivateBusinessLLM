# Security policy

## Reporting a vulnerability

Report security vulnerabilities privately to **jaferm@aqionlabs.com**.

Please include:

- A description of the issue and the impact you believe it has
- The file, route, or deployment involved
- Steps to reproduce, using synthetic data
- Your name and how you prefer to be contacted, if you want a reply

Do not open a public GitHub issue for a vulnerability, and do not include live tokens, session cookies, or client records in the report.

We will acknowledge reports sent to that address and follow up with what we are able to share about the fix. This project does not run a paid bug-bounty program.

## Scope

The local portal (`web/`), the Cloudflare Worker preview, and the Sim and Lobu adapters are in scope when they are running from this repository.

Out of scope:

- A third-party Sim, Lobu, GitHub, or model deployment you operate yourself, except where this repository's adapter mishandles it
- Social-engineering of AqionLabs or Ethikcorp staff
- Reports that require access to company records that are not in this repository

## Supported versions

Security fixes land on the default branch. There are no versioned releases yet.

## Secrets and client data

Keep credentials in the environment, not in git. The tracked templates are `web/.env.example` and `integrations/lobu/.env.example`. The local server reads `web/.env.local`.

Do not commit `.env` files, workspace stores under `web/.data/`, client source files, or lead lists. The Cloudflare `SESSION_SECRET` belongs in the Wrangler secret store.
