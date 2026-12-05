---
name: sandbox-poc
description: Use when the user asks to work with this Sandbox POC — building/running it locally, or listing/inspecting/deploying/managing it on the Sandbox platform (e.g. "show me my Sandbox POCs", "deploy this", "what's the status of this project").
---

# Sandbox POC skill

This project is a Sandbox POC. This skill is the conversational front-end
over the Sandbox MCP server (`.mcp.json`); the project-local `CLAUDE.md`
carries the architectural rules — read it too.

## Local development

```bash
npm install
npm run dev     # local dev server; sandbox.data is mocked (see dev/mock-sdk.js)
npm run build   # produces dist/, the folder that would be uploaded on deploy
```

## Checking authentication

Every Sandbox MCP tool call requires an authenticated session. If a tool
call fails because there is no valid session, guide the user through the
Sandbox identity flow (a normal browser login) — never ask for or accept
AWS credentials of any kind.

## Available today (Milestone 4.2 — create and deploy a new POC)

```text
list_my_projects            — the user's own owned Sandbox POCs
get_project                 — one POC's details by projectId
begin_new_deployment         — start deploying this folder as a new POC
finalize_new_deployment       — complete a new-POC deployment after upload
get_deployment                — check one deployment's status
```

Example prompts this skill should handle:

- "Show me my Sandbox POCs" → call `list_my_projects`, present
  name/projectId/status/canonicalUrl for each.
- "What's the URL for my Customer Feedback POC?" → find the matching
  project via `list_my_projects`/`get_project` and report its
  `canonicalUrl`.
- "Deploy this to Sandbox" → if `sandbox.json` has no `projectId`, this is
  a **new POC**. `finalize_new_deployment` only STARTS the deployment —
  it returns `status: "publishing"` right away, not the final outcome.
  Run, in order:
  1. If `sandbox.json` already has a `pendingDeploymentId` (see
     "Recovering an interrupted deployment" in CLAUDE.md), check it with
     `get_deployment` before doing anything else — don't blindly start a
     second deployment.
  2. `npm run build`.
  3. `begin_new_deployment` with a short `name` (and optional
     `description`). No project exists yet. Immediately write the
     returned `deploymentId` into `sandbox.json` as `pendingDeploymentId`
     (not a project binding — just crash recovery).
  4. `node dev/upload.mjs '<uploadUrl>'` (the URL from step 3, **always
     single-quoted** — a real presigned URL contains `&` that an
     unquoted shell argument would split into separate commands) — check
     its printed JSON for `"ok": true`.
  5. `finalize_new_deployment` with the `deploymentId`. It returns
     `status: "publishing"` quickly — this is not done yet.
  6. Poll `get_deployment` with the same `deploymentId` until `status` is
     `"succeeded"` or `"failed"`.
  7. Only once `"succeeded"`: write `projectId` and `url` (its
     `canonicalUrl`) into `sandbox.json`, and remove `pendingDeploymentId`.
  8. Tell the user the `canonicalUrl` plainly.

  If any step fails or `get_deployment` reports `"failed"`, stop, explain
  what failed, remove `pendingDeploymentId`, and leave `sandbox.json`
  otherwise untouched — never fabricate a projectId or URL, and never
  retry by guessing at an existing project.

## Not yet available

Updating an already-bound folder (deploying over an existing POC),
attaching this folder to an existing POC, resetting data, and deleting a
POC are **not implemented by this Starter version**. If asked, say so
plainly and do not simulate the behavior — do not call an MCP tool that
does not exist, and do not fabricate a result for one that does.

## Hard rules

- Never treat this folder as bound to a project unless `sandbox.json`
  already contains a `projectId` written because `get_deployment`
  reported `"succeeded"` — `finalize_new_deployment`'s own immediate
  response is never sufficient on its own.
- Never select an existing POC as this folder's target based on
  name/package/directory similarity — target selection is always an
  explicit, user-confirmed action.
- Never write a `projectId`/`url` into `sandbox.json` before polling
  confirms success, and never leave a false binding after a failure.
- `pendingDeploymentId` is a recovery aid, never a project binding — check
  it with `get_deployment` on a fresh session before starting a new
  deployment, per CLAUDE.md.
- Always single-quote a presigned upload URL passed to `dev/upload.mjs`.
- Never ask the user for AWS credentials, and never write any credential
  material into this repository.
