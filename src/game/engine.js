// Words Edge — game logic, ported from the standalone build.
//
// Framework-free and side-effect-free: no DOM, no network, no PeerJS. The
// original called out to Gemini for words its dictionary didn't know; here the
// dictionary is the whole authority and anything it misses falls to the
// player's override. Everything below is a pure function over the data in
// words.js, so React can own the state and this stays testable.

import { rawData, rawEncyclopedia, enrichTagRules, commonWordsMap } from './words';
import { wordnetCategories } from './wordnet';
import { brandCategories } from './brands';
import { morePrompts, moreCommon, moreTags } from './more';
import { wideCategories, wideTags } from './more2';
import { popPrompts, popCommon, popWide, popTags, popTier1, popTier3 } from './more3';
import { variants } from './spelling';
import { isWord } from './lexicon';
import { learned } from './sage';

// ── Index ───────────────────────────────────────────────────────────────────
// megaDB: category -> word list. Encyclopedia: word -> { categories, tags }.
// Built once, lazily, then cached — it's ~2k entries and never changes.

let index = null;

function clean(word) {
    return word.replace(/[-. ']/g, '');
}

function blankEntry(word) {
    return { word, clean: clean(word), categories: [], tags: [] };
}

function buildIndex() {
    if (index) return index;

    const megaDB = {};
    for (const key in rawData) megaDB[key] = rawData[key].split(',');

    // WordNet's hyponym trees, folded into the same category lists. This only
    // widens what's accepted — cards are dealt from commonWordsMap, so the long
    // tail here never becomes something you're asked to guess.
    for (const key in wordnetCategories) {
        const extra = wordnetCategories[key].split(',').filter(Boolean);
        if (!megaDB[key]) megaDB[key] = [];
        megaDB[key].push(...extra);
    }

    // Trademarks, which a lexical database has no reason to carry.
    for (const key in brandCategories) {
        const extra = brandCategories[key].split(',').filter(Boolean);
        if (!megaDB[key]) megaDB[key] = [];
        megaDB[key].push(...extra);
    }

    const Encyclopedia = {};

    // Hand-authored rows: "word|Cat1,Cat2|tag1,tag2"
    for (const row of rawEncyclopedia) {
        const [word, cats, tags] = row.split('|');
        Encyclopedia[word] = {
            word,
            clean: clean(word),
            categories: cats ? cats.split(',') : [],
            tags: tags ? tags.split(',') : [],
        };
    }

    // Every word in a category list earns that category.
    for (const cat in megaDB) {
        for (const raw of megaDB[cat]) {
            const w = raw.trim().toLowerCase();
            if (!w) continue;
            if (!Encyclopedia[w]) Encyclopedia[w] = blankEntry(w);
            if (!Encyclopedia[w].categories.includes(cat)) {
                Encyclopedia[w].categories.push(cat);
            }
        }
    }

    // The app's own curated lists widen the categories too (more.js).
    for (const key in moreCommon) {
        if (!megaDB[key]) megaDB[key] = [];
        megaDB[key].push(...moreCommon[key]);
        for (const raw of moreCommon[key]) {
            const w = raw.trim().toLowerCase();
            if (!Encyclopedia[w]) Encyclopedia[w] = blankEntry(w);
            if (!Encyclopedia[w].categories.includes(key)) Encyclopedia[w].categories.push(key);
        }
    }
    for (const tag in moreTags) {
        for (const raw of moreTags[tag]) {
            const w = raw.trim().toLowerCase();
            if (!Encyclopedia[w]) Encyclopedia[w] = blankEntry(w);
            if (!Encyclopedia[w].tags.includes(tag)) Encyclopedia[w].tags.push(tag);
        }
    }
    // The wide net (more2.js): only widens what is accepted, never what is dealt.
    for (const key in wideCategories) {
        if (!megaDB[key]) megaDB[key] = [];
        for (const raw of wideCategories[key]) {
            const w = raw.trim().toLowerCase();
            if (!w) continue;
            megaDB[key].push(w);
            if (!Encyclopedia[w]) Encyclopedia[w] = blankEntry(w);
            if (!Encyclopedia[w].categories.includes(key)) Encyclopedia[w].categories.push(key);
        }
    }
    for (const tag in wideTags) {
        for (const raw of wideTags[tag]) {
            const w = raw.trim().toLowerCase();
            if (!w) continue;
            if (!Encyclopedia[w]) Encyclopedia[w] = blankEntry(w);
            if (!Encyclopedia[w].tags.includes(tag)) Encyclopedia[w].tags.push(tag);
        }
    }
    // The popular deck (more3.js): popCommon is dealt from and accepted,
    // popWide only accepted, popTags for its tag prompts.
    for (const lists of [popCommon, popWide]) {
        for (const key in lists) {
            if (!megaDB[key]) megaDB[key] = [];
            for (const raw of lists[key]) {
                const w = raw.trim().toLowerCase();
                if (!w) continue;
                megaDB[key].push(w);
                if (!Encyclopedia[w]) Encyclopedia[w] = blankEntry(w);
                if (!Encyclopedia[w].categories.includes(key)) Encyclopedia[w].categories.push(key);
            }
        }
    }
    for (const tag in popTags) {
        for (const raw of popTags[tag]) {
            const w = raw.trim().toLowerCase();
            if (!w) continue;
            if (!Encyclopedia[w]) Encyclopedia[w] = blankEntry(w);
            if (!Encyclopedia[w].tags.includes(tag)) Encyclopedia[w].tags.push(tag);
        }
    }

    // Every word in a tag rule earns that tag.
    for (const tag in enrichTagRules) {
        for (const raw of enrichTagRules[tag]) {
            const w = raw.trim().toLowerCase();
            if (!w) continue;
            if (!Encyclopedia[w]) Encyclopedia[w] = blankEntry(w);
            if (!Encyclopedia[w].tags.includes(tag)) {
                Encyclopedia[w].tags.push(tag);
            }
        }
    }

    index = { megaDB, Encyclopedia };
    return index;
}

// ── Prompts and rules ───────────────────────────────────────────────────────

export const PROMPTS = [
    { label: 'An Animal', type: 'cat', val: 'Animals' },
    { label: 'A Country', type: 'cat', val: 'Countries' },
    { label: 'Food or Drink', type: 'cat', val: 'Food' },
    { label: 'Fruit', type: 'cat', val: 'Fruit' },
    { label: 'Vegetable', type: 'cat', val: 'Vegetables' },
    { label: 'Jobs / Professions', type: 'cat', val: 'Jobs' },
    { label: 'Clothing', type: 'cat', val: 'Clothing' },
    { label: 'School Related', type: 'cat', val: 'School' },
    { label: 'Office Related', type: 'cat', val: 'Office' },
    { label: 'Sports', type: 'cat', val: 'Sports' },
    { label: 'Something Red', type: 'tag', val: 'red' },
    { label: 'Something Sticky', type: 'tag', val: 'sticky' },
    { label: 'A Heavy Object', type: 'tag', val: 'heavy' },
    { label: 'Smells Bad', type: 'tag', val: 'smelly' },
    { label: 'Reason to be late', type: 'tag', val: 'late_excuse' },
    { label: 'Kept in a Fridge', type: 'tag', val: 'fridge' },
    { label: 'Something Cold', type: 'tag', val: 'cold' },
    { label: 'Something Hot', type: 'tag', val: 'hot' },
    { label: 'Loud Things', type: 'tag', val: 'loud' },
    { label: 'Has Wheels', type: 'tag', val: 'wheels' },
    { label: 'Sharp Object', type: 'tag', val: 'sharp' },
    { label: 'A Liquid', type: 'tag', val: 'liquid' },
    { label: 'Expensive', type: 'tag', val: 'expensive' },
    { label: 'Something Green', type: 'tag', val: 'green' },
    { label: 'Something Yellow', type: 'tag', val: 'yellow' },
    { label: 'Something Sweet', type: 'tag', val: 'sweet' },
    { label: 'Electronic / Tech', type: 'tag', val: 'tech' },
    { label: 'Something Soft', type: 'tag', val: 'soft' },
    ...morePrompts,
    ...popPrompts,
];

export const LETTER_RULES = [
    { id: 'start', type: 'pos_start', label: 'STARTS WITH', demand: 'start with', check: (w, c) => w.startsWith(c) },
    { id: 'end', type: 'pos_end', label: 'ENDS WITH', demand: 'end with', check: (w, c) => w.endsWith(c) },
    { id: 'in', type: 'has_char', label: 'CONTAINS', demand: 'contain', check: (w, c) => w.includes(c) },
];

export const EXTRA_CONSTRAINTS = [
    { type: 'pos_end', header: 'SUFFIX', val: 'S', check: (w) => w.endsWith('s') },
    { type: 'no_char', header: 'EXCLUDE', val: 'E', check: (w) => !w.includes('e') },
    { type: 'no_char', header: 'EXCLUDE', val: 'A', check: (w) => !w.includes('a') },
    { type: 'len_min', header: 'LENGTH', val: '> 5', check: (w) => clean(w).length > 5 },
    { type: 'len_max', header: 'LENGTH', val: '< 7', check: (w) => clean(w).length < 7 },
    { type: 'structure', header: 'FORMAT', val: '2 WORDS', check: (w) => w.includes(' ') },
    { type: 'structure', header: 'FORMAT', val: 'DOUBLE', check: (w) => /(.)\1/.test(clean(w)) },
    { type: 'vowels', header: 'VOWELS', val: '3+', check: (w) => (w.match(/[aeiou]/gi) || []).length >= 3 },
];

// ── Randomness ──────────────────────────────────────────────────────────────
// Seeded so a run can be replayed; `makeRng()` with no seed is just random.

export function makeRng(seed = Math.floor(Math.random() * 100000)) {
    let state = seed;
    return () => {
        const x = Math.sin(state++) * 10000;
        return x - Math.floor(x);
    };
}

// ── Card generation ─────────────────────────────────────────────────────────

function targetPool(prompt) {
    const { megaDB, Encyclopedia } = buildIndex();
    const pool = [];
    if (prompt.type === 'cat') {
        if (megaDB[prompt.val]) pool.push(...megaDB[prompt.val]);
        for (const w in Encyclopedia) {
            if (Encyclopedia[w].categories.includes(prompt.val) && !pool.includes(w)) pool.push(w);
        }
    } else {
        for (const w in Encyclopedia) {
            if (Encyclopedia[w].tags.includes(prompt.val)) pool.push(w);
        }
    }
    return pool;
}

// A new rule may not duplicate an existing one, nor exclude a letter that
// another rule requires.
function compatible(candidate, active) {
    const positional = ['pos_start', 'pos_end', 'has_char'];
    for (const rule of active) {
        if (candidate.type === rule.type) return false;
        if (rule.type === 'no_char' && positional.includes(candidate.type) && rule.val === candidate.val) return false;
        if (candidate.type === 'no_char' && positional.includes(rule.type) && candidate.val === rule.val) return false;
    }
    return true;
}

export function multiplierFor(constraintCount) {
    return Math.pow(5, Math.max(0, constraintCount));
}

// ── The ramp ────────────────────────────────────────────────────────────────
//
// Two different axes, deliberately treated differently.
//
// TENSION is smooth. The prompt pool widens a tier at a time, the letter rule
// slides from all-STARTS toward half, and the drain tightens a few ms per
// card. A run at 1x is already climbing before the multiplier ever moves.
//
// PAYOFF is stepped. Extra rules arrive at fixed thresholds and the multiplier
// is 5^n, so crossing a threshold is a felt jump in points rather than a
// drift. Smoothing this would be the wrong fix: the step IS the reward. The
// gaps double (8, then 16) so the time between jumps feels exponential too.

export const WARMUP_CARDS = 5;  // tier-1 prompts, STARTS WITH, no extra rules
export const RULE_2_AT = 8;     // second rule, 5x
export const RULE_3_AT = 16;    // third rule, 25x

// How hard a prompt is to answer cold. 1: concrete, instant recall. 2: concrete
// but narrower, or a physical property you can picture. 3: situational or
// abstract, needs a lateral step. Anything unlisted is a 2.
const TIER = {
    1: ['Animals', 'Fruit', 'Food', 'Vegetables', 'Clothing', 'Countries', 'Sports', 'Jobs',
        'Colours', 'Body', 'Vehicles', 'Drinks', 'Desserts', 'Weather', 'Birds', 'Rooms', 'Furniture', 'Toys', ...popTier1],
    3: ['late_excuse', 'expensive', 'smelly', 'sticky', 'tech', 'scary', 'sleepy', 'wedding',
        'beach', 'toolbox', 'pizza', 'garden', 'winter', 'wallet', ...popTier3],
};
const tierOf = (p) => (TIER[1].includes(p.val) ? 1 : TIER[3].includes(p.val) ? 3 : 2);

// 0 -> 1 across [from, to], clamped.
const ramp = (x, from, to) => Math.min(1, Math.max(0, (x - from) / (to - from)));

// The deck for this point in the run. Tier 1 is always in. Tier 2 phases in
// over cards 5-9 and tier 3 over 10-15, each by a rising chance of being
// admitted on this deal — so the average difficulty of the prompt climbs
// rather than stepping the moment a tier is "unlocked".
function deckFor(rng, cardsCleared) {
    const tiers = new Set([1]);
    if (rng() < ramp(cardsCleared, WARMUP_CARDS - 1, 9)) tiers.add(2);
    if (rng() < ramp(cardsCleared, 9, 15)) tiers.add(3);
    return PROMPTS.filter((p) => tiers.has(tierOf(p)));
}

// Letter rule odds. All STARTS WITH on the first standard card, sliding to half
// by card 16; CONTAINS takes more of the remainder than ENDS WITH early on,
// because any position is easier than the last one.
function pickRule(rng, cardsCleared) {
    const t = Math.min(1, Math.max(0, (cardsCleared - WARMUP_CARDS) / (RULE_3_AT - WARMUP_CARDS)));
    const pStart = 1 - 0.5 * t;          // 1.0 -> 0.5
    const pContains = (1 - pStart) * 0.6; // the easier of the other two gets more
    const roll = rng();
    if (roll < pStart) return LETTER_RULES[0];
    if (roll < pStart + pContains) return LETTER_RULES[2];
    return LETTER_RULES[1];
}

// Milliseconds per tick of the drain. Bigger multiplier, slower tick, so a
// card is always worth roughly the same stretch of nerve; and the whole thing
// tightens a little with every card cleared, down to a floor.
export function tickMsFor(multiplier, cardsCleared = 0) {
    const scale = multiplier >= 25 ? 3 : multiplier >= 5 ? 2 : 1;
    const base = Math.max(140, 200 - 4 * Math.max(0, cardsCleared - WARMUP_CARDS));
    return base * scale;
}

// The first few cards are a warm-up, so people get into the flow before the
// game asks anything of them: a tier-1 category, always STARTS WITH, and a
// letter with at least two well-known answers, so the first thing that comes
// to mind is usually right. No extra constraints.
function drawWarmupCard(rng, recent = []) {
    const easy = PROMPTS.filter((p) => tierOf(p) === 1);
    const prompt = pickPrompt(rng, easy, recent);

    // Curated common answers that the dictionary also accepts, short and single-word.
    const accepted = new Set(targetPool(prompt).map((w) => w.toLowerCase().trim()));
    const curated = (commonWordsMap[prompt.val] || popCommon[prompt.val] || []).filter(
        (w) => accepted.has(w) && !w.includes(' ') && w.length >= 3 && w.length <= 7,
    );

    // Group by first letter and keep only letters with room for a guess to land.
    const byLetter = {};
    for (const w of curated) (byLetter[w[0]] ||= []).push(w);
    let letters = Object.keys(byLetter).filter((l) => byLetter[l].length >= 2);
    if (!letters.length) letters = Object.keys(byLetter);
    if (!letters.length) return drawStandardCard(rng, 0); // should not happen; data guard

    const letter = letters[Math.floor(rng() * letters.length)];
    const options = byLetter[letter];
    const target = options[Math.floor(rng() * options.length)];

    return {
        prompt,
        rule: LETTER_RULES[0],
        letter: letter.toUpperCase(),
        constraints: [],
        target,
        multiplier: multiplierFor(0),
    };
}

// Cards are generated backwards from a target word we know exists, so every
// card is guaranteed solvable. Constraints are only ever drawn from the set the
// target already satisfies.
// `recent` is the last few cards dealt: a prompt seen in them is not dealt
// again, and a letter rule identical to the card before is redrawn, so the
// same question never comes twice in a row.
export function drawCard(rng, cardsCleared = 0, recent = []) {
    if (cardsCleared < WARMUP_CARDS) return drawWarmupCard(rng, recent);
    return drawStandardCard(rng, cardsCleared, recent);
}

function pickPrompt(rng, list, recent) {
    const seen = new Set(recent.map((c) => c.prompt?.val));
    const fresh = list.filter((p) => !seen.has(p.val));
    const from = fresh.length ? fresh : list;
    return from[Math.floor(rng() * from.length)];
}

function drawStandardCard(rng, cardsCleared, recent = []) {
    // The tiers admitted on this deal; the pool widens as the run goes on.
    const prompt = pickPrompt(rng, deckFor(rng, cardsCleared), recent);

    let pool = targetPool(prompt);
    if (!pool.length) pool = ['apple'];

    // Prefer short, common, single-word answers — they make better puzzles.
    const curated = commonWordsMap[prompt.val] || moreCommon[prompt.val] || popCommon[prompt.val];
    const common = curated ? pool.filter((w) => curated.includes(w.toLowerCase().trim())) : [];
    let candidates = (common.length ? common : pool).filter((w) => {
        const len = clean(w).length;
        return len >= 3 && len <= 9 && !w.includes(' ') && !w.includes('-');
    });
    if (!candidates.length) candidates = pool;

    const target = (candidates[Math.floor(rng() * candidates.length)] || 'apple').toLowerCase().trim();

    // Letter rule: slides from all STARTS WITH toward half as the run goes on.
    const rule = pickRule(rng, cardsCleared);

    const letters = target.replace(/[^a-z]/g, '');
    let letter;
    if (rule.id === 'start') letter = target[0];
    else if (rule.id === 'end') letter = target[target.length - 1];
    else letter = letters[Math.floor(rng() * letters.length)];
    letter = (letter || 'a').toUpperCase();
    // the same rule and letter as the card before: deal again (once)
    const last = recent[recent.length - 1];
    if (last && last.rule?.id === rule.id && last.letter === letter && !recent.__redrawn) {
        const again = [...recent]; again.__redrawn = true;
        return drawStandardCard(rng, cardsCleared, again);
    }

    const active = [{ type: rule.type, val: letter }];
    const constraints = [];
    const solvable = EXTRA_CONSTRAINTS.filter((c) => c.check(target) && compatible(c, active));

    // The payoff steps: a second rule at RULE_2_AT, a third at RULE_3_AT.
    // Deterministic on purpose — crossing the line is the moment.
    if (cardsCleared >= RULE_2_AT && solvable.length) {
        const picked = solvable.splice(Math.floor(rng() * solvable.length), 1)[0];
        constraints.push(picked);
        active.push(picked);
    }
    if (cardsCleared >= RULE_3_AT) {
        const valid = solvable.filter((c) => compatible(c, active));
        if (valid.length) constraints.push(valid[Math.floor(rng() * valid.length)]);
    }

    return {
        prompt,
        rule,
        letter,
        constraints,
        target,
        multiplier: multiplierFor(constraints.length),
    };
}

// ── Answer checking ─────────────────────────────────────────────────────────

// How far off a spelling may be before we stop believing it. Scaled to length
// because edit distance means very different things at either end: at three
// letters, one edit turns cat into bat, rat, cot and car, so short words must
// match exactly or the game accepts anything. Longer words are where people
// actually fumble ("expresso", "brocolli", "lucazade"), and there an edit or
// two is almost always a typo rather than a different word.
function typoBudget(len) {
    if (len <= 4) return 0;
    if (len <= 6) return 1;
    if (len <= 10) return 2;
    return 3;
}

// Levenshtein, bailing out as soon as the row's best possible score exceeds
// the budget — most candidates are rejected in the first row or two.
function within(a, b, budget) {
    if (Math.abs(a.length - b.length) > budget) return false;
    if (a === b) return true;

    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    let curr = new Array(b.length + 1);

    for (let i = 1; i <= a.length; i++) {
        curr[0] = i;
        let best = i;
        for (let j = 1; j <= b.length; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
            if (curr[j] < best) best = curr[j];
        }
        if (best > budget) return false;
        [prev, curr] = [curr, prev];
    }
    return prev[b.length] <= budget;
}

function inDictionary(prompt, input) {
    const { megaDB, Encyclopedia } = buildIndex();
    const needle = clean(input.toLowerCase());
    const budget = typoBudget(needle.length);
    // the word and its other spellings (colour / color, doughnut / donut, aubergine / eggplant)
    const needles = [needle, ...variants(input).map((v) => clean(v))];

    // Tolerate a stray plural in either direction.
    const matchOne = (candidate, n) =>
        candidate === n ||
        (n.endsWith('s') && candidate === n.slice(0, -1)) ||
        candidate + 's' === n;
    const matches = (candidate) => needles.some((n) => matchOne(candidate, n));

    // Gather this prompt's candidates once, so the exact pass and the fuzzy
    // fallback walk the same set.
    const candidates = [];

    if (prompt.type === 'cat') {
        for (const item of megaDB[prompt.val] || []) {
            const c = clean(item);
            if (matches(c)) return true;
            candidates.push(c);
        }
    }

    for (const key in Encyclopedia) {
        const entry = Encyclopedia[key];
        const belongs =
            prompt.type === 'cat'
                ? entry.categories.includes(prompt.val)
                : entry.tags.includes(prompt.val);
        if (!belongs) continue;
        if (matches(entry.clean)) return true;
        candidates.push(entry.clean);
    }

    // Nothing matched outright. Only now consider a misspelling, and only for
    // words long enough that a near miss means a typo rather than a different
    // answer.
    if (budget === 0) return false;
    return candidates.some((c) => within(needle, c, budget));
}

// Two separate verdicts, deliberately:
//   `fits`   — is this word a member of the prompt's set? Fuzzy, and the thing
//              the player may legitimately override when our dictionary is thin.
//   `breaks` — does it violate a letter or constraint rule? Objective, checked
//              against the typed word, and never overridable.
export function checkWord(card, raw) {
    const word = raw.trim().toLowerCase();
    if (!word) return null;

    if (!card.rule.check(word, card.letter.toLowerCase())) {
        return { ok: false, overridable: false, message: `Must ${card.rule.demand} ${card.letter}` };
    }
    for (const c of card.constraints) {
        if (!c.check(word)) {
            return { ok: false, overridable: false, message: `${c.header}: ${c.val}` };
        }
    }
    if (!inDictionary(card.prompt, word)) {
        // the learning dictionary: a word this device stood by, or one enough players have
        if (learned(card.prompt.val, word)) return { ok: true, overridable: false, message: '', learned: true };
        // Three tiers. A real word the book lacks for this card: the book admits
        // the gap and the player may stand by it. Not a word we know at all: a
        // typo or nothing, and no standing by it - but if it is one slip away
        // from an answer we do have, offer that.
        const known = isWord(word) || knownAnywhere(word);
        const suggestion = suggestFor(card, word);
        return {
            ok: false,
            overridable: known,
            tier: known ? 2 : 3,
            message: known ? `Not in our book for ${card.prompt.label}` : 'Not a word we know',
            suggestion,
        };
    }
    return { ok: true, overridable: false, message: '' };
}

// Every word the index holds, in any category or tag, cleaned - so a word the
// book knows elsewhere ("mountain dew" under Food) counts as a real word here.
let allClean = null;
function knownAnywhere(word) {
    if (!allClean) {
        const { megaDB, Encyclopedia } = buildIndex();
        allClean = new Set();
        for (const k in Encyclopedia) allClean.add(Encyclopedia[k].clean);
        for (const k in megaDB) for (const it of megaDB[k]) allClean.add(clean(it.toLowerCase()));
    }
    const c = clean(word.toLowerCase());
    return allClean.has(c) || (c.endsWith('s') && allClean.has(c.slice(0, -1)));
}

// "Did you mean ...?": the nearest accepted answer for this card, one slip
// further than the silent typo tolerance allows, that also passes the card's
// letter rule and constraints. Curated common answers first, then the pool.
export function suggestFor(card, word) {
    const needle = clean(word.toLowerCase());
    if (needle.length < 4) return null;
    const budget = Math.min(3, typoBudget(needle.length) + 1);
    const letter = card.letter.toLowerCase();
    const fits = (w) => card.rule.check(w, letter) && card.constraints.every((c) => c.check(w));
    const curated = commonWordsMap[card.prompt.val] || moreCommon[card.prompt.val] || popCommon[card.prompt.val] || [];
    let best = null, bestD = 99;
    const consider = (item) => {
        const w = item.toLowerCase().trim();
        const c = clean(w);
        if (c === needle || Math.abs(c.length - needle.length) > budget) return;
        for (let d = 1; d <= budget && d < bestD; d++) {
            if (within(needle, c, d)) { if (fits(w)) { best = w; bestD = d; } return; }
        }
    };
    for (const item of curated) consider(item);
    if (bestD > 1) for (const item of targetPool(card.prompt)) { consider(item); if (bestD === 1) break; }
    return best;
}

// Fool's mode: the answer among decoys. One option is the card's own target;
// the rest are two kinds of wrong, mixed - the right KIND of thing with the
// wrong letter (another word from the card's category that fails the rule),
// and the right LETTER on the wrong kind of thing (a word from another
// category that passes the rule). Every decoy is confirmed wrong by checkWord,
// so a word that happens to belong to both categories is never offered as a
// trap. Shuffled with the run's rng, so a seeded run deals the same options.
export function optionsFor(card, rng, n = 4) {
    const target = card.target.toLowerCase().trim();
    const seen = new Set([target]);
    const usable = (w) => {
        const c = w.toLowerCase().trim();
        const len = clean(c).length;
        return len >= 3 && len <= 11 && !c.includes('-') && !seen.has(c) && !checkWord(card, c)?.ok;
    };
    const pick = (list) => {
        const fresh = list.filter(usable);
        if (!fresh.length) return null;
        const w = fresh[Math.floor(rng() * fresh.length)].toLowerCase().trim();
        seen.add(w);
        return w;
    };
    // Decoys should be words a player knows - "cerastes" is a snake, but as a
    // decoy it is just noise - so each category's curated common list is
    // preferred, and the whole pool is the fallback.
    const everyday = (p) => {
        const curated = commonWordsMap[p.val] || moreCommon[p.val] || popCommon[p.val];
        const pool = targetPool(p);
        if (!curated) return pool;
        const common = pool.filter((w) => curated.includes(w.toLowerCase().trim()));
        return common.length >= 6 ? common : pool;
    };
    const same = everyday(card.prompt);
    const letter = card.letter.toLowerCase();
    const others = PROMPTS.filter((p) => p.val !== card.prompt.val);
    const tempting = [];
    for (let tries = 0; tries < 8 && tempting.length < 60; tries++) {
        const p = others[Math.floor(rng() * others.length)];
        for (const w of everyday(p)) {
            const c = w.toLowerCase().trim();
            if (!c.includes(' ') && card.rule.check(c, letter)) tempting.push(c);
        }
    }
    const decoys = [];
    for (let k = 0; decoys.length < n - 1 && k < (n - 1) * 2; k++) {
        const first = k % 2 === 0 ? tempting : same, second = k % 2 === 0 ? same : tempting;
        const w = pick(first) ?? pick(second);
        if (w) decoys.push(w);
    }
    const opts = [{ word: target, ok: true }, ...decoys.map((w) => ({ word: w, ok: false }))];
    for (let i = opts.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [opts[i], opts[j]] = [opts[j], opts[i]];
    }
    return opts;
}

// Reveals the first half of the word, spaces and hyphens kept as landmarks.
export function hintFor(word) {
    const chars = word.split('');
    const letterIdx = chars.map((c, i) => (c === ' ' || c === '-' ? -1 : i)).filter((i) => i >= 0);
    const revealed = new Set(letterIdx.slice(0, Math.max(1, Math.round(letterIdx.length / 2))));
    return chars
        .map((c, i) => (c === ' ' || c === '-' ? c : revealed.has(i) ? c.toUpperCase() : '_'))
        .join(' ');
}

// Exposed for the dictionary-coverage check in the console; harmless otherwise.
export function stats() {
    const { megaDB, Encyclopedia } = buildIndex();
    return {
        categories: Object.keys(megaDB).length,
        words: Object.keys(Encyclopedia).length,
        prompts: PROMPTS.length,
    };
}
