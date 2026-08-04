# Chronicle Weaver — Project Context

This file extends `~/coding/CLAUDE.md`. See that file for universal git, TDD, and style rules.

## Stack

- React 19 + Vite 6 + TypeScript 5
- Tailwind CSS loaded from CDN in `index.html`
- Unit tests with Vitest + `@testing-library/react` + jsdom
- AI story/image generation: Gemini, OpenAI, Claude (API keys entered at runtime and stored in `localStorage`)
- All logic is client-side; no backend

## Entry Points

- `index.html` loads `/index.tsx`, which mounts `App.tsx`
- `aiService.ts` is the single AI service entry point
- `geminiService.ts` is dead/deprecated and slated for removal

## Conventions

- Tests live under `tests/` at the repo root
- Type definitions live in `types.ts`
- Prompt construction is centralized in `prompts.ts`
- Use `const` over `let`; avoid `any`; prefer named functions for logic
- Do not commit API keys, `.env`, `dist/`, or `node_modules/`

## Commands

- `npm run dev` — start the Vite dev server
- `npm run build` — production build
- `npm test` — run the Vitest suite once
- `npm run test:watch` — run Vitest in watch mode
