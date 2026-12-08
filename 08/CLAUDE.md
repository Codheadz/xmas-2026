# Sandbox POC — Claude Code Instructions

This folder is a **Sandbox POC** built on the shared Sandbox platform. It
is not a general-purpose web project — the platform contract below is
what lets it deploy and run without the business user ever touching AWS.

## What this folder is, right now

This is a **generic, unbound Starter**. Downloading/unzipping it created
no project on Sandbox — `sandbox.json` has no `projectId`, and none
exists until this folder is deployed for the first time.

```json
{
  "buildCommand": "npm run build",
  "outputDirectory": "dist"
}
```

Once `sandbox.json` also contains `projectId` and `url`, this folder is
**bound** to that project and every future "deploy this" updates the same
project at the same URL.

## Architecture you must respect

- The frontend is a normal static web app, built locally (`npm run
  build`) — Sandbox does not run your build in the cloud.
- Persistence goes through `sandbox.data` (`getDoc`/`saveDoc`), loaded at
  runtime from `/_sandbox/v1/sdk.js` — never bundle or vendor that file.
  Do not add a database of your own.
- Custom server-side logic, when needed, goes through `sandbox.functions`
  — a sandboxed execution environment with **no public internet access**.
  Do not stand up your own Express/FastAPI/Flask server for ordinary POC
  needs, and do not add outbound HTTP calls to third-party APIs from
  server-side POC code.
- Model calls go through `sandbox.inference`, a shared, credentialed
  platform capability — never embed a model API key yourself.
- **Never embed AWS credentials, ever.** Business users using this
  Starter have none and are not expected to get any. Do not invent AWS
  infrastructure (S3 buckets, Lambdas, DynamoDB tables, etc.) for this
  POC — everything it needs is one of the three `sandbox.*` capabilities
  above, provided by the shared platform.

## Deployment and project management

Deployment and project management happen through the **Sandbox MCP**
(configured in `.mcp.json`), not a CLI you install. If asked to deploy,
list, or manage this POC and there is no active Sandbox session yet,
guide the user through re-authenticating via the Sandbox identity flow —
this opens a normal browser login, never an AWS credential prompt.

As of this Starter version (Milestone 4.2), the MCP connection supports:

```text
list_my_projects           — the user's own owned POCs
get_project                — one POC by projectId
begin_new_deployment        — start deploying THIS folder as a brand-new POC
finalize_new_deployment      — complete a new-POC deployment after uploading
get_deployment               — check the status of one deployment
```

### Deploying this (still-unbound) folder for the first time

This folder has no `projectId` yet, so "deploy this" means **create a new
POC**. `finalize_new_deployment` does NOT wait for the deployment to
finish — it only starts it and returns `status: "publishing"` almost
immediately. The actual validation/publishing happens in the background;
you must poll `get_deployment` until it reports `succeeded` or `failed`.
The flow, exactly, is:

1. `npm run build` — locally, never in the cloud.
2. Call `begin_new_deployment` with a short `name` (and optional
   `description`) for the POC. It returns `deploymentId` and a short-lived
   `uploadUrl` — no project exists yet at this point.
3. **Immediately write `pendingDeploymentId` (the `deploymentId`) into
   `sandbox.json`** — see "Recovering an interrupted deployment" below for
   why. This is NOT a project binding: it carries no `projectId` and must
   never be treated as one.
4. `node dev/upload.mjs '<uploadUrl>'` — **always single-quote the URL
   argument.** A real presigned upload URL contains `&` characters that an
   unquoted shell command would split into separate commands. This
   packages `outputDirectory` (from `sandbox.json`) into a zip and PUTs it
   to that URL. Check its printed JSON line for `"ok": true` before
   continuing — a `"too_large"` result means the build output exceeds the
   upload size limit; report that to the user rather than retrying.
5. Call `finalize_new_deployment` with that `deploymentId`. It returns
   quickly with `status: "publishing"` — this is NOT the final outcome.
6. Poll `get_deployment` with the same `deploymentId` (e.g. every couple
   of seconds) until `status` is `"succeeded"` or `"failed"`.
7. Only once `get_deployment` reports `"succeeded"`, write `projectId` and
   `url` (its `canonicalUrl`) into `sandbox.json`, **and remove
   `pendingDeploymentId`**. This folder is now **bound**.
8. Report the `canonicalUrl` to the user plainly — they should never have
   to construct or guess it.

If any step fails, is cancelled, or `get_deployment` reports `"failed"`,
stop there: remove `pendingDeploymentId`, do not write `projectId`/`url`,
do not retry with a fabricated projectId, and tell the user plainly what
failed. A failed deployment must leave this folder exactly as unbound as
it started.

### Recovering an interrupted deployment

If this session, terminal, or Claude Code itself dies after step 3 above
but before step 7 completes, the next session must not blindly start a
new deployment — that risks two projects being created, or confusion
about which one is real. On starting a fresh "deploy this" request:

- **If `sandbox.json` already has a `pendingDeploymentId`** (and no
  `projectId` yet — this folder is still unbound), call `get_deployment`
  with that id FIRST, before calling `begin_new_deployment` again.
  - If it reports `"succeeded"`: write `projectId`/`url` from it and
    remove `pendingDeploymentId` — the earlier deployment actually
    finished, nothing new is needed.
  - If it reports `"failed"` or `"expired"`/not found: remove
    `pendingDeploymentId` and start a completely fresh deployment
    (`begin_new_deployment` again).
  - If it reports `"publishing"`: resume polling `get_deployment` rather
    than starting a new one.
- **Never** infer or guess an existing POC to attach to just because a
  `pendingDeploymentId` looks stale — the rules above are the only
  recovery path.

Updating an already-bound folder (one whose `sandbox.json` already has a
`projectId`) is a later milestone's feature — say so plainly if asked,
rather than attempting it with these tools.

## Rules that must never be broken

- **This folder is unbound.** Never write a `projectId` into
  `sandbox.json` except as the confirmed result of `get_deployment`
  reporting `"succeeded"` — never on `finalize_new_deployment`'s own
  (immediate, `"publishing"`) response.
- **`pendingDeploymentId` is not a binding.** It only exists so an
  interrupted session can resume polling instead of accidentally starting
  a second deployment — see "Recovering an interrupted deployment" above.
- **Always single-quote a presigned upload URL** when passing it to
  `dev/upload.mjs` on the command line.
- **Never guess an existing deployment target.** Even once deployment is
  available, matching this folder to an existing POC by name, package
  name, or directory similarity is not allowed — attaching to an existing
  POC must always be an explicit, confirmed user choice using
  `list_my_projects`/`get_project`.
- Destructive project operations (reset data, delete) always require the
  user's explicit, confirmed intent naming the exact project — never infer
  them from vague language.
