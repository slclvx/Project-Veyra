# Workflow model

This document is the contract for how Veyra describes work: artifacts, operations, workflow
definitions, versions, runs and workspaces. The registry, validator, engine, AI planner and
future editors all build on it.

**Status: design.** Nothing here is implemented yet. Code appears in the stage named beside
each part (see [`roadmap.md`](roadmap.md)). Examples are illustrative: field names may
be refined during implementation, but the principles and rules are firm. Changing a rule
means changing this document in the same pull request.

Contents: 1 Vocabulary, 2 Artifacts and formats, 3 Operations, 4 Workflow definitions,
5 Validation, 6 Versions and compatibility, 7 Runs, 8 Reproducibility, 9 Portability,
10 Workspaces and ownership, 11 Templates, sharing and import/export, 12 Reserved
capabilities, 13 Worked examples.

## 1. Vocabulary

| Term | Meaning |
|---|---|
| Artifact | Any file or result a workflow consumes or produces. Has a stable generated ID. |
| Format | The specific file type, identified by a stable lowercase ID such as `mp4`. |
| Kind | A broad category of format: `video`, `audio`, `image`, `document` (more later). |
| Operation | A registered, versioned capability, such as `video.compress`. Defined in the registry. |
| Port | A named input or output of an operation. |
| Step | One use of an operation inside a workflow definition. |
| Workflow definition | A reusable graph of steps with input slots, parameters and named outputs. Contains no files. |
| Input slot | A named, typed placeholder for a file that a run supplies. |
| Parameter | A named setting on a workflow, with a type, default and constraints. |
| Workflow version | An immutable saved snapshot of a definition. |
| Template | A workflow version marked as reusable, with descriptive metadata. |
| Run | One execution of a workflow version with specific inputs and parameters. |
| Run record | The stored, detailed account of a run. |
| Workspace | The container that owns workflows, versions, runs and stored artifacts. |

## 2. Artifacts and formats

### Artifacts

An artifact is described by a record, separate from its bytes:

```ts
// Illustrative. The real type is defined in packages/files (Stage 2).
type Artifact = {
  id: string;                 // generated unique ID, never derived from the file name
  name: string;               // display name only, never used as a path
  kind: "video" | "audio" | "image" | "document";
  formatId: string;           // for example "mp4"
  sizeBytes: number;
  origin: "upload" | "output";
  createdAt: string;          // ISO 8601
  metadata?: { durationSec?: number; width?: number; height?: number };
};
```

Rules:

- IDs are generated, unique and opaque. Duplicate detection uses a separate fingerprint.
- Where the bytes live (browser memory, temporary storage, cloud storage) is an
  implementation detail kept outside the record and **never appears in a definition**.
- The `kind` list will grow (Stage 3 expects text results such as transcripts and subtitles).
  Adding a kind is a compatible change.

### Format IDs are a public contract

Format IDs are stored inside saved workflows, so they follow strict rules:

- Lowercase ASCII, stable forever. A format ID is never renamed or reused for something else.
- New formats can be added. Retiring a format means marking it deprecated, never deleting
  the ID.
- Detection is by file contents, never by extension.

Initial set (Stage 2):

| Kind | Format IDs |
|---|---|
| video | `mp4`, `mov`, `webm`, `mkv` |
| audio | `mp3`, `wav`, `m4a`, `aac`, `flac`, `ogg` |
| image | `jpeg`, `png`, `webp`, `gif` |
| document | `pdf` |

Stage 3 is expected to add subtitle and transcript formats (for example `srt`, `vtt` and a
transcript format with timings).

## 3. Operations

An operation is a registered, versioned capability. The **registry** holds every operation.
It is the single source for the UI, the planner, the validator and the engine.

### Naming

- Operation ID: lowercase, dotted namespace, hyphens allowed inside a segment. Pattern:
  `^[a-z][a-z0-9]*(\.[a-z][a-z0-9-]*)+$`. Examples: `video.compress`, `video.extract-audio`,
  `audio.transcribe`, `subtitles.generate`.
- Operation version: a whole number, written `op@version`, for example `video.compress@1`.
- Operation IDs are never renamed or reused. A new behavior that cannot be expressed as a
  new version gets a new ID.

### Descriptor

Every operation has a descriptor. Descriptors contain no executable code.

