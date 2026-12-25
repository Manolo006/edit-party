import { STUDIO_CATEGORIES } from './data/studioPack.js';
import { POP_CULTURE_CATEGORIES } from './data/popCulture.js';
import { GENERAL_KNOWLEDGE_CATEGORIES } from './data/generalKnowledge.js';
import { DAILY_LIFE_CATEGORIES } from './data/dailyLife.js';
import { EXTRA_CATEGORIES } from './data/extraCategories.js';
import { MEGA_POP_CATEGORIES } from './data/megaPopPack.js';
import { MEGA_WORLD_CATEGORIES } from './data/megaWorldPack.js';
import { MEGA_LIFESTYLE_CATEGORIES } from './data/megaLifestylePack.js';
import { MEGA_BONUS_CATEGORIES } from './data/megaBonusPack.js';

export const QUALITY_TIERS = {
  1: {
    tier: 1,
    code: '360p PROXY',
    shortLabel: '360p',
    subtitle: 'Taglio Comune',
    points: 100,
    wowExtraLife: false,
    color: '#9ca3af',
  },
  2: {
    tier: 2,
    code: '1080p REC.709',
    shortLabel: '1080p',
    subtitle: 'Buona Ripresa',
    points: 250,
    wowExtraLife: false,
    color: '#38bdf8',
  },
  3: {
    tier: 3,
    code: '4K RAW CINE',
    shortLabel: '4K RAW',
    subtitle: 'Scelta Rara!',
    points: 500,
    wowExtraLife: false,
    color: '#c084fc',
  },
  4: {
    tier: 4,
    code: '8K IMAX MASTER',
    shortLabel: '8K WOW!',
    subtitle: 'CAPOLAVORO! +1 VITA!',
    points: 900,
    wowExtraLife: true,
    color: '#fbbf24',
  },
};

export const STARTING_LIVES = 2;
export const MAX_LIVES = 3;
export const EXTRA_LIFE_SCORE_STEP = 1750;

export function parseRawItems(rawItems = []) {
  const seenCanonicals = new Set();
  const parsed = [];

  for (const entry of rawItems) {
    if (!entry) continue;
    if (typeof entry === 'object' && entry.canonical) {
      const key = entry.canonical.trim().toLowerCase();
      if (seenCanonicals.has(key)) continue;
      seenCanonicals.add(key);
      parsed.push({
        id: key,
        canonical: entry.canonical.trim(),
        tier: entry.tier || 2,
        aliases: Array.isArray(entry.aliases) ? entry.aliases : [],
      });
      continue;
    }

    const parts = String(entry).split('|');
    const canonical = (parts[0] || '').trim();
    if (!canonical) continue;
    const key = canonical.toLowerCase();
    if (seenCanonicals.has(key)) continue;
    seenCanonicals.add(key);

    const tierNum = Math.min(4, Math.max(1, parseInt(parts[1] || '2', 10) || 2));
    const aliases = (parts[2] || '')
      .split(',')
      .map((a) => a.trim())
      .filter(Boolean);

    parsed.push({
      id: key,
      canonical,
      tier: tierNum,
      aliases,
    });
  }

  return parsed;
}

const RAW_BUILTIN_CATEGORIES = [
  ...POP_CULTURE_CATEGORIES,
  ...GENERAL_KNOWLEDGE_CATEGORIES,
  ...DAILY_LIFE_CATEGORIES,
  ...EXTRA_CATEGORIES,
  ...MEGA_POP_CATEGORIES,
  ...MEGA_WORLD_CATEGORIES,
  ...MEGA_LIFESTYLE_CATEGORIES,
  ...MEGA_BONUS_CATEGORIES,
  ...STUDIO_CATEGORIES,
];

export const BUILTIN_CATEGORIES = RAW_BUILTIN_CATEGORIES.map((cat) => ({
  id: cat.id,
  title: cat.title,
  pack: cat.pack,
  hint: cat.hint,
  isCustom: false,
  mode: 'dictionary',
  entries: parseRawItems(cat.items),
}));

export const PACK_LABELS = {
  studio: { id: 'studio', name: 'Cinema & Studio', icon: 'Clapperboard' },
  pop: { id: 'pop', name: 'Cultura Pop, Gaming & Cinema', icon: 'Film' },
  general: { id: 'general', name: 'Cultura Generale, Geo & Sport', icon: 'Globe' },
  daily: { id: 'daily', name: 'Brand, Cibo, Vita & Scuola', icon: 'Sparkles' },
  custom: { id: 'custom', name: 'Categorie Custom della Classe', icon: 'Clapperboard' },
};

export const DEFAULT_PACKS = Object.keys(PACK_LABELS);
export const PACES = {
  classic: { label: 'Classico', range: '11–20 s', factor: 1 },
  sprint: { label: 'Sprint', range: '7–13 s', factor: 0.65 },
  relax: { label: 'Relax', range: '16–30 s', factor: 1.5 },
};

export function selectedCategories(settings) {
  const packs = new Set(settings.enabledPacks ?? DEFAULT_PACKS);
  const excluded = new Set(settings.excludedIds);
  return [...BUILTIN_CATEGORIES, ...(settings.customCategories || [])].filter(
    (cat) => packs.has(cat.pack || 'custom') && !excluded.has(cat.id)
  );
}
