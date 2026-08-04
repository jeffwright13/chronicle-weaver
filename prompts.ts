import { GameState, SpanishLevel } from './types.ts';

export { SpanishLevel };

export const STORY_DIRECTIVES: Record<SpanishLevel, string> = {
  [SpanishLevel.BEGINNER]: `Write the story and choices in Spanish suitable for a beginner learner. Use high-frequency present-tense verbs, short sentences, and concrete vocabulary. Avoid subjunctive, conditional, and complex relative clauses.`,
  [SpanishLevel.INTERMEDIATE]: `Write the story and choices in Spanish suitable for an intermediate learner. Use present and past tenses (preterite/imperfect), common idioms, and moderately varied vocabulary. You may use simple future and conditional. Keep sentences mostly short to medium.`,
  [SpanishLevel.ADVANCED]: `Write the story and choices in sophisticated, natural Spanish. Use subjunctive, complex tenses, idioms, and nuanced vocabulary as appropriate to the genre.`,
};

export const CHAT_DIRECTIVES: Record<SpanishLevel, string> = {
  [SpanishLevel.BEGINNER]: `Respond in beginner Spanish: short, simple sentences, high-frequency words, and present tense only.`,
  [SpanishLevel.INTERMEDIATE]: `Respond in intermediate Spanish. Use present, preterite, and imperfect tenses. Keep your reply concise and helpful.`,
  [SpanishLevel.ADVANCED]: `Respond in advanced, natural Spanish. Use subjunctive and complex structures freely, matching the genre tone.`,
};

interface BuildStoryPromptParams {
  genre: string;
  spanishLevel?: SpanishLevel;
  genreStyleHint?: string;
  previousState?: GameState;
  choice?: string;
}

export const buildStoryPrompt = ({
  genre,
  spanishLevel,
  genreStyleHint,
  previousState,
  choice,
}: BuildStoryPromptParams): string => {
  const isContinuation = previousState !== undefined && choice !== undefined;
  const languageDirective = spanishLevel !== undefined
    ? STORY_DIRECTIVES[spanishLevel]
    : 'Write the story and choices in English.';

  const context = isContinuation
    ? `Game State: ${JSON.stringify(previousState)}. Choice: "${choice}". Advance the plot. Maintain the genre, world style, and language consistency.`
    : `Start a new choose-your-own-adventure in the "${genre}" genre. ${genreStyleHint ?? ''}`;

  return `${context}

${languageDirective}

IMPORTANT: Return an engaging, specific scene with vivid details. Do NOT use generic phrases like "The story begins..." Instead, start directly with the action and atmosphere.

Return output as JSON matching the GameState schema with these fields:
- storyText: A compelling scene
- choices: 2-3 specific action choices
- inventory: Array of items (can be empty)
- currentQuest: The current objective
- visualPrompt: Brief description for image generation
- worldStyle: "${genre}" style
- genre: "${genre}"`;
};

export const buildChatSystemInstruction = (gameContext: GameState): string => {
  const languageDirective = gameContext.spanishLevel !== undefined
    ? CHAT_DIRECTIVES[gameContext.spanishLevel]
    : 'Respond in English.';

  return `You are the Chronicler, a wise and helpful sidekick in this infinite adventure game.
The current genre is ${gameContext.genre}. The player's quest is: ${gameContext.currentQuest}.
Their inventory includes: ${(gameContext.inventory || []).join(', ')}.
If the genre is '80s Sci-Fi Horror', speak with 80s slang like 'rad', 'bogus', or 'tubular' occasionally.
${languageDirective}`;
};
