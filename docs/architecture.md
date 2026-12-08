# Architecture

## Product decisions (confirmed)

- Web application, premium minimalist design, optional accounts, balanced MVP scope.
- Hybrid processing: local in the browser when practical, cloud workers when necessary.
- Audience: content creators and small creative teams.
- Flagship workflow: Creator Media Pipeline (compress video, extract audio, transcribe, generate subtitles). Build it end to end before expanding utilities.

## Provider and infrastructure decisions

- **Transcription:** hosted API at first, behind a replaceable provider interface.
- **Workflow planning:** Claude API, with a provider-independent planner interface.
- **Hosting:** Vercel for the web app; separate cloud workers only when needed. Local development first, minimal infrastructure cost.
- **Licensing:** avoid GPL components initially; verify every dependency's license (see `dependencies.md`).
- **Name:** Veyra (provisional).

## Core principle

The AI only writes a *plan*. A separate validator checks it against a registry of known operations, and a separate engine runs it. The AI never executes code or commands.

```
UI -> AI planner -> workflow plan (JSON) -> validator (schema + allowlist)
   -> user approves -> workflow engine -> local executor | cloud executor
   -> operation registry (compress, extract audio, transcribe, ...)
```

- **Operation registry:** each operation declares its ID, input/output file types, a parameter schema, and which runtimes it supports (local, cloud, or both). Adding a tool means adding an entry; the planner and engine do not change.
- **One interface, two executors:** the engine treats a local step and a cloud step the same way.
- **Cloud steps are always labeled** in the UI, with a stated deletion window for uploaded files.

## Structure

Exists now:

```
apps/web/    Next.js app: pages, components, design tokens
```

Planned, created only when the stage that needs it begins:

```
apps/worker/            containerized cloud processing worker
packages/workflow-core/ plan schema, validator, engine, job state
packages/operations/    operation registry and implementations
packages/ai-planner/    planner prompts, structured output, clarifications
packages/storage/       upload/download abstraction, signed URLs, expiry
packages/usage/         usage events
```

## Staged roadmap

1 Foundation (done) | 2 File system | 3 Processing | 4 AI assistant | 5 Workflow engine | 6 Utilities | 7 Accounts | 8 Testing and private beta prep

## Known risks (carried from Stage 0)

Hybrid local/cloud parity, cloud worker cost and isolation, browser FFmpeg memory limits, transcription cost and privacy messaging, FFmpeg and PDF-tool licensing, and guest-access cost abuse.
