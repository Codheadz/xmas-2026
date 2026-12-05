# Sandbox POC Starter

A generic, reusable starting point for building a Proof of Concept on the
Sandbox platform. This exact ZIP is unbound and safe to reuse — unzipping
it never creates a project.

## Getting started

```bash
npm install
npm run dev
```

Open a terminal in this folder with Claude Code and just describe what
you want to build — see `CLAUDE.md` and `.claude/skills/sandbox-poc/` for
the platform rules Claude follows automatically.

## What's here

- `src/` — the frontend (plain JS + Vite; edit freely).
- `index.html` — loads the Sandbox SDK at runtime from
  `/_sandbox/v1/sdk.js` (never bundled).
- `dev/mock-sdk.js` — a local-only stand-in for the SDK so `npm run dev`
  works before this POC is ever deployed.
- `dev/upload.mjs` — a tiny, zero-dependency helper that zips the built
  `outputDirectory` and uploads it to the short-lived URL a deployment
  returns. Not a general-purpose CLI: no AWS credentials, no
  authorization logic.
- `sandbox.json` — non-secret deployment configuration. Contains no
  `projectId` until this folder has been successfully deployed once.
- `.mcp.json` — points Claude Code at the Sandbox MCP server.
- `CLAUDE.md`, `.claude/skills/sandbox-poc/` — the Sandbox authoring
  contract Claude Code reads automatically.

## Deploying

Just ask Claude Code to "deploy this to Sandbox". The first successful
deployment creates the POC and writes its `projectId`/`url` into
`sandbox.json` — see `CLAUDE.md` for the exact flow. Updating an
already-deployed POC from this Starter is a later milestone's feature.
