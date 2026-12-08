# Architecture

Status: updated for the expanded product direction (December 2026).

How to read the docs: start here for the big picture and the principles. Then read
[`workflow-model.md`](workflow-model.md) (the data contract for workflows and runs),
[`roadmap.md`](roadmap.md) (what is built when, and what is deliberately postponed), and
[`stage-2-requirements.md`](stage-2-requirements.md) (the next stage in detail).
Package licenses are tracked in [`dependencies.md`](dependencies.md).

## 1. Product direction

Veyra is an all-in-one, AI-powered utility workspace with a focused flagship niche and a
collaborative workflow ecosystem. It has four areas:

| Area | What it is | When it arrives |
|---|---|---|
| A. Creator Studio | The flagship niche: video and audio production, content repurposing, transcription, subtitles, compression and conversion, for content creators and small creative teams. | First. Stages 3 to 5. |
| B. Utility Library | A growing set of independent utilities for video, audio, images, PDFs, conversion and compression. | Stage 6. |
| C. Workflow Studio | Build workflows by connecting operations or by describing them in natural language. Save, duplicate, customize and reuse them. Later: templates, import/export, community. | Natural-language planning in Stages 4 and 5. Saving in Stage 7. The rest after the private beta. |
| D. Teams and Collaboration | Shared workspaces, invites, share links, comments, permissions, version history, team libraries. | After the private beta, in small steps. |

**Philosophy.** Veyra must not become a random collection of unrelated tools. Each utility is
useful on its own, but the real value comes from connecting utilities into intelligent,
reusable workflows that can be saved, templated and shared. Natural-language interaction
stays central: "describe the job, get the files."

