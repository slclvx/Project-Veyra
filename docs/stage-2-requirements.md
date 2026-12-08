# Stage 2 requirements: file system

Status: approved plan, revised for the expanded product direction. Not yet implemented.
Delivered through a pull request from a `stage-2/file-system` branch.

Related: [`architecture.md`](architecture.md), [`workflow-model.md`](workflow-model.md),
[`roadmap.md`](roadmap.md).

## 1. Objective

Replace Stage 1's display-only file list with a real file layer:

- Decide whether a file is supported by its **contents**, not its name.
- Enforce size and count limits.
- Inspect basic metadata (duration, resolution) where the browser can.
- Manage temporary working files with explicit cleanup.
- Provide safe download and ZIP utilities.
- Introduce the first automated tests.

## 2. Decisions already made

1. Server upload handling is **deferred** until the first cloud-processing feature
   (Stage 3). Every operation in the flagship pipeline except transcription runs in the
   browser, so nothing needs a server today.
2. Supported formats are the list in section 4.
3. Size limits and the 20-file session limit are provisional and **configurable**.
4. A file whose name does not match its contents is **accepted by contents**, with a
   visible warning.

## 3. Scope

In scope: file format detection, validation, limits, metadata inspection, temporary file
store, download and ZIP utilities, the artifact type, UI updates for status and reasons,
tests, documentation.

Out of scope (deliberately):

