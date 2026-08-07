import { GameState, ProficiencyLevel, PropState, RenderCharacter, RenderProp, RenderSpecification, VisualBible } from './types.ts';

export { ProficiencyLevel };

export const EIGHTIES_VHS_STYLE =
  '8-bit pixel art, Atari 2600 aesthetic, grainy CRT monitor effect, retro 1980s VHS quality';

export const STYLE_PROMPTS: Record<string, string> = {
  'High Fantasy': 'high fantasy oil painting, epic lighting, rich color palette, dramatic shadows',
  'Fantasy': 'high fantasy oil painting, epic lighting, rich color palette, dramatic shadows',
  'Cyberpunk': 'neon-lit cyberpunk cityscape, rain-slicked streets, holograms and glowing signs',
  'Steampunk': 'steampunk world of brass gears, clockwork, steam pipes, leather straps, goggles, airships, warm amber and copper lighting, industrial fantastical machinery',
  '80s Sci-Fi Horror': EIGHTIES_VHS_STYLE,
};

export const getImageStylePrompt = (style: string): string =>
  STYLE_PROMPTS[style] ?? `Cinematic ${style} illustration`;

const PROP_STATE_PHRASE: Record<PropState, string> = {
  held_left: 'held in the left hand',
  held_right: 'held in the right hand',
  worn: 'worn',
  visible_nearby: 'visible nearby',
  inventory_not_visible: 'not visible in this frame',
};

const WORN_KEYWORDS = [
  'cloak', 'armor', 'armour', 'tunic', 'robe', 'jacket', 'coat', 'shirt',
  'pants', 'trousers', 'boots', 'shoes', 'gloves', 'hat', 'helmet', 'scarf',
  'belt', 'amulet', 'ring', 'necklace', 'bracelet', 'crown'
];

const WORN_REGEX = new RegExp(`\\b(?:${WORN_KEYWORDS.join('|')})\\b`, 'i');

const isWornItem = (name: string): boolean =>
  WORN_REGEX.test(name);

const getPropDisplayName = (prop: RenderProp, visualBible?: VisualBible): string =>
  visualBible?.props?.[prop.name] ?? prop.name;

const getOutfitDisplayName = (wardrobe: string, visualBible?: VisualBible): string =>
  visualBible?.outfits?.[wardrobe] ?? wardrobe;

const getCameraDescription = (camera: NonNullable<RenderSpecification['camera']>): string =>
  [camera.shot, camera.angle, camera.lens_feel, camera.axis]
    .filter(Boolean)
    .join(', ');

const getCharacterIdentity = (char: RenderCharacter): string => {
  const identity = [char.id, char.name, char.description]
    .filter((v, i, a) => v && a.indexOf(v) === i)
    .join(' — ');
  const details = [char.position, char.expression, char.pose, char.gaze]
    .filter(Boolean)
    .join(', ');
  const hands = [
    char.left_hand && `left hand: ${char.left_hand}`,
    char.right_hand && `right hand: ${char.right_hand}`
  ].filter(Boolean).join('; ');
  return [identity, details, hands].filter(Boolean).join('; ');
};

export const resolveRenderProps = (state: GameState): RenderProp[] => {
  const { renderSpecification, inventory } = state;
  const explicit = renderSpecification?.props ?? [];
  const byName = new Map(explicit.map(p => [p.name.toLowerCase(), p]));
  const resolved: RenderProp[] = [...explicit];
  for (const item of inventory ?? []) {
    if (byName.has(item.toLowerCase())) continue;
    resolved.push({
      name: item,
      state: isWornItem(item) ? 'worn' : 'inventory_not_visible'
    });
  }
  return resolved;
};

