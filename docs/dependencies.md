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
| @img/sharp-libvips-* | LGPL-3.0-or-later | `sharp`, which Next.js installs for image optimization | Weak copyleft. Prebuilt library used unmodified, not part of Veyra's code. We do not use `next/image` yet. **Decision for the founder:** accept, or have us look into excluding it. |
| lightningcss | MPL-2.0 | Tailwind CSS build tooling | Build-time only, unmodified. File-level copyleft does not affect Veyra's code. |
| axe-core | MPL-2.0 | `eslint-config-next` (accessibility lint rules) | Dev only, never shipped. |
| caniuse-lite | CC-BY-4.0 | Browser-support data used by build tools | Data, build-time only. Attribution requirement applies to redistributing the data itself. |

## Version pins and why

- **ESLint 9, not 10:** `eslint-config-next` and its plugins do not yet declare support for ESLint 10. pnpm reports ESLint 9 as end-of-life. Revisit when `eslint-config-next` supports 10.
- **TypeScript 6, not 7:** `eslint-config-next` and `typescript-eslint` only support TypeScript below 6.1. Revisit when they add support for 7.

## Planned (not installed)

Zod (schemas), Vitest (tests), Supabase client, FFmpeg tooling, an LLM SDK, a transcription provider SDK. Each will be license-checked, with FFmpeg builds and PDF tools getting extra scrutiny (GPL/AGPL risk).