```ts
// Illustrative.
type OperationDescriptor = {
  id: string;                  // "video.compress"
  version: number;             // 1
  displayName: string;         // "Compress video"
  description: string;         // plain language, shown in the UI and given to the planner
  category: string;            // "video", "audio", ...
  status: "stable" | "experimental" | "deprecated";
  inputs: Port[];              // typed inputs
  outputs: Port[];             // typed outputs
  parameters: ParameterSpec[]; // labels, types, defaults, constraints
  runtimes: ("local" | "cloud")[];
  determinism: "exact" | "equivalent" | "nondeterministic"; // see section 8
  usesAI: boolean;             // true if an external AI service produces content
  limits?: { maxInputBytes?: number };
};

type Port = {
  name: string;                // "video"
  accepts: { kinds?: string[]; formats?: string[] };
  required: boolean;
  cardinality: "one";          // "many" is reserved, see section 12
};
```

Parameter rules:

- Parameters are typed: number (with range), boolean, enum, or constrained string.
- **A parameter can never be a file path, a URL or a command.** If an operation needs a
  file, it is an input port.
- Every parameter has a default, a label and constraints, so the UI, the planner and the
  validator all work from the same description.

### Who consumes the registry

| Consumer | Uses |
|---|---|
| Workspace and Utility Library UI | Display names, descriptions, parameter specs (forms are generated) |
| AI planner | The list of allowed operations with descriptions and ports. Nothing else. |
| Validator | Everything: existence, versions, ports, parameter constraints |
| Engine | Runtimes, determinism, implementations |

## 4. Workflow definitions

A definition describes *what to do*, independent of any particular files.

```json
{
  "schemaVersion": 1,
  "id": "wf_creator_media_pipeline",
  "name": "Creator media pipeline",
  "description": "Compress a video, extract its audio, transcribe it, and make subtitles.",
  "inputs": [
    {
      "slot": "source",
      "label": "Video",
      "accepts": { "kinds": ["video"] },
      "required": true
    }
  ],
  "parameters": [
    {
      "name": "quality",
      "label": "Compression quality",
      "type": "enum",
      "options": ["small", "balanced", "high"],
      "default": "balanced"
    }
  ],
  "steps": [
    {
      "id": "compress",
      "op": "video.compress@1",
      "inputs": { "video": { "slot": "source" } },
      "params": { "quality": { "param": "quality" } }
    },
    {
      "id": "audio",
      "op": "video.extract-audio@1",
      "inputs": { "video": { "slot": "source" } },
      "params": { "format": { "value": "m4a" } }
    },
    {
      "id": "transcribe",
      "op": "audio.transcribe@1",
      "inputs": { "audio": { "step": "audio", "output": "audio" } },
      "params": { "language": { "value": "auto" } }
    },
    {
      "id": "subtitles",
      "op": "subtitles.generate@1",
      "inputs": { "transcript": { "step": "transcribe", "output": "transcript" } },
      "params": { "formats": { "value": ["srt", "vtt"] } }
    }
  ],
  "outputs": [
    { "name": "compressed-video", "label": "Compressed video", "from": { "step": "compress", "output": "video" } },
    { "name": "audio", "label": "Audio", "from": { "step": "audio", "output": "audio" } },
    { "name": "subtitles", "label": "Subtitles", "from": { "step": "subtitles", "output": "subtitles" } }
  ],
  "ui": {}
}
```

(Operations `audio.transcribe` and `subtitles.generate` and their text-based ports arrive in
Stage 3. This example shows the target shape.)

### Structure

- **`schemaVersion`**: the version of this document format, so old definitions can be
  migrated. See section 6.
- **`inputs` (input slots)**: each has a stable slug (`source`), a label, what it accepts
  (kinds or formats), and whether it is required. Slots are how a definition asks for files
  without naming any.
- **`parameters`**: workflow-level settings. Steps refer to them with `{ "param": "name" }`.
- **`steps`**: each has a stable ID (a slug, unique within the definition), a pinned
  operation `op@version`, input references and parameter values.
- **`outputs`**: the named deliverables the user receives, each pointing at a step output.
  Naming of generated files is derived by the engine for now (see open decisions).
- **`ui`**: optional layout data such as node positions for a future visual editor. The
  engine and validator ignore it. Layout never changes what a workflow does.

