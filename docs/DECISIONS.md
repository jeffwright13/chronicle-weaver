# Chronicle Weaver — Decision Log

## 2026-08-03 — Adopt Vitest as the test runner

Migrated from Jest to Vitest to match the convention in the rest of `~/coding`.
Jest had duplicate configuration files and several empty test files. Vitest gives
ESM-native behavior and a simpler setup with Vite.

## 2026-08-03 — Centralize prompt construction in `prompts.ts`

Story and chat prompts were inline in `App.tsx` and `aiService.ts`. Moving prompt
construction into a dedicated module makes the prompts easier to unit test and
easier to extend for language-mode features.

## 2026-08-03 — Generalize from Spanish to any target language

CEFR labels are accurate but not friendly for most users, and there is no reason
to hard-code Spanish. The UI now exposes a target-language dropdown and a
proficiency tier. The AI is given concrete grammar and vocabulary constraints for
the selected language and level rather than relying on the label alone.

## 2026-08-03 — Use a four-tier proficiency scale

The initial three-tier scale (Beginner / Intermediate / Advanced) was expanded to
four tiers with the addition of Superbeginner. This matches Dreaming Spanish /
Dreaming French and gives a better entry point for learners without jumping to
the full CEFR scale.

## 2026-08-03 — Keep English image-generation prompts

When a non-English target language is selected, the story and chat are in that
language, but image generation prompts remain in English. Image models generally
perform better with English prompts, and the visual style should match the genre
regardless of the story language.

## 2026-08-03 — Keep base64 images out of autosave

OpenAI gpt-image-1 returns images as base64 strings. Storing those in autosave
copied to localStorage quickly exceeds the browser's quota and crashes the app.
Autosaves now strip the image data from `history` and keep only the textual game
state. Manual save slots already handle quota overflow by purging images; the
autosave path now takes a lighter approach and logs a warning on overflow rather
than throwing.

## 2026-08-04 — Treat image generation as rendering from a visual bible

The ChatGPT "Creating Comic Continuity" transcript confirmed that a text-to-image
model is a renderer, not a world-state database. To stop visual drift, the app
must own a structured `VisualBible` (canonical character/object/location
references) and a per-beat `RenderSpecification`, then compile the image prompt
from both. The previous image is only situational context, never the source of
truth.

## 2026-08-04 — Compile image prompts from VisualBible and RenderSpecification

The first implementation slice adds `VisualBible` and `RenderSpecification` to
`GameState`, instructs the story LLM to emit both in every beat, and compiles the
final image prompt in `buildImagePrompt` from canonical descriptions plus the
current beat's props, characters, location, camera, mood, and changes. Props
tracked by the `RenderSpecification` include handedness and visibility.

## 2026-08-04 — Add a lightweight visual-continuity validator

Before the image is generated, `validateVisualPrompt` checks the LLM-generated
`visualPrompt` against the `RenderSpecification` and `VisualBible`. It reports
which protagonist, characters, visible props, and location are missing from the
summary. This is a smoke test, not a hard guard, and provides early feedback on
prompt/spec drift.

## 2026-08-04 — Resolve wardrobe and equipment from inventory

`resolveRenderProps` maps `GameState.inventory` through the `VisualBible` prop
catalog to produce a complete list of `RenderProp` records for each beat. Wearable
items (cloaks, armor, rings, etc.) are marked as `worn`; everything else defaults
to `inventory_not_visible` unless the story explicitly places it in a hand or
nearby. `buildImagePrompt` separates these into a `Wardrobe:` line and a `Props:`
line, and `validateVisualPrompt` checks the resolved set against the
`visualPrompt`.

## 2026-08-04 — Gemini schema support is best-effort

The Gemini SDK's `Schema` type does not support `additionalProperties`, so
`VisualBible`'s `Record<string, string>` maps cannot be fully constrained. We
constrain `RenderSpecification` with a nested schema and coerce `VisualBible` in
`normalizeGameState`. Live Gemini testing has not been done for these fields;
support is expected to work but is officially untested.

## 2026-08-04 — Unblur story text while images generate

Image generation takes several seconds, but the story text is already readable
as soon as the LLM returns. We now set `loading` to false once the new
`GameState` is received and only keep `imageLoading` true while the image is
rendering. The choice buttons remain visible but disabled during `imageLoading`,
so users can read the beat while they wait.

## 2026-08-04 — Include previous-beat image prompt as context

`buildImagePrompt` now accepts an optional previous `GameState`. When present, the
compiled prompt for the previous beat is prepended as `Previous scene: ...`. This
gives the image model a textual memory of the last frame without requiring extra
storage or API calls.

## 2026-08-04 — Sectioned image prompts from a richer RenderSpecification

