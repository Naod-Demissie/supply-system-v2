# AGENTS.md — Master Rules for the Pharmacy Management System (Ethiopia)

You are building a production-quality, full-featured **retail pharmacy management system** for Ethiopian multi-branch pharmacies. Read this file first, every session. Then read only the docs the current phase needs (see `docs/12-build-phases.md`).

## Source of truth (read in this order)
1. `docs/00-decisions-and-assumptions.md` — what is IN scope, OUT of scope, and the assumptions already made
2. `docs/01-product-spec.md`
3. `docs/02-tech-stack.md` and `docs/03-project-structure.md`
4. `docs/04-database-schema.md`
5. `docs/05-auth-rbac.md`
6. `docs/06-server-actions-conventions.md`
7. `docs/07-ui-design-system.md` and `docs/08-ethiopia-localization.md`
8. `docs/features/*.md` (one per module)
9. `docs/10-testing.md`, `docs/11-deployment.md`
10. `docs/12-build-phases.md` — the ordered build plan
11. `docs/PROGRESS.md` — you maintain this

## Non‑negotiable rules
1. **Work phase by phase.** Do only the current phase from `docs/12-build-phases.md`. When its acceptance criteria pass, update `docs/PROGRESS.md`, summarize, and **stop for review**. Never start the next phase on your own.
2. **Never invent scope.** If something is not in the docs, do not build it. If a doc is ambiguous or contradictory, write the question in `docs/PROGRESS.md` under "Open questions", pick the safest minimal interpretation, and continue.
3. **All mutations are Next.js Server Actions** (see `docs/06`). No REST route handlers except those the libraries require (Better Auth `/api/auth/[...all]`, cron endpoints, file/PDF/Excel download endpoints).
4. **Every server action and every data query re-checks authentication, permission, and branch scope on the server.** UI hiding is cosmetic only. Middleware/proxy is never the only protection.
5. **Validate every input with Zod** on the server. Share schemas with forms via `@hookform/resolvers/zod`.
6. **Money** is `Prisma.Decimal` (`Decimal(14,2)`), currency ETB. Never use JS floats for money or stock math.
7. **Stock** is stored in **base units** (smallest sellable unit, e.g. tablet) as integers. Stock changes only happen inside a Prisma `$transaction` and always write a `StockMovement` row.
8. **Dates** are stored as UTC `DateTime`. Display through the calendar utility (Ethiopian or Gregorian per user preference). Never hand-format dates in components.
9. **No hard-coded UI strings.** Every user-facing string goes through `next-intl` message files.
10. **Mobile-first, responsive** UI using shadcn/ui + Tailwind. Every page must work at 360px width.
11. **TypeScript strict**, no `any`, no `// @ts-ignore`. Run `pnpm lint`, `pnpm typecheck`, and `pnpm build` before declaring a phase done.
12. **Secrets** only in `.env`; maintain `.env.example` with every variable (no real values). Never commit `.env`.
13. **Verify library APIs against current docs** (Next.js, Better Auth, Prisma, next-safe-action, next-intl, shadcn). Do not rely on memory for APIs that change between versions; if the installed version differs from the docs, follow the installed version and note it in `docs/PROGRESS.md`.
14. **Small, reviewable commits** per task with clear messages (`feat(inventory): ...`).
15. Do not add dependencies not listed in `docs/02-tech-stack.md` without recording the reason in `docs/PROGRESS.md`.

## Definition of done (every phase)
- Acceptance criteria in the phase pass (manually verified and, where listed, tested)
- `pnpm lint && pnpm typecheck && pnpm build` pass
- Permissions enforced server-side for every new action/query
- New strings added to all locale files (en, am, om; Amharic/Oromo may be machine-drafted but must be flagged `TODO-REVIEW` in `docs/PROGRESS.md`)
- Prisma migration created and applied; seed updated if needed
- `docs/PROGRESS.md` updated

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
