# Chronicle Weaver — Brief

## What

A browser-based, AI-driven choose-your-own-adventure game. The player selects a
genre (High Fantasy, Cyberpunk, 80s Sci-Fi Horror, Steampunk, or a custom world),
then advances the story by choosing from generated options. Each beat is paired
with a generated image.

## Why

To provide a short-to-medium, immersive, replayable storytelling experience where
the AI is the game master and the visuals are generated on demand.

## For whom

Solo players who want a self-contained, prompt-driven adventure without install or
backend setup.

## Hard constraints

- Pure client-side: no server, no database, no accounts
- API keys for AI providers are entered by the user and stored locally
- Save games live in `localStorage`
- Must be servable as a static Vite build
