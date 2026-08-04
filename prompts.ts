import { GameState, ProficiencyLevel } from './types.ts';

export { ProficiencyLevel };

export const EIGHTIES_VHS_STYLE =
  '8-bit pixel art, Atari 2600 aesthetic, grainy CRT monitor effect, retro 1980s VHS quality';

export const STYLE_PROMPTS: Record<string, string> = {
  'High Fantasy': 'high fantasy oil painting, epic lighting, rich color palette, dramatic shadows',
  'Fantasy': 'high fantasy oil painting, epic lighting, rich color palette, dramatic shadows',
  'Cyberpunk': 'neon-lit cyberpunk cityscape, rain-slicked streets, holograms and glowing signs',
  'Steampunk': 'Victorian steampunk world with brass gears, leather, goggles, and warm amber lighting',
  '80s Sci-Fi Horror': EIGHTIES_VHS_STYLE,
};

export const getImageStylePrompt = (style: string): string =>
  STYLE_PROMPTS[style] ?? `Cinematic ${style} illustration`;

export const SUPPORTED_LANGUAGES = [
  'English',
  'Spanish',
  'French',
  'German',
  'Italian',
  'Portuguese',
  'Dutch',
  'Russian',
  'Japanese',
  'Chinese',
  'Korean',
  'Arabic',
  'Hindi',
];

export interface ProficiencyTier {
  level: ProficiencyLevel;
  label: string;
  storyDirective: string;
  chatDirective: string;
}

export const PROFICIENCY_TIERS: ProficiencyTier[] = [
  {
    level: ProficiencyLevel.SUPERBEGINNER,
    label: 'Superbeginner',
    storyDirective: `Write the story and choices in the target language for a superbeginner learner. Use only the most common words, very short sentences, and simple present-tense statements. Avoid idioms, subjunctive, conditional, past tenses, and complex clauses.`,
    chatDirective: `Respond in the target language for a superbeginner learner. Use extremely short, simple sentences and the most common, concrete words.`,
  },
  {
    level: ProficiencyLevel.BEGINNER,
    label: 'Beginner',
    storyDirective: `Write the story and choices in the target language for a beginner learner. Use high-frequency present-tense verbs, short sentences, and concrete vocabulary. Avoid subjunctive, conditional, and complex relative clauses.`,
    chatDirective: `Respond in the target language for a beginner learner. Keep responses short, use high-frequency words, and stick mostly to the present tense.`,
  },
  {
    level: ProficiencyLevel.INTERMEDIATE,
    label: 'Intermediate',
    storyDirective: `Write the story and choices in the target language for an intermediate learner. Use present and past tenses, common idioms, and moderately varied vocabulary. You may use simple future and conditional. Keep sentences mostly short to medium.`,
    chatDirective: `Respond in the target language for an intermediate learner. Use present, past, and simple future tenses. Keep the reply concise and helpful.`,
  },
  {
    level: ProficiencyLevel.ADVANCED,
    label: 'Advanced',
    storyDirective: `Write the story and choices in the target language for an advanced learner. Use sophisticated, natural grammar including subjunctive, complex tenses, idioms, and nuanced vocabulary as appropriate to the genre.`,
    chatDirective: `Respond in the target language for an advanced learner. Use natural, complex grammar and vocabulary matching the genre tone.`,
  },
];

const getTier = (proficiency: ProficiencyLevel): ProficiencyTier | undefined =>
  PROFICIENCY_TIERS.find(tier => tier.level === proficiency);

const getStoryDirective = (targetLanguage: string, proficiency: ProficiencyLevel): string => {
  if (targetLanguage === 'English') {
    return 'Write the story and choices in English.';
  }
  const tier = getTier(proficiency);
  if (!tier) {
    return `Write the story and choices in ${targetLanguage}.`;
  }
  return tier.storyDirective.replace(/the target language/g, targetLanguage);
};

const getChatDirective = (targetLanguage: string, proficiency: ProficiencyLevel): string => {
  if (targetLanguage === 'English') {
    return 'Respond in English.';
  }
  const tier = getTier(proficiency);
  if (!tier) {
    return `Respond in ${targetLanguage}.`;
  }
  return tier.chatDirective.replace(/the target language/g, targetLanguage);
};

interface BuildStoryPromptParams {
  genre: string;
  targetLanguage: string;
  proficiency: ProficiencyLevel;
  genreStyleHint?: string;
  previousState?: GameState;
  choice?: string;
}

export const buildStoryPrompt = ({
  genre,
  targetLanguage,
  proficiency,
  genreStyleHint,
  previousState,
  choice,
}: BuildStoryPromptParams): string => {
  const isContinuation = previousState !== undefined && choice !== undefined;
  const languageDirective = getStoryDirective(targetLanguage, proficiency);

  const context = isContinuation
    ? `Game State: ${JSON.stringify(previousState)}. Choice: "${choice}". Advance the plot. Maintain the genre, world style, language, and visual continuity. The new visualPrompt must be a faithful English summary of the new storyText, including the same characters and objects, and should not contradict the previous scene unless the plot has moved on. Keep the protagonistVisualDescription and recurringCharacters consistent unless the story explicitly changes a character's appearance.`
    : `Start a new choose-your-own-adventure in the "${genre}" genre. ${genreStyleHint ?? ''}`;

  return `${context}

${languageDirective}

IMPORTANT: Return an engaging, specific scene with vivid details. Do NOT use generic phrases like "The story begins..." Instead, start directly with the action and atmosphere.

Return output as JSON matching the GameState schema with these fields:
- storyText: A compelling scene
- choices: 2-3 specific action choices as plain text strings (not objects, not labels)
- inventory: Array of item names as plain text strings (can be empty)
- currentQuest: The current objective
- visualPrompt: Brief, factual description of the exact scene shown in storyText, written in English even if the story is in another language. It must include the same characters, objects, and setting as the story, and must not introduce any details that are not in storyText. Do NOT include style adjectives (such as oil painting, neon, pixel art, 8-bit); the image generator will apply the appropriate style separately.
- protagonistVisualDescription: Short, consistent visual description of the protagonist (appearance, clothing, distinctive features). Carry this forward unchanged unless the story explicitly alters the protagonist's look.
- recurringCharacters: Array of short visual descriptions for any other characters present in this scene.
- worldStyle: "${genre}"
- genre: "${genre}"`;
};

export const buildChatSystemInstruction = (gameContext: GameState): string => {
  const languageDirective = getChatDirective(gameContext.targetLanguage, gameContext.proficiency);

  return `You are the Chronicler, a wise and helpful sidekick in this infinite adventure game.
The current genre is ${gameContext.genre}. The player's quest is: ${gameContext.currentQuest}.
Their inventory includes: ${(gameContext.inventory || []).join(', ')}.
If the genre is '80s Sci-Fi Horror', speak with 80s slang like 'rad', 'bogus', or 'tubular' occasionally.
${languageDirective}`;
};
