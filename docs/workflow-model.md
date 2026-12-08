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
- The `kind` list may grow (Stage 3 adds transcript and subtitle formats and decides whether they
  need a new kind). Adding a kind is a compatible change.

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
  inputs: InputPort[];         // typed inputs
  outputs: OutputPort[];       // typed outputs
  parameters: ParameterSpec[]; // labels, types, defaults, constraints
  runtimes: ("local" | "cloud")[];
  determinism: "exact" | "equivalent" | "nondeterministic"; // see section 8
  usesAI: boolean;             // true if an external AI service produces content
  limits?: { maxInputBytes?: number };
};

type InputPort = {
  name: string;                // "video"
  accepts: { kinds?: string[]; formats?: string[] };
  required: boolean;
  cardinality: "one";          // "many" is reserved, see section 12
};

type OutputPort = {
  name: string;                // "audio"
  produces: { kinds?: string[]; formats?: string[] };
  cardinality: "one";          // "many" is reserved, see section 12
  selectedBy?: { param: string; includes: string }; // see "Parameter-dependent outputs"
};

type ParameterSpec = { name: string; label: string; description?: string } & (
  | { type: "number"; integer?: boolean; min?: number; max?: number; default: number }
  | { type: "boolean"; default: boolean }
  | { type: "enum"; options: string[]; default: string }
  | { type: "multi-enum"; options: string[]; minSelections: number; maxSelections?: number; default: string[] }
  | { type: "string"; pattern: string; maxLength: number; default: string }
);
```

### Parameter types

Every parameter has a name, a label, a type, constraints and a default, so the UI, the
planner and the validator all work from the same description. The same types are used for
operation parameters (in descriptors) and for workflow-level parameters (section 4), so one
set of rules and one validator covers both.

| Type | Value | Validation |
|---|---|---|
| `number` | A number | Finite. Within `min` and `max` when given. A whole number when `integer` is set. |
| `boolean` | `true` or `false` | Exactly a boolean. |
| `enum` | One string | Exactly one value, and it must be one of `options`. |
| `multi-enum` | A list of strings (a multi-select) | See the rules below. |
| `string` | A constrained string | Matches the declared `pattern` and is at most `maxLength` characters. |

**Multi-select (`multi-enum`) rules:**

- `options` is a fixed list of unique strings. Each option matches `^[a-z0-9][a-z0-9._-]*$`.
- The value is a JSON array of strings. Every entry must be one of `options`. Duplicate
  entries are rejected, not merged.
- `minSelections` is required and is 0 or more. `maxSelections` is optional and defaults to
  the number of options. The number of selected entries must lie in that range.
- An empty selection is allowed **only** when `minSelections` is 0. Otherwise it is rejected.
  An empty selection is never treated as "all options".
- Order carries no meaning: a selection is a set. It is normalized to the order of
  `options` when saved, so equal selections always produce identical content hashes.
- The `default` must itself satisfy these rules. A descriptor whose default does not is
  invalid and fails registry checks.

**Rules for all parameters:**

- **A parameter can never be a file path, a URL or a command.** If an operation needs a
  file, it is an input port. In addition to its `pattern`, the validator rejects any `string`
  value that contains a path separator or a URL scheme.
- A step may omit a parameter. The descriptor's default is then used, and the run record
  stores the resolved value (section 8).

### Parameter-dependent outputs

Normally an output port is produced every time its step runs. An output port may instead
declare `selectedBy`, which ties it to one option of a `multi-enum` parameter of the same
operation. The port is produced only when that option is selected. For example,
`subtitles.generate` has one port per subtitle format, and its `formats` parameter chooses
which of them exist.

Rules:

- `selectedBy.param` must name a `multi-enum` parameter of the same operation, and
  `includes` must be one of its options.
- A definition may reference such a port only when the controlling parameter's value is known
  when the definition is checked and includes that option. That means a literal
  (`{ "value": [...] }`) in the step, or the descriptor's default when the step omits the
  parameter. Referencing a port that is not produced is a validation error. If the
  controlling parameter comes from a workflow parameter, the selection is not known when the
  definition is checked, so ports tied to it cannot be referenced.
- Each port still yields exactly one artifact. This does not introduce lists of results:
  `cardinality: "many"` stays reserved (section 12).
- The mechanism is declarative. There are no conditions or expressions.

### Who consumes the registry

| Consumer | Uses |
|---|---|
| Workspace and Utility Library UI | Display names, descriptions, parameter specs (forms are generated) |
| AI planner | The list of allowed operations with descriptions and ports. Nothing else. |
| Validator | Everything: existence, versions, ports, parameter constraints |
| Engine | Runtimes, determinism, implementations |

## 4. Workflow definitions

A definition describes *what to do*, independent of any particular files. Identity (the
workflow ID and version ID) lives on the stored record (section 10), not inside the
definition, so the definition's content, and its hash, mean the same wherever it is stored.

```json
{
  "schemaVersion": 1,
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
    { "name": "subtitles-srt", "label": "Subtitles (SRT)", "from": { "step": "subtitles", "output": "srt" } },
    { "name": "subtitles-vtt", "label": "Subtitles (VTT)", "from": { "step": "subtitles", "output": "vtt" } }
  ],
  "ui": {}
}
```

The operation descriptors this definition is checked against (illustrative, trimmed to the
fields that matter here). `subtitles.generate` shows a `multi-enum` parameter and
parameter-dependent output ports.

```json
[
  {
    "id": "video.compress", "version": 1,
    "inputs": [{ "name": "video", "accepts": { "kinds": ["video"] }, "required": true, "cardinality": "one" }],
    "outputs": [{ "name": "video", "produces": { "kinds": ["video"] }, "cardinality": "one" }],
    "parameters": [{ "name": "quality", "label": "Quality", "type": "enum", "options": ["small", "balanced", "high"], "default": "balanced" }]
  },
  {
    "id": "video.extract-audio", "version": 1,
    "inputs": [{ "name": "video", "accepts": { "kinds": ["video"] }, "required": true, "cardinality": "one" }],
    "outputs": [{ "name": "audio", "produces": { "kinds": ["audio"] }, "cardinality": "one" }],
    "parameters": [{ "name": "format", "label": "Audio format", "type": "enum", "options": ["m4a", "mp3", "wav"], "default": "m4a" }]
  },
  {
    "id": "audio.transcribe", "version": 1,
    "inputs": [{ "name": "audio", "accepts": { "kinds": ["audio"] }, "required": true, "cardinality": "one" }],
    "outputs": [{ "name": "transcript", "produces": { "formats": ["transcript-json"] }, "cardinality": "one" }],
    "parameters": [{ "name": "language", "label": "Spoken language", "type": "enum", "options": ["auto", "en", "es", "ja"], "default": "auto" }]
  },
  {
    "id": "subtitles.generate", "version": 1,
    "inputs": [{ "name": "transcript", "accepts": { "formats": ["transcript-json"] }, "required": true, "cardinality": "one" }],
    "outputs": [
      { "name": "srt", "produces": { "formats": ["srt"] }, "cardinality": "one", "selectedBy": { "param": "formats", "includes": "srt" } },
      { "name": "vtt", "produces": { "formats": ["vtt"] }, "cardinality": "one", "selectedBy": { "param": "formats", "includes": "vtt" } }
    ],
    "parameters": [{ "name": "formats", "label": "Subtitle formats", "type": "multi-enum", "options": ["srt", "vtt"], "minSelections": 1, "default": ["srt"] }]
  }
]
```

Operations `audio.transcribe` and `subtitles.generate`, and the text-based formats
(`transcript-json`, `srt`, `vtt`), arrive in Stage 3. These examples show the target shape and
were checked against the rules in sections 3 to 5 when this document was written.

### Structure

- **`schemaVersion`**: the version of this document format, so old definitions can be
  migrated. See section 6.
- **`inputs` (input slots)**: each has a stable slug (`source`), a label, what it accepts
  (kinds or formats), and whether it is required. Slots are how a definition asks for files
  without naming any.
- **`parameters`**: workflow-level settings, using the same types as operation parameters
  (section 3). Steps refer to them with `{ "param": "name" }`. A referenced parameter must have the
  same type as the step parameter it feeds, and its options or range must fit within the
  step parameter's options or range.
- **`steps`**: each has a stable ID (a slug, unique within the definition), a pinned
  operation `op@version`, input references and parameter values. Omitted parameters take the
  descriptor's defaults.
- **`outputs`**: the named deliverables the user receives, each pointing at a step output
  that the step actually produces.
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
- Workflow IDs, version IDs, user IDs, workspace IDs, account details or tokens. Identity
  belongs to the stored record, not the definition.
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
4. Check parameter values against the parameter types in section 3. This covers literals
   (type, options, ranges, multi-select counts, duplicates and empty selections) and
   references: a `{ "param" }` reference must point to a workflow parameter of the same type
   whose options or range fit within the step parameter's.
5. Check every reference resolves: slots exist, steps exist, outputs exist, and each
   referenced output port is actually produced given the step's parameters
   (parameter-dependent outputs, section 3).
6. Check the step graph is acyclic.
7. Check type compatibility: the kinds and formats feeding each input are accepted by it.
8. Check required inputs are connected and required slots are declared.
9. Check size limits: number of steps, slots and parameters (limits are an open decision).
10. Check the portability rules from section 4 (no forbidden content, no path separators or
    URL schemes in string parameter values).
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

Each operation version has fixed test cases that describe its documented behavior. A
compatible change must keep them passing. If a change needs a test case edited to pass, it
is a breaking change and needs a new version, unless the old expectation contradicted the
documentation (a bug fix). Then the test change is made deliberately and called out in
review. Enforced from Stage 3 onward.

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
- Proposed default, pending the run-record privacy decision in `architecture.md`: AI prompts
  and responses are not stored. Template IDs, versions, settings and hashes are stored
  instead, since rendered prompts often contain a user's transcript. Storing content would be
  an explicit, opt-in choice.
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
  untrusted input: it is validated like any definition, identifiers outside the definition (for
  example an exported workflow ID) are discarded and fresh ones generated, and unknown operations or versions are reported clearly.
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
| Non-file artifacts (text, JSON) | Transcripts, show notes, lists of timestamps | `kind` is extensible. Stage 3 decides whether transcripts and subtitles use a new `text` kind or formats under an existing kind (open decision). |
| Lists of results | "Extract clips" produces several outputs | `cardinality` field on ports, only `"one"` allowed for now. Parameter-dependent ports (section 3) cover a fixed set of optional outputs without lists. |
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

The definition in section 4. Because `formats` is a literal multi-select, the `subtitles` step
produces both an SRT and a VTT port. Note that `compress` and `audio` do not depend on each other,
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
