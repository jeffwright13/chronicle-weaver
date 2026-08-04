# Chronicle Weaver — Decision Log

## 2026-08-03 — Adopt Vitest as the test runner

Migrated from Jest to Vitest to match the convention in the rest of `~/coding`.
Jest had duplicate configuration files and several empty test files. Vitest gives
ESM-native behavior and a simpler setup with Vite.

## 2026-08-03 — Centralize prompt construction in `prompts.ts`

Story and chat prompts were inline in `App.tsx` and `aiService.ts`. Moving prompt
construction into a dedicated module makes the prompts easier to unit test and
easier to extend for language-mode features.

## 2026-08-03 — Spanish mode uses a simple three-level scale

CEFR labels are accurate but not friendly for most users. Spanish proficiency is
exposed as Beginner / Intermediate / Advanced. The AI is given concrete grammar
and vocabulary constraints for each level instead of relying on the level label
alone.

## 2026-08-03 — Keep English image-generation prompts

When Spanish mode is enabled, the story and chat are in Spanish, but image
generation prompts remain in English. Image models generally perform better with
English prompts, and the visual style should match the genre regardless of the
story language.
