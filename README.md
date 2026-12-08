# Veyra

**Describe the job. Get the files.**

Veyra is an AI-powered workspace for content creators and small creative teams. You describe what you want done with your video, audio, images or PDFs, review a proposed workflow, and download the results.

"Veyra" is a provisional name. It lives in one place (`apps/web/src/lib/site.ts`) so it is easy to change.

## Status: Stage 1 (foundation)

Working today:

- Landing page and workspace layout, responsive down to phone width.
- Drag-and-drop and file picker. Chosen files are listed with name, type (as reported by your browser) and size. You can remove files one at a time or clear them all.
- Design system (colors, type, spacing) defined once in `apps/web/src/app/globals.css`.

**Not built yet** (the interface says so wherever relevant):

- The request box is disabled. Nothing reads it until Stage 4 (AI assistant).
- Files are **not uploaded or processed**. They stay in your browser tab. Real file validation (content checks, size limits) arrives in Stage 2.
- No accounts, database, cloud workers, or AI calls.

Security work (upload validation, isolated workers, access control) starts in Stage 2. There is nothing to attack yet because nothing is uploaded, but do not read that as "secure". Remaining limitations will be documented as they appear.

## Requirements

- **Node.js 20.9 or newer** (https://nodejs.org)
- **pnpm** (`npm install -g pnpm`)
- Git

No accounts, API keys or paid services are needed at this stage.

## Run it locally

```bash
pnpm install
pnpm dev
```

Open http://localhost:3000.

## Checks

```bash
pnpm typecheck   # TypeScript
pnpm lint        # ESLint
pnpm build       # production build
pnpm start       # serve the production build (run build first)
```

## Project layout

```
apps/web/        Next.js app (the only app so far)
  src/app/         pages, layout, global styles, fonts
  src/components/  layout/, ui/, landing/, workspace/
  src/lib/         small shared helpers
docs/            architecture notes and dependency/license log
```

Planned (added in later stages, not created yet): `apps/worker` for cloud processing, and `packages/` for the workflow engine, operation registry, AI planner, storage and usage tracking. See `docs/architecture.md`.

## Environment variables

None required in Stage 1. When a stage needs one (for example an AI API key), it will be added to a documented `.env.example`. Real keys go in `.env.local`, which is git-ignored. Secrets never go in client-side code.

## Documentation

- `docs/architecture.md`: product direction, principles, structure, open decisions
- `docs/workflow-model.md`: how workflows, operations, versions, runs and workspaces are modeled
- `docs/roadmap.md`: stages and what is deliberately postponed
- `docs/stage-2-requirements.md`: detailed requirements for the next stage
- `docs/dependencies.md`: every dependency, its license, and review notes
- `CHANGELOG.md`: what changed and when

## License

Unlicensed for now (all rights reserved). No open-source license has been chosen.
