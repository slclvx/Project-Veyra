# Changelog

## 0.1.0: Stage 1, foundation

### Added
- pnpm workspace monorepo with one app, `apps/web` (Next.js 16, React 19, TypeScript, Tailwind CSS 4).
- Design tokens (color, type, radius) in `globals.css`; self-hosted Instrument Sans font (SIL OFL).
- Landing page with an example workflow plan, clearly labeled as an example.
- Workspace page: disabled request box, working drag-and-drop and file picker, file list with name, browser-reported type and size, remove and clear-all, duplicate skipping.
- Header and footer, skip-to-content link, visible keyboard focus, reduced-motion support.
- Custom 404 and error pages.
- README, architecture notes and dependency/license log.

### Verified
- `pnpm typecheck`, `pnpm lint` and `pnpm build` pass.
- Browser-tested (headless Chromium): page navigation, file picker, drag-and-drop highlight and drop, duplicate skipping, remove, clear all, 404 page, no horizontal scrolling at 390 px width.
- File size formatter and type labeling checked against edge cases.

### Known limitations
- Request box is disabled until Stage 4. Files are not uploaded or processed. No file validation yet (Stage 2).
- No automated test suite yet. Tests start in Stage 2 with the first real logic (file validation).
- Light theme only.
- Not yet checked on real phones, Safari or Firefox. Only desktop and 390 px-wide Chromium were tested.
- ESLint is pinned to 9 and TypeScript to 6 because `eslint-config-next` does not yet support newer majors. See `docs/dependencies.md`.
