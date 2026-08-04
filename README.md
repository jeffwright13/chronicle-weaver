<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Chronicle Weaver

An AI-powered, infinite choose-your-own-adventure game. Pick a genre, make
choices, and the story keeps going with generated images and a helpful
sidekick called the Chronicler.

## Features

- **Infinite branching stories** — every choice advances the scene and spawns
  new options
- **AI provider switching** — use Gemini, OpenAI, or Claude for story and image
  generation
- **Generated scene images** — each beat gets a matching image (can be disabled
  for text-only mode)
- **Saves and autosaves** — manual save slots and per-session autosaves
  persisted to `localStorage`
- **Target-language mode** — play in any supported language with one of four
  proficiency tiers (Superbeginner, Beginner, Intermediate, Advanced)
- **80s Sci-Fi Horror theme** — dedicated pixel-art/CRT style and UI chrome for
  retro-horror runs
- **Chronicler chat** — ask the in-world sidekick questions about the story

## Run locally

**Prerequisites:** Node.js

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the dev server:
   ```bash
   npm run dev
   ```
3. Open `http://localhost:3000`
4. Click **API KEYS** in the UI to configure your provider keys. Keys are
   stored in the browser's `localStorage`.

## Test and build

```bash
npm test         # run the Vitest suite
npm run build    # create a production build
npm run preview  # serve the built app
```

## Project docs

- `docs/BRIEF.md` — what, why, and constraints
- `docs/SPEC.md` — current feature design and known issues
- `docs/DECISIONS.md` — architectural decision log
- `docs/PLAN.md` — roadmap and planned improvements

## Tech stack

- React + TypeScript
- Vite
- Tailwind CSS
- Vitest