export const buildSceneDescription = (state: GameState, previousDescription?: string): string => {
  const { renderSpecification, visualBible, protagonistVisualDescription } = state;
  if (!renderSpecification) {
    return '';
  }

  const sections: string[] = [];

  const protagonist = visualBible?.protagonist ?? protagonistVisualDescription;
  if (protagonist) {
    const characterLines = (renderSpecification.characters ?? [])
      .map(getCharacterIdentity)
      .filter(Boolean);
    const identityText = characterLines.length
      ? `Protagonist: ${protagonist}\nAlso present: ${characterLines.join('; ')}`
      : `Protagonist: ${protagonist}`;
    sections.push(`IDENTITY REFERENCES\n${identityText}\nPreserve the exact identity, facial features, body proportions, and distinctive visual anchors described above. Do not alter age, face, hairstyle, or silhouette.`);
  }

  const resolvedProps = resolveRenderProps(state);
  const wardrobeProps = resolvedProps.filter(p => p.state === 'worn');
  const currentWardrobe = renderSpecification.wardrobe
    ? getOutfitDisplayName(renderSpecification.wardrobe, visualBible)
    : undefined;
  if (currentWardrobe || wardrobeProps.length) {
    const items: string[] = [];
    if (currentWardrobe) items.push(currentWardrobe);
    for (const prop of wardrobeProps) {
      const display = getPropDisplayName(prop, visualBible);
      if (!items.some(item => item.toLowerCase() === display.toLowerCase())) {
        items.push(display);
      }
    }
    sections.push(`CURRENT WARDROBE\nThe current outfit and worn items: ${items.join(', ')}. Do not add, remove, recolor, or redesign any clothing, armor, jewelry, or worn object.`);
  }

  const objectProps = resolvedProps.filter(p => p.state !== 'worn' && p.state !== 'inventory_not_visible');
  if (objectProps.length) {
    const objectLines = objectProps.map(p => {
      const phrase = PROP_STATE_PHRASE[p.state] ?? p.state;
      return `${getPropDisplayName(p, visualBible)}, ${phrase}`;
    }).join('; ');
    sections.push(`OBJECT CONTINUITY\nVisible props and their state: ${objectLines}. Preserve the exact design, handedness, and placement of each object.`);
  }

  const location = visualBible?.locations?.[renderSpecification.location] ?? renderSpecification.location;
  const locationDetails = [location, renderSpecification.time, renderSpecification.weather]
    .filter(Boolean)
    .join('. ');
  if (location) {
    sections.push(`LOCATION CONTINUITY\nUse this as the same physical place: ${locationDetails}. Keep the established layout, architecture, furniture, lighting, and atmosphere intact.`);
  }

  if (renderSpecification.mood) {
    sections.push(`MOOD\n${renderSpecification.mood}`);
  }

  if (previousDescription) {
    sections.push(`PREVIOUS BEAT\nThe supplied scene is the moment immediately before this one.\n\n${previousDescription}`);
  }

  if (renderSpecification.changes?.length) {
    const changesList = renderSpecification.changes.map(c => `- ${c}`).join('\n');
    sections.push(`CHANGES FOR THIS BEAT\n${changesList}`);
  }

  if (renderSpecification.camera) {
    sections.push(`CAMERA\n${getCameraDescription(renderSpecification.camera)}. Maintain the same screen direction and spatial relationship to the previous beat unless the story explicitly moves to a new viewpoint. When characters are in dialogue, combat, or a dramatic interaction, place the camera so their faces and expressions are visible; avoid having both characters turned away from the camera unless the story explicitly describes a rear view.`);
  }

  return sections.join('\n\n');
};

export const buildImagePrompt = (state: GameState, previousState?: GameState): string => {
  const { renderSpecification, visualBible, protagonistVisualDescription, visualPrompt } = state;
  if (!renderSpecification) {
    return visualPrompt;
  }

  const previousDescription = previousState ? buildSceneDescription(previousState) : undefined;
  const description = buildSceneDescription(state, previousDescription);

  const resolvedProps = resolveRenderProps(state);
  const wardrobeProps = resolvedProps.filter(p => p.state === 'worn');
  const location = visualBible?.locations?.[renderSpecification.location] ?? renderSpecification.location;
  const protagonist = visualBible?.protagonist ?? protagonistVisualDescription;

  const anchors = [
    protagonist,
    ...wardrobeProps.map(p => getPropDisplayName(p, visualBible)),
    location,
    'art style and genre'
  ].filter(Boolean);

  return [
    'TASK\nCreate the next illustrated story beat.',
    description,
    `DO NOT CHANGE\n${anchors.join(', ')}. Do not change the established lighting direction, color palette, or rendering style.`
  ].join('\n\n');
};

export const validateVisualPrompt = (state: GameState): string[] => {
  const { visualPrompt, renderSpecification, visualBible, protagonistVisualDescription } = state;
  if (!visualPrompt || !renderSpecification) {
    return [];
  }

  const warnings: string[] = [];
  const target = visualPrompt.toLowerCase();

  const check = (label: string, term: string) => {
    if (term && !target.includes(term.toLowerCase())) {
      warnings.push(`${label} missing from visualPrompt: ${term}`);
    }
  };

  const protagonist = visualBible?.protagonist ?? protagonistVisualDescription;
  if (protagonist) {
    check('Protagonist', protagonist);
  }

  for (const char of renderSpecification.characters ?? []) {
    const name = char.name;
    const desc = char.description;
    if (name && desc) {
      const namePresent = target.includes(name.toLowerCase());
      const descPresent = target.includes(desc.toLowerCase());
      if (!namePresent && !descPresent) {
        warnings.push(`Character missing from visualPrompt: ${name} / ${desc}`);
      }
    } else if (name || desc) {
      check('Character', name || desc);
    }
  }

  for (const prop of resolveRenderProps(state)) {
    if (prop.state === 'inventory_not_visible') continue;
    const display = getPropDisplayName(prop, visualBible);
    const namePresent = target.includes(prop.name.toLowerCase());
    const displayPresent = display !== prop.name && target.includes(display.toLowerCase());
    if (!namePresent && !displayPresent) {
      warnings.push(`Prop missing from visualPrompt: ${prop.name}`);
    }
  }

  if (renderSpecification.location) {
    check('Location', renderSpecification.location);
  }

  return warnings;
};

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

