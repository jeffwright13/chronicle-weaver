# Devin Rules — Chronicle Weaver

These rules mirror `~/coding/CLAUDE.md` (global) and `~/coding/chronicle-weaver/CLAUDE.md` (project). They are always-on instructions for working in this repo.

## Project

- React 19 + Vite 6 + TypeScript 5; Tailwind CSS from CDN in `index.html`.
- Unit tests with Vitest + `@testing-library/react` + jsdom; all tests live in `tests/`.
- AI providers: Gemini, OpenAI, Claude; API keys are entered at runtime and stored in `localStorage` — never commit them.
- Client-side only; no backend.
- Entry points: `index.html` → `index.tsx` → `App.tsx`; `aiService.ts` is the single AI service entry point.
- `prompts.ts` owns all prompt construction; `types.ts` owns all type definitions.
- Prefer `const` over `let`; avoid `any`; prefer named functions for logic.
- Do not commit API keys, `.env`, `dist/`, or `node_modules/`.

## Git Workflow

- `main` is always stable. Never commit directly to `main`.
- All work happens on `feature/<short-description>` or `fix/<short-description>` branches.
- Do not use `git add -A` or `git add .`; stage files by name or with `git add -p`.
- Commit early and often; keep commits small and focused.
- Commit messages: imperative mood, present tense. Good: `Add turn counter to GameState`. Bad: `Added stuff`, `WIP`.
- Run the full test suite (`npm test`) before every commit and show the actual output.
- Push the feature branch and open a PR; do not merge your own PR without review.

## Test-Driven Development

- Write the failing test before the implementation.
- Red → Green → Refactor.
- Every non-trivial function should have at least one test.
- Edge cases and failure modes are first-class test citizens.
- Run `npm test` after every implementation change; do not declare a task done until tests pass.

## Documentation as Part of the Change

- Update `docs/DECISIONS.md` for any non-obvious architectural or design decision.
- Update `docs/SPEC.md` or `docs/PLAN.md` if the change affects the living design.
- Bundle doc updates into the same commit as the code, not a later follow-up.

## Commands

- `npm run dev` — start the Vite dev server
- `npm run build` — production build
- `npm test` — run the Vitest suite once
- `npm run test:watch` — run Vitest in watch mode

## Working Style

- Read existing code before writing new code; don't assume structure.
- Prefer small, verifiable steps over large one-shot rewrites.
- If a task touches more than ~3 files, propose a plan first and wait for approval before implementing.
- Ask before deleting or significantly restructuring existing files.
