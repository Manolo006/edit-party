import { SHORTCUTS } from './data/shortcuts.js';
import { QUALITY_TIERS, parseRawItems } from './categories.js';

const LEADING_ARTICLES_REGEX = /^(il|lo|la|i|gli|le|un|uno|una|the|a|an)\s+/i;

/**
 * Normalizes text for accent-insensitive, punctuation-insensitive matching.
 */
export function normalizeText(str = '') {
  if (!str) return '';
  let s = String(str)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // strip accents
    .replace(/&/g, ' e ')
    .replace(/['’`´\-_.:,/\\!?()[\]"]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return s;
}

export function parseCustomAnswers(text) {
  const unique = new Map();
  for (const raw of String(text || '').slice(0, 3000).split(/[\n,;]+/)) {
    const canonical = raw.trim().replace(/\*$/, '').trim();
    const key = normalizeText(canonical);
    if (!key || canonical.length > 60 || canonical.includes('|') || unique.has(key)) continue;
    unique.set(key, { canonical, tier: raw.trim().endsWith('*') ? 4 : 2 });
    if (unique.size === 100) break;
  }
  return parseRawItems([...unique.values()]);
}

export function stripArticles(normStr = '') {
  return normStr.replace(LEADING_ARTICLES_REGEX, '').trim();
}

export function compactText(normStr = '') {
  return normStr.replace(/\s+/g, '');
}

/**
 * Optimal String Alignment (Damerau-Levenshtein) distance for typo tolerance.
 */
export function editDistance(a, b) {
  if (a === b) return 0;
  const lenA = a.length;
  const lenB = b.length;
  if (lenA === 0) return lenB;
  if (lenB === 0) return lenA;
  if (Math.abs(lenA - lenB) > 4) return Math.abs(lenA - lenB);

  const dp = Array.from({ length: lenA + 1 }, () => new Array(lenB + 1).fill(0));
  for (let i = 0; i <= lenA; i++) dp[i][0] = i;
  for (let j = 0; j <= lenB; j++) dp[0][j] = j;

  for (let i = 1; i <= lenA; i++) {
    for (let j = 1; j <= lenB; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
    }
  }
  return dp[lenA][lenB];
}

const indexes = new WeakMap();

function getCategoryIndex(category) {
  if (!category) return { entries: [], shortcuts: new Map() };
  if (indexes.has(category)) return indexes.get(category);

  const rawEntries = category.entries || parseRawItems(category.items || []);
  const indexed = rawEntries.map((entry) => {
    const allForms = [entry.canonical, ...(entry.aliases || [])];
    const forms = allForms.map((raw) => {
      const norm = normalizeText(raw);
      const bare = stripArticles(norm);
      const compact = compactText(norm);
      const bareCompact = compactText(bare);
      return {
        raw,
        norm,
        bare,
        compact,
        bareCompact,
        isShortAlias: compact.length <= 3,
      };
    });

    return {
      ...entry,
      forms,
    };
  });

  // Keep the new shortcuts out of fuzzy matching. A near miss on a code
  // should never be enough to win a point or reveal an unrelated answer.
  const shortcuts = new Map();
  const catalog = !category.isCustom && SHORTCUTS[category.id];
  if (catalog) {
    for (const entry of indexed) {
      for (const alias of catalog[entry.canonical] || []) {
        shortcuts.set(compactText(normalizeText(alias)), entry);
      }
    }
  }
  const index = { entries: indexed, shortcuts };
  indexes.set(category, index);
  return index;
}

function maxAllowedTypos(len) {
  if (len <= 3) return 0; // Short acronyms like r6, lol, usa must match exact
  if (len <= 5) return 1;
  if (len <= 9) return 2;
  return 3;
}

/**
 * Finds the best dictionary match for a submitted answer in a category.
 * Supports:
 * 1. Exact canonical or alias ("r6" -> "Rainbow Six Siege", "lol" -> "League of Legends")
 * 2. Article/space-insensitive match ("spiderman" -> "Spider-Man", "padrino" -> "Il Padrino")
 * 3. Unambiguous prefix completion of >= 4 chars ("interst" -> "Interstellar")
 * 4. Typo autocorrect via Damerau-Levenshtein ("rainbo six" -> "Rainbow Six Siege")
 */
export function matchDictionaryAnswer(rawInput, category, usedIdsSet = new Set()) {
  const norm = normalizeText(rawInput);
  if (!norm) return { matched: false, reason: 'empty' };

  const bare = stripArticles(norm);
  const compact = compactText(norm);
  const bareCompact = compactText(bare);
  const { entries, shortcuts } = getCategoryIndex(category);
  const shortcut = shortcuts.get(compact);
  if (shortcut) {
    const alreadyUsed = usedIdsSet.has(shortcut.id);
    return { matched: !alreadyUsed, alreadyUsed, entry: shortcut, matchType: 'alias' };
  }

  // 1. Exact match (canonical, alias, article-free, or compact)
  for (const entry of entries) {
    for (const f of entry.forms) {
      if (
        norm === f.norm ||
        (bare && bare === f.bare && bare.length >= 2) ||
        (compact.length >= 2 && compact === f.compact) ||
        (bareCompact.length >= 3 && bareCompact === f.bareCompact)
      ) {
        const alreadyUsed = usedIdsSet.has(entry.id);
        return {
          matched: !alreadyUsed,
          alreadyUsed,
          entry,
          matchType: norm === normalizeText(entry.canonical) ? 'exact' : 'alias',
        };
      }
    }
  }

  // 2. Unambiguous prefix match when >= 4 characters typed
  if (compact.length >= 4) {
    const prefixMatches = entries.filter((entry) =>
      entry.forms.some(
        (f) =>
          !f.isShortAlias &&
          (f.norm.startsWith(norm) ||
            f.bare.startsWith(bare) ||
            f.compact.startsWith(compact))
      )
    );

    const unusedPrefix = prefixMatches.filter((e) => !usedIdsSet.has(e.id));
    if (prefixMatches.length === 1) {
      const target = prefixMatches[0];
      const alreadyUsed = usedIdsSet.has(target.id);
      return {
        matched: !alreadyUsed,
        alreadyUsed,
        entry: target,
        matchType: 'autocomplete',
      };
    }
    if (unusedPrefix.length === 1 && norm.length >= 5) {
      return {
        matched: true,
        alreadyUsed: false,
        entry: unusedPrefix[0],
        matchType: 'autocomplete',
      };
    }
  }

  // 3. Fuzzy typo autocorrect (for inputs >= 4 chars)
  if (compact.length >= 4) {
    let best = null;
    let bestScore = Infinity;

    for (const entry of entries) {
      for (const f of entry.forms) {
        if (f.compact.length < 4) continue;

        const targetStr = f.norm;
        const allowed = maxAllowedTypos(Math.min(norm.length, targetStr.length));
        if (allowed === 0) continue;

        const dNorm = editDistance(norm, targetStr);
        const dBare = f.bare.length >= 4 ? editDistance(bare, f.bare) : 99;
        const dComp = editDistance(compact, f.compact);
        const dist = Math.min(dNorm, dBare, dComp);

        if (dist <= allowed) {
          // Ensure first character or strong similarity so unrelated words don't collide
          const maxLen = Math.max(compact.length, f.compact.length);
          const similarity = 1 - dist / maxLen;
          const sameStart = compact[0] === f.compact[0] || bare[0] === f.bare[0];
          if (similarity >= 0.72 && (sameStart || dist === 1)) {
            // Prefer unused slightly on tie
            const score = dist + (usedIdsSet.has(entry.id) ? 0.15 : 0);
            if (score < bestScore) {
              bestScore = score;
              best = entry;
            }
          }
        }
      }
    }

    if (best) {
      const alreadyUsed = usedIdsSet.has(best.id);
      return {
        matched: !alreadyUsed,
        alreadyUsed,
        entry: best,
        matchType: 'autocorrect',
      };
    }
  }

  return { matched: false, alreadyUsed: false, reason: 'not_found' };
}

/**
 * Live Autocomplete & Alias Preview while typing on client!
 * - Instant expansion for exact aliases even at 1-3 chars ("r6" -> "Rainbow Six Siege", "lol" -> "League of Legends", "au" -> "Oro")
 * - Smart prefix / fuzzy suggestion at >= 3 chars ("rainb" -> "Rainbow Six Siege")
 * Never leaks random answers on 1-2 non-alias letters.
 */
export function getAutocompleteSuggestion(rawInput, category, usedIds = [], { aliasesOnly = false } = {}) {
  if (!category || category.mode === 'free') return null;
  const norm = normalizeText(rawInput);
  if (!norm) return null;

  const usedSet = usedIds instanceof Set ? usedIds : new Set(usedIds);
  const bare = stripArticles(norm);
  const compact = compactText(norm);
  const { entries, shortcuts } = getCategoryIndex(category);
  const shortcut = shortcuts.get(compact);
  if (shortcut) {
    const { canonical, id, tier } = shortcut;
    return { canonical, id, tier, alreadyUsed: usedSet.has(id), kind: 'alias' };
  }

  // The first form is the full answer. Explicit aliases stay available in every mode.
  for (const entry of entries) {
    for (const [index, f] of entry.forms.entries()) {
      if (aliasesOnly && index === 0) continue;
      if (norm === f.norm || (compact.length >= 2 && compact === f.compact)) {
        return {
          canonical: entry.canonical,
          id: entry.id,
          tier: entry.tier,
          alreadyUsed: usedSet.has(entry.id),
          kind: norm === normalizeText(entry.canonical) ? 'exact' : 'alias',
        };
      }
    }
  }

  // Require at least 3 chars before showing prefix/fuzzy completions
  if (aliasesOnly || compact.length < 3) return null;

  // 2. Prefix match (prefer unused answers first, shorter canonical names first)
  const prefixCandidates = [];
  for (const entry of entries) {
    for (const f of entry.forms) {
      if (f.compact.length < 3) continue;
      if (
        f.norm.startsWith(norm) ||
        (bare.length >= 3 && f.bare.startsWith(bare)) ||
        f.compact.startsWith(compact)
      ) {
        prefixCandidates.push({
          entry,
          alreadyUsed: usedSet.has(entry.id),
          lenDiff: Math.abs(f.compact.length - compact.length),
        });
        break;
      }
    }
  }

  if (prefixCandidates.length > 0) {
    prefixCandidates.sort((a, b) => {
      if (a.alreadyUsed !== b.alreadyUsed) return a.alreadyUsed ? 1 : -1;
      return a.lenDiff - b.lenDiff;
    });
    const pick = prefixCandidates[0];
    return {
      canonical: pick.entry.canonical,
      id: pick.entry.id,
      tier: pick.entry.tier,
      alreadyUsed: pick.alreadyUsed,
      kind: 'prefix',
    };
  }

  // 3. Fuzzy typo suggestion when >= 4 chars typed
  if (compact.length >= 4) {
    const fuzzy = matchDictionaryAnswer(rawInput, category, usedSet);
    if (fuzzy.entry) {
      return {
        canonical: fuzzy.entry.canonical,
        id: fuzzy.entry.id,
        tier: fuzzy.entry.tier,
        alreadyUsed: fuzzy.alreadyUsed,
        kind: 'typo',
      };
    }
  }

  return null;
}

/**
 * Computes quality metadata for a custom free-mode answer when AI is not active.
 */
export function scoreFreeCustomAnswer(rawInput) {
  const clean = String(rawInput).trim().replace(/\s+/g, ' ');
  // Fun heuristic based on specificity/length so custom classroom categories also feel rewarding
  const wordCount = clean.split(' ').length;
  let tier = 2;
  if (clean.length >= 18 || wordCount >= 3) tier = 3;
  else if (clean.length <= 5) tier = 1;
  return {
    id: normalizeText(clean),
    canonical: clean.charAt(0).toUpperCase() + clean.slice(1),
    tier,
    quality: QUALITY_TIERS[tier],
  };
}