const getTenseDirective = (genre: string): string => {
  const g = genre.toLowerCase();
  if (g.includes('fantasy')) {
    return 'Narrate the story in third-person PAST TENSE, like a traditional novel. Do not switch into present tense.';
  }
  return 'Narrate the story in third-person PRESENT TENSE, as if the action is unfolding right now, unless the scene explicitly calls for a different tense. Do not switch into past tense.';
};

const getStoryDirective = (targetLanguage: string, proficiency: ProficiencyLevel): string => {
  const tier = getTier(proficiency);
  if (!tier) {
    return `Write the story and choices in ${targetLanguage}.`;
  }
  return tier.storyDirective.replace(/the target language/g, targetLanguage);
};

const getChatDirective = (targetLanguage: string, proficiency: ProficiencyLevel): string => {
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
  const directives = [languageDirective];
  if (proficiency === ProficiencyLevel.INTERMEDIATE || proficiency === ProficiencyLevel.ADVANCED) {
    directives.push(getTenseDirective(genre));
  }

  const context = isContinuation
    ? `Game State: ${JSON.stringify(previousState)}. Choice: "${choice}". Advance the plot. Maintain the genre, world style, language, and visual continuity. Carry the visualBible forward completely: every existing location, prop, character, and outfit entry must remain present unchanged; only append brand-new entries. Update the renderSpecification for the new beat. The new visualPrompt must be a faithful English summary of the new storyText, including the same characters and objects, and should not contradict the previous scene unless the plot has moved on. Keep the protagonistVisualDescription and recurringCharacters consistent unless the story explicitly changes a character's appearance.`
    : `Start a new choose-your-own-adventure in the "${genre}" genre. ${genreStyleHint ?? ''}`;

  return `${context}

${directives.join('\n\n')}

IMPORTANT: Return an engaging, specific scene with vivid details. Do NOT use generic phrases like "The story begins..." Instead, start directly with the action and atmosphere.

Return output as JSON matching the GameState schema with these fields:
- storyText: A compelling scene
- choices: 2-3 specific action choices as plain text strings (not objects, not labels)
- inventory: Array of item names as plain text strings (can be empty)
- currentQuest: The current objective
- visualPrompt: Brief, factual description of the exact scene shown in storyText, written in English even if the story is in another language. It must include the same characters, objects, and setting as the story, and must not introduce any details that are not in storyText. Do NOT include style adjectives (such as oil painting, neon, pixel art, 8-bit); the image generator will apply the appropriate style separately.
- protagonistVisualDescription: Short, consistent visual description of the protagonist (appearance, clothing, distinctive features). Carry this forward unchanged unless the story explicitly alters the protagonist's look.
- recurringCharacters: Array of short visual descriptions for any other characters present in this scene.
- visualBible: A canonical catalog with these keys: protagonist (string, focus on face/body identity and distinctive visual anchors; clothing should go in outfits or renderSpecification.wardrobe), recurringCharacters (object mapping names to descriptions), locations (object mapping names to descriptions), props (object mapping names to descriptions), outfits (optional, object mapping outfit ids to descriptions). This catalog is cumulative: carry every existing key forward unchanged, and only add new keys when the story introduces a brand-new character, location, prop, or outfit. Never remove, rename, or omit an existing key.
- renderSpecification: A structured description of this beat's image with these keys:
  - location (canonical name)
  - time (optional, e.g. late afternoon)
  - weather (optional, e.g. light rain)
  - camera (optional object with shot, angle, lens_feel, axis)
  - wardrobe (optional, current outfit id or description)
  - characters (array of {id, name, description, position, pose, expression, gaze, left_hand, right_hand})
  - props (array of {name, state: one of held_left, held_right, worn, visible_nearby, inventory_not_visible})
  - visible_objects (optional array of prop names that should appear in the frame)
  - changes (array of strings describing what changed since the previous beat)
  - mood (optional)
  Use the visualBible descriptions to keep the scene consistent. Track left_hand and right_hand explicitly to avoid handedness drift.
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
