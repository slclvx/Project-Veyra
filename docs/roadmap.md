# Roadmap

How Veyra gets built: small stages, each validated before the next begins, with expensive
services introduced only when a stage genuinely needs them. For the reasoning behind the
design, see [`architecture.md`](architecture.md) and [`workflow-model.md`](workflow-model.md).

## Status

| Step | Status |
|---|---|
| Stage 0: Planning and architecture | Done |
| Stage 1: Foundation (app shell, landing, workspace layout, file picker) | Done, on `main` |
| Architecture update (documentation only) | Done (PR #2) |
| Stage 2: File system | Next. Requirements in [`stage-2-requirements.md`](stage-2-requirements.md) |
| Stages 3 to 8 | Planned below |
| After private beta | Phases A to D below |

## Sequencing rules

1. The flagship Creator Media Pipeline works end to end before the utility collection grows.
2. Build the engine and operations before polishing interfaces for them.
3. Collaboration, public templates and community features wait until there is a working
   product with real users.
4. No stage introduces a paid service before the stage that needs it.
5. Every stage ends with: type check, lint and tests passing, documented limitations, an
   updated README and CHANGELOG, and a pull request for review.

## Stages

### Stage 2: File system

Validation by file contents, size and count limits, metadata inspection, temporary file
management, download utilities, and the artifact type. First automated tests. Browser-only:
no server, accounts or database. Full requirements in
[`stage-2-requirements.md`](stage-2-requirements.md).

### Stage 3: Media operations

- Create `packages/operations` with the registry and **full descriptors** (ports,
  parameters, runtimes, determinism, version) from the first operation.
- Implement and test independently, before connecting any of them: video compression,
  audio extraction, audio transcription (hosted provider behind a replaceable interface),
  subtitle generation.
- Add transcript and subtitle formats. Whether they sit under a new `text` artifact kind or
  under an existing kind is a decision gate below.
- First cloud step: upload path, temporary storage, deletion policy, restricted
  permissions. Created here, not earlier, because this is the first thing that needs it.
- Each operation version gets fixed test cases (see versioning in the workflow model).
- **Decision gates:** temporary storage provider and guest isolation; where cloud steps run;
  whether transcripts and subtitles are a new artifact kind or formats under an existing kind;
  and which video encoders can ship without GPL components (common FFmpeg WebAssembly builds
  include a GPL H.264 encoder, so this needs research before choosing output formats).
- **Not included:** the engine, the AI planner, accounts.

### Stage 4: Workflow schema and AI planner

- Create `packages/workflow-core`: the typed definition schema, the validator, version and
  migration helpers, and the run request and run record types.
- Create `packages/ai-planner`: Claude API planning with strict structured output, behind a
  provider-independent interface. The planner sees only registry descriptors.
- Plan preview in the workspace, clarifying questions, clear errors.
- **Decision gates:** limits on definition size; run-record privacy policy.
- **Not included:** executing anything.

### Stage 5: Workflow engine

- Execute validated definitions: dependency-ordered steps, local and cloud executors behind
  one interface, file passing between steps, progress, error handling, safe cancellation,
  downloadable results (individually and as ZIP).
- Utilities run as one-step workflows through this same path.
- Run records written for every run (kept in memory or locally until Stage 7).
- Usage events defined: operations, duration, sizes, local versus cloud, AI usage, failures.
- **Decision gates:** parallel execution; operation deprecation window.
- **Milestone:** the flagship pipeline works end to end.

### Stage 6: Utility Library

- Pages generated from the registry for standalone image, audio, video and PDF utilities.
  Each is a one-step workflow. No new engine features.
- PDF merge and split with a permissively licensed library. Basic PDF compression only if a
  non-AGPL option is found. Otherwise the promise is scoped down.
- **Decision gate:** output file naming (default from the input name plus an operation
  suffix, or custom templates).
- **Not included:** anything that changes the flagship pipeline.

### Stage 7: Accounts and persistence

- Optional authentication with Supabase Auth, plus anonymous guest sessions.
- **Personal workspaces** as the ownership boundary. Every stored object has a workspace.
- Saved workflows as immutable versions, run history persisted, duplicate a workflow, the
  single `authorize` function backed by row-level security.
- **Decision gates:** guest-to-account workspace claim; retention and quotas.
- **Not included:** team workspaces, memberships, sharing, templates.

### Stage 8: Testing and private beta preparation

Guest and registered access, supported formats, invalid files, large files, processing
failures, multi-step workflows, cloud behavior, privacy and access controls, responsive
layouts. A published list of known limitations. A repository license decision, the license terms for
user-published workflows, the final product name and trademark check, and the LGPL
compliance review (see [`dependencies.md`](dependencies.md)).

## After the private beta

These start only when beta feedback shows they are needed, and each is its own approved
plan. They are listed so that earlier stages leave room for them, not to commit dates.

| Phase | Scope |
|---|---|
| A. Creator Studio expansion | AI operations (highlights, show notes), lists of results and per-item steps, audiograms, repurposing workflows such as the podcast example. |
| B. Workflow Studio | Templates, import/export, manual and visual editing of workflows, version history interface. |
| C. Sharing and teams | Share links, team workspaces, invites, roles and permissions, shared libraries. |
| D. Collaboration and community | Comments and tasks, evaluation of live co-editing, publishing and discovery of community workflows with moderation. |

## When paid services appear

| Stage | New service or cost | Notes |
|---|---|---|
| 1 to 2 | None | Local development only |
| 3 | Hosted transcription API usage. Temporary cloud storage. | Small test usage. Provider chosen at the decision gate. |
| 4 | LLM API usage for planning | Server-side key only |
| 5 | Possibly container hosting for workers | Only if Stage 3 shows server routes are not enough |
| 7 | Supabase (free tier to start) | Auth and Postgres |
| 8 | Vercel deployment, basic monitoring | Private beta |

Cost estimates will be added when providers are chosen. Until then no numbers are promised.