### References are tagged data, not expressions

There are exactly three kinds of reference, each an explicit object:

| Reference | Form | Meaning |
|---|---|---|
| Input slot | `{ "slot": "source" }` | The file a run supplies for that slot |
| Step output | `{ "step": "audio", "output": "audio" }` | An output of an earlier step |
| Parameter | `{ "param": "quality" }` | A workflow parameter's value |

A literal value is `{ "value": ... }`. There is no string interpolation, arithmetic,
conditional or function call. This is how the "no expression language" principle is enforced
at the data level.

### What a definition must never contain

- Artifact IDs, file names, file paths, URLs or storage locations.
- User IDs, workspace IDs, account details or tokens.
- Secrets or API keys.
- Machine-specific values of any kind.
- Fields not defined by the schema. Unknown fields are rejected, not ignored.

A definition that references only slots, parameters, step outputs and literals means the same
thing on any computer, for any person, in any workspace.

## 5. Validation

Validation is one function applied at every boundary: on AI output, on manual edits, on
import, on save, before a run, and again inside the executing worker. In order:

1. Parse and check `schemaVersion` is known. Migrate in memory if it is older (section 6).
2. Check the structure against the schema. Reject unknown fields.
3. Check every `op@version` exists in the registry and is runnable (not removed).
4. Check parameter values against each operation's parameter specs.
5. Check every reference resolves: slots exist, steps exist, outputs exist.
6. Check the step graph is acyclic.
7. Check type compatibility: the kinds and formats feeding each input are accepted by it.
8. Check required inputs are connected and required slots are declared.
9. Check size limits: number of steps, slots and parameters (limits are an open decision).
10. Check the portability rules from section 4 (no forbidden content).
11. Check each step has at least one runtime available to the current environment.

Rejection always carries a plain-language reason that names the step and field. Validation
never "fixes" a definition silently.

## 6. Versions and compatibility

### Immutable workflow versions

- Saving creates a new **workflow version**: an immutable snapshot with a content hash.
- A workflow is a named line of versions plus a pointer to the current one.
- Editing never changes an existing version. **Restoring** an old version creates a new
  version copied from it. History is never rewritten.
- Duplicating a workflow creates a new workflow whose first version is a copy.

### Schema versions

- `schemaVersion` is a whole number.
- Each schema change that is not backward compatible comes with a **migrator**: a pure
  function from version *n* to *n+1*. Migrators are tested with real saved examples.
- Loading an older definition migrates it in memory. The stored original is never edited.
  If the user saves, the result is a new version.
- A run of a migrated definition records both the original version ID and the schema
  versions it was migrated through.

### Operation versions and compatibility

Definitions pin `op@version`. A saved workflow never silently changes behavior.

What counts as a change to an operation:

| Change | Treated as | Version |
|---|---|---|
| New optional parameter with a default that preserves existing behavior | Compatible | Same |
| New output port | Compatible | Same |
| Bug fix that makes the operation match its documented behavior | Compatible | Same |
| Removing or renaming a port or parameter | Breaking | New version |
| Changing a parameter's meaning, units or default behavior | Breaking | New version |
| Changing an output's format or semantics | Breaking | New version |
| Changing what "quality: balanced" means in a way users would notice | Breaking | New version |

Breaking changes create `op@2` alongside `op@1`. Both stay registered during a transition.

### Operation lifecycle

1. **stable**: normal.
2. **deprecated**: still runs. Definitions that use it show a warning and an "update"
   option. New workflows cannot pick it.
3. **removed**: cannot run. The definition stays viewable and exportable. Running it is
   blocked with a clear message and an update path.