- Accounts, workspaces, team memberships and any database persistence. Stage 2 files exist
  only in the current browser session and have no workspace. See
  [`workflow-model.md`](workflow-model.md#10-workspaces-and-ownership).
- Server upload endpoints, cloud storage, signed URLs (Stage 3).
- Operations, the registry, workflow definitions, the engine (Stages 3 to 5).
- A download button in the UI. There are no real outputs until Stage 3, and nothing is
  faked. The download code is built and tested now and wired into the interface when
  outputs exist.
- PDF page counts (needs a PDF library, Stage 6).

## 4. Formats

Format IDs are a public contract: stable, lowercase, never renamed (see the workflow
model). Detection is by file signature.

| Kind | Format ID | Signature summary |
|---|---|---|
| video | `mp4` | `ftyp` box at byte 4 with a recognized MP4 brand (for example `isom`, `iso2`, `mp41`, `mp42`, `avc1`, `dash`) |
| video | `mov` | `ftyp` box with brand `qt  ` |
| video | `webm` | EBML header (`1A 45 DF A3`) with DocType `webm` |
| video | `mkv` | EBML header with DocType `matroska` |
| audio | `m4a` | `ftyp` box with brand `M4A ` |
| audio | `mp3` | `ID3` tag, or MPEG frame sync with a non-zero layer |
| audio | `aac` | ADTS frame sync with layer bits `00` |
| audio | `wav` | `RIFF` header with `WAVE` |
| audio | `flac` | `fLaC` |
| audio | `ogg` | `OggS` |
| image | `jpeg` | `FF D8 FF` |
| image | `png` | `89 50 4E 47 0D 0A 1A 0A` |
| image | `webp` | `RIFF` header with `WEBP` |
| image | `gif` | `GIF87a` or `GIF89a` |
| document | `pdf` | `%PDF-` within the first 1024 bytes |

Anything else is rejected, including ZIP, executables, HTML, SVG, plain text and other
video containers such as AVI. Other `ftyp` brands (for example HEIC images or 3GP) are
rejected.

Known detection limits, to be documented in `file-handling.md`:

- An audio-only MP4 that does not use the `M4A ` brand will be detected as `mp4`. Stage 3
  media inspection resolves this.
- An Ogg container can hold video. It is treated as `ogg` audio.
- A matching signature does not prove a file is complete, well formed or safe.

## 5. Limits (provisional, configurable)

Defined in `packages/files/src/limits.ts` and read through a `getLimits()` function rather
than bare constants, so plan-based limits can be added later without changing callers.

| Kind | Maximum size |
|---|---|
| video | 2 GB |
| audio | 500 MB |
| image | 50 MB |
| document (PDF) | 100 MB |
| Files per session | 20 |

Browser-based FFmpeg is limited by memory (roughly 2 GB). Stage 3 will add a lower
"run locally up to" threshold for video. That is separate from these upload limits.

## 6. Requirements

### 6.1 Artifact type

Defined in `packages/files`. See the shape in
[`workflow-model.md`](workflow-model.md#2-artifacts-and-formats). In Stage 2 only
`origin: "upload"` is used. Requirements:

- IDs are **generated unique IDs**, not name, size and modified time (which is what
  Stage 1 uses). A helper falls back to a random-based ID when the secure-context
  `crypto.randomUUID` is unavailable.
- A separate **fingerprint** (name, size, modified time) is used only to skip duplicates.
- The record never contains where the bytes are stored.

### 6.2 Validation (`packages/files`, pure TypeScript, no browser APIs)

- `validateFile` takes the file name, size, declared type and the first bytes. It returns
  either accepted (with the detected format and kind) or rejected (with a reason code and
  a plain-language message).
- Reasons: empty file, too large (message includes the limit), unsupported contents
  (message lists supported formats), too many files, unreadable file.
- Only a small header slice is read, never the whole file.
- Because it takes a size number, oversized files are tested without allocating them.
- Because it has no browser dependencies, the future cloud worker reuses it unchanged.

### 6.3 Mismatched names

The detected format decides. If the extension does not match what the contents show, the
file is accepted with a visible warning such as: "The file name ends in .mp3, but its
contents are WAV. Veyra will treat it as WAV." The warning is informational and does not
block use.

### 6.4 Metadata inspection (browser)

- Video and audio: duration. Video and images: width and height. Read through the
  browser's own decoders.
- Runs after validation, does not block the "Ready" state, uses a timeout (proposed: 10
  seconds), and always releases temporary object URLs.
- If the browser cannot decode a file (for example some MKV or HEVC video), the interface
  shows "Details unavailable". It never guesses.
- PDFs get format and size checks only.

### 6.5 Temporary file store (`apps/web`)

- A small interface: put, get, has, delete, clear and size, keyed by artifact ID.
- An **in-memory** implementation for Stage 2. A disk-backed implementation (the browser's
  origin private file system) can replace it later without changing callers if Stage 3
  shows large outputs need it.
- Removing a file or choosing Clear all deletes it from the store immediately. Any object
  URLs are revoked. The store is also emptied when the page is closed.
- Files do not survive a page reload. This is intentional and stated in the documentation.

### 6.6 Downloads (`apps/web`)

- Filename sanitizing: remove path separators, control characters and characters that are
  invalid on common systems; avoid reserved Windows names; trim leading and trailing dots
  and spaces; cap the length while keeping the extension; fall back to a default name.
- Duplicate names inside one ZIP are numbered, for example `audio.m4a` and
  `audio (2).m4a`.
- ZIPs are built in the browser without recompression, because media is already compressed.
- Object URLs are revoked after the download starts.

### 6.7 Interface

- Each file row shows a state: **Checking**, **Ready**, or **Not supported** with the reason.
- Ready rows show kind, detected format, size and metadata, plus any name-mismatch warning.
- Rejected files stay listed with their reason, so the user sees what happened, and can be
  removed. Clear all remains.
- The dropzone states the supported formats and limits.
- Accessibility from Stage 1 is preserved: keyboard use, visible focus, announcements of
  file count changes.
- File names are always rendered as text, never as markup.

## 7. Planned files

New (about 21):

```
packages/files/            package.json, tsconfig.json, vitest config
  src/index.ts  formats.ts  sniff.ts  limits.ts  validate.ts  artifact.ts
  src/sniff.test.ts  validate.test.ts
apps/web/src/lib/files/    read-header.ts  inspect-metadata.ts  temp-store.ts
                           download.ts  use-file-intake.ts
                           temp-store.test.ts  download.test.ts
apps/web/src/lib/          format.test.ts
docs/                      file-handling.md  security-limitations.md
```

Changed (about 12): root `package.json`, `apps/web/package.json`, `next.config.ts`,
`lib/format.ts`, `file-list.tsx`, `file-dropzone.tsx`, `workspace-shell.tsx`, `README.md`,
`CHANGELOG.md`, `docs/dependencies.md`, `docs/architecture.md`, and the lockfile.

## 8. Dependencies

| Package | Where | License | Purpose |
|---|---|---|---|
| client-zip | `apps/web`, runtime | MIT | ZIP downloads in the browser |
| vitest | dev | MIT | Test runner |

Licenses are verified at install time, including Vitest's dependency tree, and recorded in
`dependencies.md`. No other dependencies are added. The `packages/files` package has no
runtime dependencies.

## 9. Testing requirements

Unit tests (automated, run with `pnpm test`):

- Signature detection for every format in section 4, including MP4 versus MOV brands, WebM
  versus MKV, MP3 versus AAC, WAV versus WebP.
- Empty files, truncated headers, and spoofed extensions (for example PNG contents named
  `.mp4`).
- Unsupported types: ZIP, executable, HTML, SVG, plain text, AVI.
- Size limits at the exact boundary and just over, and the 20-file limit.
- Mismatch warnings.
- Filename sanitizing, including path traversal attempts and reserved names.
- ZIP output structure and duplicate names.
- Temporary store: put, get, delete, clear and cleanup.
- Duration and size formatting.

Browser tests (headless Chromium with real sample files, results reported in the PR):

- Valid video, audio, image and PDF.
- Invalid, spoofed and oversized files.
- A corrupt file the browser cannot decode.
- Duplicate skipping, remove and Clear all, from Stage 1.
- Mobile width without sideways scrolling.

## 10. Security notes

- Detection by contents is a first gate, not a guarantee. A correct header does not make
  a file well formed or harmless. This is stated in `security-limitations.md`.
- Metadata inspection runs untrusted media through the browser's decoders, inside the
  browser's own sandbox, with a timeout.
- File names are untrusted: rendered only as text, sanitized before any download.
- Nothing is logged about file contents. Nothing leaves the browser in Stage 2.

## 11. Acceptance criteria

Stage 2 is complete when all of these are true:

- [ ] Type check, lint, unit tests and production build all pass from a clean install.
- [ ] Every supported format is detected correctly and every listed invalid case is rejected
      with a clear reason.
- [ ] Limits are enforced and configurable in one place.
- [ ] Metadata works for decodable files and degrades honestly for the rest.
- [ ] Removing files and Clear all free memory and revoke object URLs.
- [ ] Download and ZIP utilities are tested.
- [ ] No accounts, workspaces, server endpoints or database code were added.
- [ ] `file-handling.md` and `security-limitations.md` exist; README, CHANGELOG and
      `dependencies.md` are updated.
- [ ] The pull request lists what was tested, what works, and what is incomplete.

## 12. What changed from the previously reviewed Stage 2 plan

1. Files get generated unique IDs instead of a name-based key.
2. Format IDs are documented as a stable public contract. M4A and AAC are separate formats.
3. One new file, `packages/files/src/artifact.ts`, defines the artifact record that the
   temporary store holds.
4. Limits are read through `getLimits()` so plan-based limits can come later.
5. Architecture documentation is updated first, in a separate documentation-only pull
   request (this one).

Scope, dependencies and the approved decisions are otherwise unchanged.
