# Dependencies and licenses

Reviewed at Stage 1 using `pnpm licenses list`. Re-review whenever a dependency is added.

## Direct dependencies (apps/web)

| Package | Version | License | Purpose |
|---|---|---|---|
| next | 16.5.0 | MIT | App framework |
| react | 19.3.1 | MIT | UI library |
| react-dom | 19.3.1 | MIT | UI library |
| tailwindcss | 4.3.5 | MIT | Styling (dev) |
| @tailwindcss/postcss | 4.3.5 | MIT | Tailwind build integration (dev) |
| typescript | 6.0.3 | Apache-2.0 | Type checking (dev) |
| @types/node | 26.6.11 | MIT | Types (dev) |
| @types/react | 19.3.3 | MIT | Types (dev) |
| @types/react-dom | 19.3.0 | MIT | Types (dev) |
| eslint | 9.39.5 | MIT | Linting (dev) |
| eslint-config-next | 16.5.0 | MIT | Lint rules (dev) |

## Assets

| Asset | License | Notes |
|---|---|---|
| Instrument Sans (variable, latin subset) | SIL Open Font License 1.1 | Self-hosted in `apps/web/src/app/fonts/`. License text in `OFL.txt` beside it. |

## License review of the full dependency tree

No GPL or AGPL packages. Items outside the permissive set (MIT, Apache-2.0, ISC, BSD):

| Package | License | Where it comes from | Assessment |
|---|---|---|---|
| @img/sharp-libvips-* | LGPL-3.0-or-later | `sharp`, which Next.js installs for image optimization | Weak copyleft. Prebuilt library used unmodified and not part of Veyra's own code. We do not use `next/image` yet. **Accepted provisionally by the founder (December 2026)**, subject to the pre-release checklist below. |
| lightningcss | MPL-2.0 | Tailwind CSS build tooling | Build-time only, unmodified. File-level copyleft does not affect Veyra's code. |
| axe-core | MPL-2.0 | `eslint-config-next` (accessibility lint rules) | Dev only, never shipped. |
| caniuse-lite | CC-BY-4.0 | Browser-support data used by build tools | Data, build-time only. Attribution requirement applies to redistributing the data itself. |

## LGPL pre-release compliance checklist

Status: provisionally accepted. The following must be completed and recorded here before any
public release (it is also a Stage 8 task in [`roadmap.md`](roadmap.md)):

1. Generate the full third-party license report (`pnpm licenses list --json`) and publish an
   attribution and third-party notices page with the license text for every dependency that
   requires it, including `sharp-libvips`.
2. Confirm `sharp-libvips` is used unmodified and is dynamically linked, as shipped by `sharp`.
3. Confirm what is actually redistributed to users. A hosted web app that does not
   distribute the binary has different obligations from one that does. Record the finding.
4. Decide whether to avoid shipping the dependency at all (for example by not using Next.js
   image optimization), and record the decision either way.
5. Obtain a legal review of the LGPL obligations before launch.
6. Re-run the license scan on every new dependency, and treat any GPL or AGPL result as a
   blocker needing explicit approval.

## Version pins and why

- **ESLint 9, not 10:** `eslint-config-next` and its plugins do not yet declare support for ESLint 10. pnpm reports ESLint 9 as end-of-life. Revisit when `eslint-config-next` supports 10.
- **TypeScript 6, not 7:** `eslint-config-next` and `typescript-eslint` only support TypeScript below 6.1. Revisit when they add support for 7.

## Planned (not installed)

Stage 2: `client-zip` (MIT, ZIP downloads) and `vitest` (MIT, tests). Later: Zod (schemas, Stage 4), Supabase client (Stage 7), FFmpeg tooling, an LLM SDK and a transcription provider SDK (Stages 3 and 4). Each will be license-checked, with FFmpeg builds and PDF tools getting extra scrutiny (GPL and AGPL risk). Common FFmpeg WebAssembly builds include a GPL H.264 encoder, so encoder choices are a Stage 3 decision gate.