To get closer to a true continuity workflow without the cost of reference images,
we expanded `RenderSpecification` with `time`, `weather`, `camera` (shot, angle,
lens_feel, axis), `wardrobe`, `visible_objects`, and per-character fields
(`id`, `position`, `expression`, `gaze`, `left_hand`, `right_hand`). The story
prompt now asks the narrative LLM to emit this structured data. `buildImagePrompt`
compiles it into a sectioned, constraint-heavy prompt with headers such as
`IDENTITY REFERENCES`, `CURRENT WARDROBE`, `OBJECT CONTINUITY`, `LOCATION
CONTINUITY`, `PREVIOUS BEAT`, `CHANGES FOR THIS BEAT`, `CAMERA`, and `DO NOT
CHANGE`. The goal is to give the image model more exact constraints in text form
before we move on to actual image references, inpainting, or compositing.

We also added `VisualBible.outfits` so the protagonist's identity and current
wardrobe can be managed as separate canonical records, supporting the
identity-vs-wardrobe separation that ChatGPT recommended.

## 2026-08-05 — Add opt-in real-LLM inter-beat continuity integration test

Added `tests/integration/story-continuity.test.ts`, an integration test that calls
a real LLM and checks for inter-beat drift across a matrix of languages,
proficiencies, and randomly chosen genres. It is opt-in: it only runs when both
a provider key (`OPENAI_API_KEY`, `GEMINI_API_KEY`, or `CLAUDE_API_KEY`/
`ANTHROPIC_API_KEY`) *and* the explicit flag `RUN_CONTINUITY_INTEGRATION_TEST=1`
are set, so a stray env var does not trigger billed calls during `npm test`.

Key design choices:

- **Per-combo seedable RNG:** `CONTINUITY_TEST_SEED` is the suite seed. Each
  `(language, proficiency)` combo gets its own `comboSeed = suiteSeed + comboIndex`,
  so a single failing combo can be isolated and reproduced with `-t "English / intermediate"`.
- **Random genre and path:** Both are chosen with the per-combo seeded RNG to
  avoid path-order and genre bias.
- **Node environment with a localStorage polyfill:** The test runs under
  `// @vitest-environment node` so it has real `fetch`; it supplies a minimal
  `localStorage` shim for `aiService.ts`.
- **Checks:** repeated n-grams, visualBible regressions (locations, props,
  characters, outfits are hard-fail; protagonist rewording is a soft warning), quest
  cycling, inventory drops without explanation, language markers, and
  proficiency-appropriate sentence length.
- **Result logging:** Each combo is logged as a JSON line to `test-results/`
  (gitignored) and the console.

## 2026-08-07 — Fix per-combo seed closure bug in the continuity integration test

The per-combo seed introduced above didn't actually vary per combo: `comboIndex`
was a `let` mutated after each `it()` call and read inside that test's async
callback, but Vitest registers all `it()` blocks synchronously before running
any of them, so by the time a callback ran, `comboIndex` had already reached
its final post-loop value for every combo. All 8 combos silently got the same
`comboSeed`, and therefore the same genre and choice path — the opposite of
the "random genre and path... to avoid path-order and genre bias" goal. Fixed
by capturing `comboIndex` into a `const` inside the registration loop, before
calling `it()`, so each callback closes over its own snapshot.

Run with `npm run test:integration`.

## 2026-08-07 — Fix visualBible continuity between beats

`visualBible` was being treated as a per-beat snapshot rather than a cumulative
catalog. `coerceVisualBible` replaced entire categories (`locations`, `props`,
etc.) when the LLM returned only the current scene's entries, dropping
previously established locations like `River Nimbra` and props like `fishing net`.

Fixed three ways:

1. `coerceVisualBible` now deep-merges within each category, so old entries are
   preserved and new entries are added without losing the catalog.
2. `buildStoryPrompt` explicitly instructs the LLM to carry every existing
   `visualBible` key forward and only add new ones.
3. The continuity integration test now checks the raw LLM `visualBible` output
   (before the merge safety net) to ensure the prompt is being followed.

## 2026-08-07 — Load API keys from environment variables

The app only read API keys from `localStorage`, so keys set in `.env` or shell
were ignored unless pasted into the UI. This made local development and CI
unnecessarily frictionful.

`getStoredApiKey` now falls back to a build-injected `__APP_ENV__` object when
`localStorage` is empty. `vite.config.ts` wires plain names (`OPENAI_API_KEY`,
`GEMINI_API_KEY`, `CLAUDE_API_KEY`, `ANTHROPIC_API_KEY`) into `__APP_ENV__`;
`VITE_` prefixed names are also accepted at build time and normalized to the
plain names. In production builds, the env values are explicitly blanked, so live
API keys are never baked into the static bundle. `localStorage` still takes
precedence when the user enters a key in the UI.