How long deprecation lasts is an open decision (see [`architecture.md`](architecture.md#11-open-architectural-decisions)).

### Upgrades are explicit

When a newer operation version exists, Veyra can offer to upgrade. It uses an
**operation migration**: a pure function that maps old parameters to new ones and reports
anything that needs a human decision. The result is shown as a diff and saved as a **new
workflow version** only when the user approves. Nothing is ever upgraded behind the user's
back, and the old version remains available.

### Keeping changes honest

Each operation version has fixed test cases. Changing behavior in a way that breaks those
tests without bumping the version fails the build (enforced from Stage 3 onward).

## 7. Runs

A **run** executes one workflow version.

### Run request

```ts
// Illustrative.
type RunRequest = {
  workflowVersionId: string;
  inputs: Record<string, string>;       // slot name -> artifact ID
  parameters: Record<string, unknown>;  // parameter name -> value
};
```

The request is validated like a definition: each bound artifact must satisfy its slot's
format and size constraints, required slots must be filled, and parameters must satisfy their
constraints. Then the engine schedules the steps as a graph. Independent steps may run in
any order or in parallel (open decision). Steps that depend on others wait.

### Job states

`queued` -> `running` -> `succeeded` | `failed` | `cancelled`. Each step has its own state.
Cancellation is cooperative and only offered where it is safe. Failures name the step and
give a plain-language reason without exposing secrets.

### Outputs

Each named output in the definition becomes a result artifact in the run, available for
download individually or as a ZIP.

## 8. Reproducibility

### What every run records

A run record is created for every run and contains enough to understand and re-run it:

| Group | Fields |
|---|---|
| Identity | Run ID, workspace ID, who started it, start and end times, Veyra app version |
| Workflow | Workflow version ID, content hash of the definition, `schemaVersion`, migrations applied |
| Operations | For each step: `op@version`, runtime used (local or cloud), implementation details (for example FFmpeg version and build, library versions, worker image identifier) |
| Inputs | For each slot: artifact ID, content hash, size, detected format, metadata snapshot |
| Parameters | The fully resolved values, including defaults that were applied |
| Steps | State, timings, resource usage, output artifact IDs and content hashes, error details |
| AI usage | Provider, model identifier as reported, prompt template ID and version, request settings (such as temperature) where available, response IDs, token counts |
| Outputs | Result artifact IDs, hashes, sizes |

Privacy rules for run records:

- File contents are never recorded. Hashes and metadata are.
- By default, AI prompts and responses are not stored. Template IDs, versions, settings and
  hashes are stored instead, since rendered prompts often contain a user's transcript.
  Storing content would be an explicit, opt-in choice (open decision).
- Run records follow the same workspace ownership and access rules as everything else.

### Reproducible does not mean identical

Veyra promises that a run is **reproducible in the sense of reconstructible and
re-runnable**: you can see exactly which workflow version, operation versions, inputs,
parameters and environment produced a result, and you can run the same thing again.
Veyra does **not** promise byte-identical results, and for external AI services it cannot.

Each operation declares how repeatable it is:

| Level | Meaning | Examples |
|---|---|---|
| `exact` | Same inputs, parameters and implementation build give identical bytes. | Packaging files into a ZIP, merging PDFs with a pinned library |
| `equivalent` | Same settings give functionally equivalent results. Bytes may differ across builds, CPUs or thread counts. | Video compression and audio conversion with FFmpeg |
| `nondeterministic` | Results can differ between runs. | Anything produced by an external AI service: transcription, summaries, highlight selection |

For external AI services, results can change even with identical inputs and settings because
providers update, replace and retire models, and sampling can vary even at low temperature.

Consequences for the product:

- The interface says "Run again" for `equivalent` and `nondeterministic` steps. It does not
  say "Reproduce" and never claims identical results.
- To make a downstream result repeatable even when an AI step is not, a run can **keep an AI
  step's stored output** and reuse it as the input to later steps. This is an explicit user
  choice and is recorded as such in the run record.
- A run record always says which steps were `nondeterministic`.

## 9. Portability

A workflow definition must work for anyone who receives it, on any computer.

- Files enter only through **input slots**. Slots are typed and labeled, never tied to a
  file, path or location.
- A run's files live wherever the platform decides (browser memory, temporary cloud
  storage). That is invisible to the definition.
- All identifiers inside a definition are stable slugs chosen within the definition itself
  (slot names, step IDs, parameter names, output names). Nothing is account-specific.
- Exported definitions contain no artifacts, no account data and no workspace IDs.
- Because definitions are only data checked against the registry, they are safe to import,
  duplicate and share.

## 10. Workspaces and ownership

### Initial boundary: the personal workspace

- Every user will have exactly one **personal workspace**, including a guest (anonymous)
  user. Every stored workflow, version, run and stored artifact belongs to a workspace, not
  directly to a user. A separate "created by" field supports audit.
- Team workspaces later add **members** and **roles** to the same structure. No data moves
  when a team workspace is created.
- All access goes through one function, conceptually
  `authorize(actor, resource, action)`, checked at the API boundary and backed by database
  row-level security. Even in the first version, when it only checks ownership, access
  checks are not scattered through the code.

**What is not built in Stage 2**: accounts, workspaces, team memberships, roles and
database persistence. Stage 2 files live only in the browser session, with no workspace
concept. Workspaces arrive with accounts and persistence in Stage 7, personal workspaces only.

### Conceptual data model (not a schema)

| Entity | Key fields |
|---|---|
| Workspace | id, kind (`personal` first, `team` later), name |
| Member (later) | workspace, user, role |
| Workflow | id, workspace, name, current version |
| Workflow version | id, workflow, schemaVersion, definition, content hash, created by, created at, note |
| Run | id, workflow version, workspace, status, started and ended times, run record |
| Stored artifact | id, workspace, metadata, storage reference, expiry |
| Share (later) | resource, grantee or link token, role, expiry |
| Comment (later) | resource, author, text, resolved |

## 11. Templates, sharing and import/export

All of this is postponed until after the private beta. The model above is designed so it
needs no redesign.

- **Template**: a workflow version marked reusable, plus metadata (description, tags,
  visibility). Not a separate engine concept. Using a template creates the user's own
  workflow (fork) from that version.
- **Import/export**: a JSON envelope containing the definition, the schema version and a
  list of operations used with versions. No artifacts and no account data. An import is
  untrusted input: it is validated like any definition, embedded IDs are discarded and
  fresh ones generated, and unknown operations or versions are reported clearly.
- **Sharing**: link-based sharing with revocable, expiring capability tokens, then
  permissions by role (viewer, commenter, editor, owner).
- **Version history**: list versions, compare, restore (which creates a new version).
- **Collaboration**: team libraries, comments and tasks, then live co-editing last.
- **Community**: publish and discover workflows. Last, and needs moderation and legal
  review. Safe to run because workflows are data checked against the allowlist.

## 12. Reserved capabilities

The schema and descriptors leave room for these, but the validator rejects them until the
engine supports them. Reserving them now avoids a breaking redesign later.

| Capability | Why it is needed | How it is reserved |
|---|---|---|
| Non-file artifacts (text, JSON) | Transcripts, show notes, lists of timestamps | `kind` is extensible. Stage 3 adds the first. |
| Lists of results | "Extract clips" produces several outputs | `cardinality` field on ports, only `"one"` allowed for now |
| Run a step for each item in a list | Process every clip | A future step type. Not designed in detail yet. |
| Sub-workflows | Reuse a workflow as a step | Operation ID namespace reserved for it. Not designed yet. |
| AI operations | "Find highlights", "Write show notes" | Ordinary operations with `usesAI: true` and `determinism: "nondeterministic"`. The AI produces content inside the operation, never commands. |
| Step result caching | Skip recomputing unchanged steps | Content hashes are already recorded in run records |

## 13. Worked examples

### Standalone utility is a one-step workflow

"Compress this video" in the Utility Library creates and runs a definition with one slot
(`source`), one step (`video.compress@1`) and one output. It runs through the same engine
as everything else.

### The flagship pipeline

The definition in section 4. Note that `compress` and `audio` do not depend on each other,
so they could run at the same time, while `transcribe` waits for `audio`, and `subtitles`
waits for `transcribe`. Transcription is a cloud step (`runtimes: ["cloud"]`), so the plan
preview labels it and the user sees that audio leaves their device.

### The podcast repurposing workflow (long-term target)

| Need | Operation (example) | Available |
|---|---|---|
| Transcribe | `audio.transcribe` | Stage 3 |
| Choose highlight moments | `text.find-highlights` (AI operation, returns timestamps) | After beta |
| Cut clips | `audio.trim`, one per highlight | Needs lists and for-each (after beta) |
| Write show notes | `text.write-show-notes` (AI operation) | After beta |
| Create audiograms | `video.make-audiogram` (audio plus image becomes video) | After beta |
| Organize outputs | Named, grouped outputs | After beta |

This works only because of the reserved capabilities in section 12: non-file artifacts,
lists, per-item steps and AI operations. The user saves the whole process as a template, and
a teammate uses it later. Nothing in the definition ties it to the original creator's
computer, files or account.
