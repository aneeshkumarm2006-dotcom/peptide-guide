# My Peptide Guide

Next.js (App Router, TypeScript strict, Tailwind CSS v4, shadcn/ui) web application for **My Peptide Guide**.

## No git / no version control

Do not run `git` or `gh` commands in this folder, and do not initialize a `.git` repository or install git-hook tools (husky, lint-staged, simple-git-hooks). Version control is disabled for this project unless Aneesh explicitly asks for an operation.

## Local setup

1. **Runtime:** Node.js 24 LTS (pinned in `.nvmrc` and `package.json` `engines`) and pnpm `11.7.0` (`packageManager`).
2. **Install dependencies:**
   ```powershell
   pnpm install
   pnpm exec playwright install chromium
   ```
3. **Environment file:** Copy `.env.example` to `.env.local` and fill local values:
   - `MONGODB_URI=mongodb://localhost:27017/peptide-dev?directConnection=true`
   - `SITE_URL=http://localhost:3000`
   - `SESSION_SECRET` and `REVALIDATE_SECRET`: locally generated random strings
   - `NEXT_PUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000AA` and `TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA` (Cloudflare Turnstile test keys)
   - Leave the remaining variables blank locally. When `RESEND_API_KEY` is blank, outbound emails are logged to the console and written to `.dev-mail/`. When Cloudinary variables are blank, images fall back to `public/`. When analytics IDs are blank, GA4 and Clarity do not load.
4. **Local MongoDB:** Docker setup using `mongodb/mongodb-atlas-local` (container `peptide-mongo`, port `27017`) is wired up in Stage 3 alongside the Mongoose data layer and seed script.
5. **Run the dev server:**
   ```powershell
   pnpm dev
   ```
   Open `http://localhost:3000`.

## Environment variables

Validated lazily with Zod in `lib/env.ts`. Only `NEXT_PUBLIC_GA_ID`, `NEXT_PUBLIC_CLARITY_ID`, and `NEXT_PUBLIC_TURNSTILE_SITE_KEY` are exposed to client code.

| Variable | Scope | Required in production | Purpose |
|---|---|---|---|
| `MONGODB_URI` | Server | Yes | MongoDB connection string |
| `SESSION_SECRET` | Server | Yes | Admin session cookie encryption secret |
| `REVALIDATE_SECRET` | Server | No | On-demand cache revalidation token |
| `SITE_URL` | Server | No | Base URL used for links and metadata (defaults to `http://localhost:3000`) |
| `RESEND_API_KEY` | Server | No | Resend API key (blank enables local stub) |
| `RESEND_AUDIENCE_ID` | Server | No | Resend Audience ID for confirmed newsletter subscribers |
| `CONTACT_TO_EMAIL` | Server | No | Inbox address for contact and error-report submissions |
| `TURNSTILE_SECRET_KEY` | Server | No | Cloudflare Turnstile server-side verification secret |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Public | No | Cloudflare Turnstile widget site key |
| `CLOUDINARY_CLOUD_NAME` | Server | No | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Server | No | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Server | No | Cloudinary API secret |
| `NEXT_PUBLIC_GA_ID` | Public | No | Google Analytics 4 measurement ID (loaded only after consent) |
| `NEXT_PUBLIC_CLARITY_ID` | Public | No | Microsoft Clarity project ID (loaded only after consent) |

## Scripts

| Command | Description |
|---|---|
| `pnpm dev` | Start the Next.js development server |
| `pnpm build` | Build the production bundle |
| `pnpm start` | Serve the production build |
| `pnpm lint` | Run ESLint |
| `pnpm typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `pnpm test` | Run Vitest unit tests (`vitest run`) |
| `pnpm test:e2e` | Run Playwright end-to-end tests against the built app (or dev server if unbuilt) |
| `pnpm seed` | Validate and idempotently upsert `content-seed/` into MongoDB, sync indexes, and refresh the Fuse.js fallback index |
| `pnpm search:setup` | Create or update Atlas Search autocomplete indexes (`lib/search/atlas-index.json`) on `peptide-mongo` |
| `pnpm search:build-index` | Rebuild `lib/search/fallback-index.json` (also runs automatically during `pnpm build`) |
| `pnpm create-admin` | Create the admin account (implemented in Stage 4) |

## Verification gate

Run from `project\`:

```powershell
pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e
```