Example: a creator uploads a podcast recording, and one workflow transcribes it, extracts
clips, writes show notes, makes audiograms and organizes the outputs. They save that process
as a template and share it with their team. See the worked example in
[`workflow-model.md`](workflow-model.md#13-worked-examples).

## 2. Confirmed product decisions

- Web application, premium minimalist design, optional accounts, balanced MVP scope.
- Hybrid processing: local in the browser when practical, cloud workers when necessary.
- Initial audience: content creators and small creative teams.
- Flagship workflow: the Creator Media Pipeline (compress video, extract audio, transcribe,
  generate subtitles). It must work end to end before the utility collection expands.
- Do not change these without explaining why and getting approval.

Provider and infrastructure decisions:

- **Transcription:** hosted API at first, behind a replaceable provider interface.
- **Workflow planning:** Claude API, behind a provider-independent planner interface.
- **Hosting:** Vercel for the web app. Separate cloud workers only when necessary. Local
  development first, minimal infrastructure cost.
- **Licensing:** avoid GPL components initially and verify every dependency license
  (see [`dependencies.md`](dependencies.md)).
- **Name:** Veyra (provisional).

## 3. Architectural principles

These are the rules every change is checked against. Each has a reason, so future
contributors can judge edge cases instead of guessing.

1. **AI plans. It never executes.** The AI may (a) propose workflow definitions and
   (b) produce content inside a registered operation, such as a summary or a list of
   highlights. It never writes commands or code, and it never changes a definition after the
   user approves it. *Why: this is what keeps the system safe and predictable.*
2. **Execution is deterministic and driven by validated data.** The engine runs a validated
   definition. There is no scripting and no expression language. Parameters can be
   referenced but never evaluated. *Why: anything that can be evaluated can be abused, and
   anything that cannot be predicted cannot be reproduced.*
3. **A workflow definition is not a run.** A definition is reusable and contains input
   slots, not files. A run binds real files to those slots and records what happened.
   *Why: templates, sharing and history are impossible if definitions are tied to one
   person's files.*
4. **A utility is a one-step workflow.** Utility Library tools run through the same
   engine as multi-step workflows. *Why: one execution path instead of two systems that
   drift apart.*
5. **One registry drives everything.** Operations are described once, in the operation
   registry. The same descriptors feed the workspace UI, the Utility Library, the AI
   planner's allowed list, the validator and the engine.
6. **Saved versions are immutable.** Editing creates a new version. Restoring an old version
   creates a new version copied from it. *Why: reproducible runs and trustworthy history.*
7. **Definitions are portable.** No machine-specific paths, no account-specific identifiers,
   no temporary storage locations. *Why: a workflow must mean the same thing on any
   computer and for any person who receives it.*
8. **Everything that is saved carries an explicit version.** Schema versions and operation
   versions are always recorded. Nothing is silently upgraded. *Why: old workflows must not
   silently break when an operation changes.*
9. **Local first when sensible, cloud always labeled.** Prefer local processing when the
   operation supports it and the file is within sensible limits. Cloud steps are clearly
   marked, and Veyra never presents a cloud step as private local processing.
10. **Every stored object belongs to a workspace.** Personal workspaces are the first
    ownership boundary. Team workspaces later add members to the same structure.
11. **Build incrementally.** Each stage is validated before the next starts. Collaboration,
    public templates and community features are postponed until there is a working product.
12. **Validate at every boundary.** User input, AI output, imported files and uploaded
    files are all untrusted until validated. Validation is repeated before execution and
    again inside workers.

## 4. System overview

```
 Natural language -> AI planner ----+
 Manual editing (later) ------------+--> Workflow definition (JSON) --> Validator
 Import (later) -------------------+              |                         |
                                                  v                         v
                                      Immutable workflow version      (rejected with reasons)

 Input files -> Validation -> Artifact store
                                   |
 Run request = version + input bindings + parameters
                                   |
                                   v
                          Workflow engine (DAG scheduling)
                              |                |
                       Local executor     Cloud executor
                              \                /
                          Operation implementations
                                   |
                       Output artifacts + run record
```

The AI planner, validator, engine, executors and operations communicate only through typed
data (definitions, run requests, artifacts, run records). None of them calls another's
internals.

## 5. Components and packages

Exists today:

```
apps/web/    Next.js app: pages, components, design tokens (Stage 1)
```

Planned. Each is created only when the stage that needs it begins:

| Package | Responsibility | Stage |
|---|---|---|
| `packages/files` | File formats, content-based type detection, size limits, validation, the artifact type. Pure TypeScript with no browser code, so workers can reuse it. | 2 |
| `packages/operations` | The operation registry: descriptors (metadata) and implementations (local and cloud). | 3 |
| `packages/storage` | Upload and download abstraction, signed URLs, expiry. Created with the first cloud step. | 3 (see open decisions) |
| `packages/workflow-core` | Definition schema, validator, version and migration helpers, run request and run record types. | 4 |
| `packages/ai-planner` | Prompts, structured output, clarification handling. Provider-independent. | 4 |
| `apps/worker` | Containerized cloud processing, only if the first cloud operations need it. | 3 to 5 (see open decisions) |
| `packages/usage` | Usage events: operations, durations, sizes, local versus cloud, AI usage, failures. | 5 (events), 7 (persisted) |
| database and auth code | Workspaces, saved workflows, versions, runs. | 7 |

**Descriptor versus implementation.** Inside `packages/operations`, an operation's
descriptor (name, ports, parameters, runtimes, version) is kept separate from its
implementation (the code that runs FFmpeg or calls an API). The planner, validator and UI
import descriptors only. This keeps heavy code out of places that only need metadata, and
means the AI can be shown the operation list without any execution code in reach.

**Dependency direction.** Apps depend on packages. `workflow-core` depends on operation
descriptors, never on implementations. `packages/files` depends on nothing in the repo.
Nothing depends on `apps/*`.

## 6. Files and artifacts

Everything a workflow consumes or produces is an *artifact*: an uploaded file, a generated
file, and later text or JSON results. Artifacts have stable generated IDs and are described
by a format ID (for example `mp4`) and a kind (for example `video`). Definitions never
contain artifact IDs. They contain input slots. See
[`workflow-model.md`](workflow-model.md#2-artifacts-and-formats).

Lifecycle: choose or drop a file, validate it by content, inspect metadata, hold it in a
temporary store, use it as a run input, collect outputs, download or discard. Temporary
files have an explicit deletion policy. Cloud-stored files are deleted after a stated window.

## 7. Hybrid processing

- Prefer local when the operation supports it, the file is within local limits and local
  execution is reliable.
- Use cloud when local is impractical, the operation needs substantial compute, or a
  cloud service is required (for example hosted transcription).
- Each operation descriptor declares which runtimes it supports. The engine decides placement
  per step. The user sees where each step runs before approving.
- Cloud jobs are isolated, workers have restricted permissions, and temporary storage has
  an explicit deletion policy. The interface always says when data leaves the device.
- Local and cloud executors implement the same interface. A step looks identical to the
  engine either way.

## 8. Security principles

Security is part of every stage, not a late addition.

- No model-generated commands or code, ever. The engine runs only registered operations
  with validated parameters.
- Validate file type by content, enforce size limits, and keep working files temporary.
- No API keys in client-side code. Secrets live in environment variables.
- Never log private file contents.
- Workers are isolated and run with minimal permissions.
- Document remaining limitations honestly. Validation is a first gate, not a guarantee.
  Limitations are tracked in `security-limitations.md`, which starts in Stage 2.

## 9. Workspaces and ownership

The first ownership boundary is the **personal workspace**. Every saved object (workflow
definition, version, run, stored artifact) will belong to a workspace, not directly to a
user. A "created by" field is kept separately for audit. A team workspace later is the same
structure with more members and roles, so no data has to move.

Nothing about workspaces is implemented in Stage 2: no accounts, no memberships, no database
persistence. Stage 2 files live only in the browser session. Details and the conceptual
data model are in [`workflow-model.md`](workflow-model.md#10-workspaces-and-ownership).

## 10. Collaboration growth path

Postponed until after the private beta, then built in this order, each step only when the
previous one is solid:

1. Save, duplicate and fork workflows (Stage 7).
2. Templates and import/export.
3. Sharing: read-only links, copy to my workspace.
4. Team workspaces: invites, roles, shared libraries.
5. Comments and task assignment.
6. Live co-editing. The most complex step, and possibly not needed for the first public version.
7. Community publishing and discovery. Last, because it needs moderation and legal care.
   The allowlist validator is what makes running other people's workflows safe: they are data,
   never code.

## 11. Open architectural decisions

Not yet decided. Each has a decision gate. Nothing in the current stage depends on them.

| # | Decision | Needed before |
|---|---|---|
| 1 | Temporary cloud storage provider (Supabase Storage, Cloudflare R2, Vercel Blob or other), and how guest sessions are isolated in it. | Stage 3 |
| 2 | Where the first cloud steps run: a Next.js server route, or a container worker. Depends on the transcription provider's file-size limits and whether FFmpeg is needed server-side. | Stage 3 |
| 3 | Whether transcripts and subtitles are a new artifact kind (`text`) or file formats under an existing kind. | Stage 3 |
| 4 | Which video encoders and output formats can ship without GPL components. Common FFmpeg WebAssembly builds include a GPL H.264 encoder, so this needs research before output formats are chosen. | Stage 3 |
| 5 | Run-record privacy policy: what is stored about AI prompts and outputs, and for how long. Proposal: store template IDs and hashes by default, not content. | Stage 4 |
| 6 | Limits on definition complexity: maximum steps, slots and parameters. | Stage 4 |
| 7 | Whether independent steps run in parallel, and with what limits. | Stage 5 |
| 8 | Operation deprecation window: how long a deprecated version keeps running before removal. | Stage 5 |
| 9 | Output file naming: default from the input name plus operation suffix, or custom templates. Custom templates are deferred. | Stage 6 |
| 10 | How a guest's personal workspace is claimed when they register. | Stage 7 |
| 11 | Artifact retention and storage quotas, and how they tie to future plans. | Stage 7 |
| 12 | Repository license, and the license terms for user-published workflows. | Before any public release |
| 13 | Final product name and trademark check (Veyra is provisional). | Before any public release |

## 12. Document map

| Document | Purpose |
|---|---|
| `architecture.md` | This file: direction, principles, structure, open decisions. |
| `workflow-model.md` | The contract: artifacts, operations, definitions, versions, runs, workspaces. |
| `roadmap.md` | Stages, what each includes and excludes, and what waits. |
| `stage-2-requirements.md` | Detailed requirements for Stage 2 (file system). |
| `dependencies.md` | Dependencies, licenses and review notes. |
| `security-limitations.md` | Starts in Stage 2. Known security limitations. |
