/**
 * The scales by kind (pure). Ids only: a turn keeps the id, so it survives a language switch; the two ends of each scale
 * are in `content/<locale>.ts`, the first end where the reading direction begins.
 */
export const SCALES = {
  /** Things to see, touch and taste: also for children. */
  easy: [
    'cold-hot', 'quiet-loud', 'small-big', 'light-heavy', 'slow-fast', 'soft-hard', 'sour-sweet', 'dry-wet',
    'boring-exciting', 'harmless-scary', 'smell', 'cheap-expensive', 'rare-common', 'draw', 'inside-outside', 'smooth-rough',
    'old-new', 'day-night', 'fragile-sturdy', 'taste', 'sad-funny', 'tame-wild', 'clean-dirty', 'dark-bright',
    'winter-summer', 'useless-useful', 'easy-difficult', 'prickly-cuddly', 'pet', 'sleepy-awake', 'duration', 'age-group'
  ],
  /** Everyday life, where everybody has a view. */
  views: [
    'gift', 'rated', 'time', 'annoying', 'embarrassing', 'breakfast-dinner', 'snack-feast', 'talent-practice',
    'everyday-special', 'romantic', 'relaxing-stressful', 'old-fashioned', 'alone-together', 'habit', 'head-heart', 'luck-skill',
    'luxury-necessity', 'explain', 'tidy-chaotic', 'polite-rude', 'forgotten', 'sensible-crazy', 'cosy', 'work-play',
    'junk-art', 'topic', 'plan', 'workday-holiday'
  ],
  /** Nobody can know; everybody can argue. */
  odd: [
    'island', 'hat', 'superpower', 'cat', 'boat-name', 'excuse', 'wedding', 'pocket', 'ghost', 'pirate', 'aliens', 'museum',
    'pizza', 'weekday', 'ringtone', 'knight', 'get-up', 'hiding-place', 'dragon', 'dance', 'library', 'grandma', 'snowman', 'robot'
  ]
} as const;

export const KINDS = ['easy', 'views', 'odd'] as const;
export type Kind = (typeof KINDS)[number];
export type ScaleId = (typeof SCALES)[Kind][number];
/** What the set-up offers: every kind together or one of them. */
export const CHOICES = ['all', ...KINDS] as const;
export type Choice = (typeof CHOICES)[number];

export const ALL_SCALES: readonly ScaleId[] = KINDS.flatMap((kind) => [...SCALES[kind]]);
export const scalesOf = (choice: Choice): readonly ScaleId[] => (choice === 'all' ? ALL_SCALES : SCALES[choice]);

/** The two ends of every scale in one language, first the one where reading begins. */
export type LocaleContent = Readonly<Record<ScaleId, readonly [string, string]>>;
