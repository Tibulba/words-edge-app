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
import { popPrompts, popCommon, popWide, popTags, popAlso, popTier1, popTier3 } from './more3';
import { variants } from './spelling';
import { isWord, inLexicon, lexiconReady } from './lexicon';
import { learned } from './sage';
import { notCore, moreCore, moreCoreTags, famousCore } from './core';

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
    for (const lists of [popCommon, popWide, moreCore]) {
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
    for (const tag in moreCoreTags) {
        for (const raw of moreCoreTags[tag]) {
            const w = raw.trim().toLowerCase();
            if (!w) continue;
            if (!Encyclopedia[w]) Encyclopedia[w] = blankEntry(w);
            if (!Encyclopedia[w].tags.includes(tag)) Encyclopedia[w].tags.push(tag);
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
    // A category that takes other categories wholesale (popAlso): a snack is most
    // food short of a meal, so A Snack accepts the fruit, the sweets, the cereals...
    // Only what is accepted widens; the cards are still dealt from its own list.
    for (const key in popAlso) {
        const { cats = [], words = [], not = [] } = popAlso[key];
        const skip = new Set(not.map((w) => w.trim().toLowerCase()));
        const extra = new Set(words.map((w) => w.trim().toLowerCase()));
        for (const cat of cats) {
            for (const w of megaDB[cat] || []) extra.add(w.trim().toLowerCase());
            for (const w in Encyclopedia) if (Encyclopedia[w].categories.includes(cat)) extra.add(w);
        }
        if (!megaDB[key]) megaDB[key] = [];
        for (const w of extra) {
            if (!w || skip.has(w)) continue;
            megaDB[key].push(w);
            if (!Encyclopedia[w]) Encyclopedia[w] = blankEntry(w);
            if (!Encyclopedia[w].categories.includes(key)) Encyclopedia[w].categories.push(key);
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

    // Groups that contain others: a carrot is a plant, an oak is a plant, a robin
    // is an animal. Every word of a member category is also accepted for its group.
    const GROUPS = {
        Plants: ['Vegetables', 'Fruit', 'Flowers', 'Trees', 'Herbs'],
        Animals: ['Birds', 'Fish', 'Insects', 'Reptiles', 'Dogs', 'Dinosaurs', 'Seafood'],
    };
    for (const [group, members] of Object.entries(GROUPS)) {
        if (!megaDB[group]) megaDB[group] = [];
        const have = new Set(megaDB[group].map((w) => w.toLowerCase().trim()));
        for (const m of members) {
            for (const raw of megaDB[m] || []) {
                const w = raw.toLowerCase().trim();
                if (!w || have.has(w)) continue;
                have.add(w); megaDB[group].push(w);
            }
        }
        for (const w in Encyclopedia) {
            const cats = Encyclopedia[w].categories;
            if (!cats.includes(group) && members.some((m) => cats.includes(m))) cats.push(group);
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

// The extra rules a card can carry from RULE_2_AT on. Many on purpose: the deal
// only keeps a combination that leaves at least MIN_ANSWERS well-known answers
// (drawStandardCard), so a rule that would be unfair on one card is simply not
// picked there. `type` groups rules that cannot share a card (see compatible).
const vowelCount = (w) => (clean(w).match(/[aeiou]/g) || []).length;
const L = (w) => clean(w).length;
export const EXTRA_CONSTRAINTS = [
    // what it ends with
    ...['S', 'Y', 'E', 'A', 'N', 'R', 'T', 'O', 'L', 'K', 'D', 'H'].map((x) => ({ type: 'pos_end', header: 'ENDS WITH', val: x, check: (w) => clean(w).endsWith(x.toLowerCase()) })),
    { type: 'end_class', header: 'ENDS IN', val: 'A VOWEL', check: (w) => /[aeiou]$/.test(clean(w)) },
    { type: 'end_class', header: 'ENDS IN', val: 'A CONSONANT', check: (w) => /[^aeiou]$/.test(clean(w)) },
    // a letter it must not have
    ...['E', 'A', 'O', 'I', 'U', 'R', 'S', 'T', 'N', 'L'].map((x) => ({ type: 'no_char', header: 'EXCLUDE', val: x, check: (w) => !w.toLowerCase().includes(x.toLowerCase()) })),
    // a second letter it must have
    ...['R', 'N', 'T', 'L', 'O', 'I', 'U', 'S'].map((x) => ({ type: 'also_has', header: 'ALSO HAS', val: x, check: (w) => w.toLowerCase().includes(x.toLowerCase()) })),
    // how long
    ...[4, 5, 6, 7].map((n) => ({ type: 'len', header: 'LENGTH', val: `> ${n}`, check: (w) => L(w) > n })),
    ...[5, 6, 7, 8].map((n) => ({ type: 'len', header: 'LENGTH', val: `< ${n}`, check: (w) => L(w) < n })),
    ...[4, 5, 6, 7].map((n) => ({ type: 'len', header: 'LETTERS', val: String(n), check: (w) => L(w) === n })),
    { type: 'len', header: 'LENGTH', val: 'EVEN', check: (w) => L(w) % 2 === 0 },
    { type: 'len', header: 'LENGTH', val: 'ODD', check: (w) => L(w) % 2 === 1 },
    // its vowels
    { type: 'vowels', header: 'VOWELS', val: '3+', check: (w) => vowelCount(w) >= 3 },
    { type: 'vowels', header: 'VOWELS', val: 'ONLY 2', check: (w) => vowelCount(w) === 2 },
    { type: 'vowels', header: 'VOWELS', val: 'ONLY 1', check: (w) => vowelCount(w) === 1 },
    // its shape
    { type: 'structure', header: 'FORMAT', val: '2 WORDS', check: (w) => w.trim().includes(' ') },
    { type: 'structure', header: 'FORMAT', val: 'DOUBLE', check: (w) => /(.)\1/.test(clean(w)) },
    { type: 'structure', header: 'EVERY LETTER', val: 'ONCE', check: (w) => { const c = clean(w); return new Set(c).size === c.length; } },
];

// ── Randomness ──────────────────────────────────────────────────────────────
// Seeded so a run can be replayed; `makeRng()` with no seed is just random.
// Integer arithmetic throughout (mulberry32), never Math.sin: the Daily deals
// the same cards to everyone only if the same seed runs the same on every
// browser's engine, and the maths library's sine is not promised to.

export function makeRng(seed = Math.floor(Math.random() * 4294967296)) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// ── Card generation ─────────────────────────────────────────────────────────

// Every word a prompt accepts. A walk over the whole encyclopedia, so it is
// worked out once per prompt and kept: the data does not change in a session.
const poolCache = new Map();
function targetPool(prompt) {
    const key = `${prompt.type}:${prompt.val}`;
    const hit = poolCache.get(key);
    if (hit) return hit;
    const { megaDB, Encyclopedia } = buildIndex();
    const pool = [];
    if (prompt.type === 'cat') {
        const have = new Set();
        for (const w of megaDB[prompt.val] || []) if (!have.has(w)) { have.add(w); pool.push(w); }
        for (const w in Encyclopedia) {
            if (!have.has(w) && Encyclopedia[w].categories.includes(prompt.val)) { have.add(w); pool.push(w); }
        }
    } else {
        for (const w in Encyclopedia) {
            if (Encyclopedia[w].tags.includes(prompt.val)) pool.push(w);
        }
    }
    poolCache.set(key, pool);
    return pool;
}

// A new rule may not duplicate an existing one, nor exclude a letter that
// another rule requires.
export function compatible(candidate, active) {
    const positional = ['pos_start', 'pos_end', 'has_char', 'also_has'];
    const family = (t) => (t === 'end_class' ? 'pos_end' : t); // one rule about the ending
    for (const rule of active) {
        if (family(candidate.type) === family(rule.type)) return false;
        // must-not-have against must-have, the same letter
        if (rule.type === 'no_char' && positional.includes(candidate.type) && rule.val === candidate.val) return false;
        if (candidate.type === 'no_char' && positional.includes(rule.type) && candidate.val === rule.val) return false;
        // "also has R" on a card that already says R somewhere says nothing new
        if (candidate.type === 'also_has' && positional.includes(rule.type) && candidate.val === rule.val) return false;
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
// gaps grow (8, 8, then 25) so the last step is a long run's reward.

const WARMUP_MEMORY = 12;   // the first card of a run skips the prompts of the last run's early cards
export const WARMUP_CARDS = 5;
export const EARLY_CARDS = 12;   // the stretch of a run that steers clear of the last few runs' pairs  // tier-1 prompts, STARTS WITH, no extra rules
export const RULE_2_AT = 8;     // second rule, 5x
export const RULE_3_AT = 16;    // third rule, 25x
export const RULE_4_AT = 41;    // fourth rule, 125x: after 25 cards at three

// How hard a prompt is to answer cold. 1: concrete, instant recall. 2: concrete
// but narrower, or a physical property you can picture. 3: situational or
// abstract, needs a lateral step. Anything unlisted is a 2.
const TIER = {
    1: ['Animals', 'Fruit', 'Food', 'Vegetables', 'Clothing', 'Countries', 'Sports', 'Jobs',
        'Colours', 'Body', 'Vehicles', 'Drinks', 'Desserts', 'Weather', 'Birds', 'Rooms', 'Furniture', 'Toys', ...popTier1],
    3: ['late_excuse', 'expensive', 'smelly', 'sticky', 'tech', 'scary', 'sleepy', 'wedding',
        'beach', 'toolbox', 'pizza', 'garden', 'winter', 'wallet', ...popTier3],
};
// knowledge categories are tier 2: at their everyday level they are household names
const tierOf = (p) => (TIER[1].includes(p.val) ? 1 : KNOWLEDGE.has(p.val) ? 2 : TIER[3].includes(p.val) ? 3 : 2);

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
    const scale = multiplier >= 125 ? 3.5 : multiplier >= 25 ? 3 : multiplier >= 5 ? 2 : 1;
    const base = Math.max(140, 200 - 4 * Math.max(0, cardsCleared - WARMUP_CARDS));
    return base * scale;
}

// The drain hurries. A card's first seconds go at the tick's rate; past a grace
// the rate grows, so sitting on a card costs more the longer it goes on - and
// once the card is on the floor and the bank is bleeding, a big bank is no
// longer a long rest: the same seconds of dithering take ever more of it.
// At 25x: the card lasts ~27 s instead of 42; a 12,000 bank sat on is gone in
// about a minute instead of four.
export const DRAIN_GRACE = 8;    // seconds a card drains at its base rate
export const DRAIN_DOUBLE = 12;  // seconds past that for the rate to grow by another base rate (x2 at 20 s, x3 at 32 s)
export const DRAIN_MAX = 5;      // the rate never passes this many times the base
export const hurryFor = (secondsOnCard = 0) => Math.min(DRAIN_MAX, 1 + Math.max(0, secondsOnCard - DRAIN_GRACE) / DRAIN_DOUBLE);

// How the drain shows: `step` points every `ms`. A countdown, not a skip: from
// 25x the step is a fifth of the multiplier (5s, then 25s), and the hurry comes
// as faster ticks, not bigger ones. Only once the ticks would come faster than
// the eye follows (TICK_FLOOR) does the step grow instead, to keep the rate.
const TICK_FLOOR = 50;
export function drainFor(multiplier, cardsCleared = 0, secondsOnCard = 0) {
    const unit = multiplier >= 25 ? multiplier / 5 : multiplier;
    const ms = (tickMsFor(multiplier, cardsCleared) * unit) / multiplier / hurryFor(secondsOnCard);
    if (ms >= TICK_FLOOR) return { ms, step: unit };
    return { ms: TICK_FLOOR, step: Math.round((unit * TICK_FLOOR) / ms) };
}

// The first few cards are a warm-up, so people get into the flow before the
// game asks anything of them: a tier-1 category, always STARTS WITH, and a
// letter with at least two well-known answers, so the first thing that comes
// to mind is usually right. No extra constraints.
// The opening cards. Variety matters most here (they are what a player sees
// every single run), so: a tier-1 prompt not opened with lately, and a first
// letter drawn evenly from every letter with at least WARMUP_ANSWERS short,
// well-known answers, skipping prompt + letter pairs the last few runs began
// with. `history` is those pairs ("val|L"), newest last; the screen keeps it.
function drawWarmupCard(rng, recent = [], history = [], first = false) {
    const easy = PROMPTS.filter((p) => tierOf(p) === 1);
    const pairs = new Set(history);
    // the first card also stays off the prompts the last run opened with
    const lately = first ? new Set(history.slice(-WARMUP_MEMORY).map((h) => h.split('|')[0])) : new Set();
    const pool = easy.filter((p) => !lately.has(p.val));
    for (let attempt = 0; attempt < 16; attempt++) {
        const prompt = pickPrompt(rng, pool.length ? pool : easy, recent);
        const core = coreFor(prompt).filter((w) => w.length <= 8);
        const byLetter = {};
        for (const w of core) (byLetter[w[0]] ||= []).push(w);
        let letters = Object.keys(byLetter).filter((l) => byLetter[l].length >= WARMUP_ANSWERS);
        const unseen = letters.filter((l) => !pairs.has(`${prompt.val}|${l.toUpperCase()}`));
        if (unseen.length) letters = unseen;
        else if (attempt < 8) continue; // every letter of this prompt opened lately: try another prompt
        if (!letters.length) continue;
        const letter = letters[Math.floor(rng() * letters.length)];
        const options = byLetter[letter];
        return {
            prompt,
            rule: LETTER_RULES[0],
            letter: letter.toUpperCase(),
            constraints: [],
            target: options[Math.floor(rng() * options.length)],
            multiplier: multiplierFor(0),
            known: options.length,
        };
    }
    return drawStandardCard(rng, 0, recent); // data guard; should not happen
}

export function drawCard(rng, cardsCleared = 0, recent = [], opts = {}) {
    if (cardsCleared < WARMUP_CARDS) return drawWarmupCard(rng, recent, opts.openers || [], cardsCleared === 0);
    return drawStandardCard(rng, cardsCleared, recent, opts);
}

function pickPrompt(rng, list, recent) {
    const seen = new Set(recent.map((c) => c.prompt?.val));
    const fresh = list.filter((p) => !seen.has(p.val));
    const from = fresh.length ? fresh : list;
    return from[Math.floor(rng() * from.length)];
}

// ── Fair cards ──────────────────────────────────────────────────────────────
// Two vocabularies, deliberately. The game ACCEPTS a huge library (every dog
// breed, every film, both spellings), but it only ASKS what a player can be
// expected to know: a card is built from a category's well-known core (the
// first CORE_N of its curated list, which are written most-famous-first; single
// words, 3-12 letters; minus the accepted-but-obscure words in core.js), and it is only dealt if at least MIN_ANSWERS of those
// well-known words fit ALL its rules. "An animal, starts with D, no I" passes
// (dog, duck, deer, donkey); a card only "dachshund" could answer never appears.
const CORE_N = 45;
const CORE_N_HARD = 120;      // the hard level reaches this far into a curated list
const MIN_ANSWERS = 4;        // no extra rule, or one or two: a real choice of easy answers
const MIN_ANSWERS_HARD = 3;   // three or four rules at once: still more than one way in
const WARMUP_ANSWERS = 4;
const ROOMY = 2;              // a card this many answers above its floor is taken at once
// Knowledge categories: fair to most players only with a gentle card. They need
// more famous answers and take at most one extra rule (painters, composers,
// scientists, gods, elements, code). They come only late (see drawStandardCard).
const KNOWLEDGE = new Set(Object.keys(famousCore)); // the categories with two levels (core.js)
const MIN_ANSWERS_KNOWLEDGE = 5;
const HARD_AT = 12000;          // points before a knowledge card may appear at all
const coreCache = new Map();
export function coreFor(prompt, hard = false) {
    const key = prompt.val + (hard ? ':hard' : '');
    if (coreCache.has(key)) return coreCache.get(key);
    const accepted = new Set(targetPool(prompt).map((w) => w.toLowerCase().trim()));
    // a category reads its common list; a "found in" tag reads its own tag list
    const curated = commonWordsMap[prompt.val] || moreCommon[prompt.val] || popCommon[prompt.val] || moreTags[prompt.val] || popTags[prompt.val] || [];
    const skip = new Set(notCore[prompt.val] || []);
    // the curated list's famous first entries, then the extra well-known words of core.js
    // Two levels. Everyday: a category's famous first entries (a knowledge category:
    // only its household names). Hard: deeper into the curated list (a knowledge
    // category: its fuller hand-picked list) - dealt only late in a long run.
    const knowledge = KNOWLEDGE.has(prompt.val);
    const base = knowledge ? (hard ? [] : famousCore[prompt.val]) : curated.slice(0, hard ? CORE_N_HARD : CORE_N);
    const extra = knowledge && !hard ? [] : moreCore[prompt.val] || [];
    const core = [...new Set([...base, ...extra, ...(prompt.type === 'tag' ? moreCoreTags[prompt.val] || [] : [])].map((w) => w.toLowerCase().trim()))].filter((w) => {
        const len = clean(w).length;
        // up to 12 letters: dinosaurs and elements are long, and a long famous word is still famous
        return accepted.has(w) && !skip.has(w) && len >= 3 && len <= 12 && !w.includes(' ') && !w.includes('-');
    });
    // one entry per word however it is spelled (rem / r.e.m.) and in either number
    // (boot / boots), so a card is never counted fair on one word twice over
    const seen = new Set();
    const unique = core.filter((w) => {
        const c = clean(w);
        if (seen.has(c) || (c.endsWith('s') && seen.has(c.slice(0, -1))) || (c.endsWith('es') && seen.has(c.slice(0, -2))) || seen.has(c + 's') || seen.has(c + 'es')) return false;
        seen.add(c);
        return true;
    });
    coreCache.set(key, unique);
    return unique;
}
const fits = (w, rule, letter, constraints) => rule.check(w, letter) && constraints.every((c) => c.check(w));
/* The well-known answers a card has: core words that pass all its rules, most famous first. */
export function knownAnswers(card) {
    return coreFor(card.prompt, !!card.hard).filter((w) => fits(w, card.rule, card.letter.toLowerCase(), card.constraints));
}

function drawStandardCard(rng, cardsCleared, recent = [], { score = 0, used = null, openers = [] } = {}) {
    const wantRun = cardsCleared >= RULE_4_AT ? 3 : cardsCleared >= RULE_3_AT ? 2 : cardsCleared >= RULE_2_AT ? 1 : 0; // extra rules the run has earned
    // The deck: the categories this stage admits, fresh ones first (none repeats
    // in a run while another is left). Knowledge categories come at their
    // everyday level - household names (Picasso, Einstein) - like any other
    // card, with at most one extra rule but the run's full value. Their hard level (the fuller
    // lists) appears only past HARD_AT points, and only once every category is
    // used up: a new kind of card instead of a repeat, never a hurdle.
    const everyday = deckFor(rng, cardsCleared);
    const fresh = used ? everyday.filter((p) => !used.has(p.val)) : everyday;
    let deck = fresh;
    let hardMode = false;
    if (!fresh.length) {
        // past HARD_AT: every category again, at its hard level (knowledge ones gently)
        const hard = score >= HARD_AT ? deckFor(rng, cardsCleared).concat(PROMPTS.filter((p) => KNOWLEDGE.has(p.val))).filter((p, i, a) => a.indexOf(p) === i && !used?.has(p.val + ':hard')) : [];
        hardMode = hard.length > 0;
        deck = hardMode ? hard : everyday;
    }
    const last = recent[recent.length - 1];
    let best = null;   // the roomiest card with every rule the run has earned
    let short = null;  // fallback: a card with fewer rules

    // early on, skip the prompt + letter pairs the last few runs already had
    const seenPairs = cardsCleared < EARLY_CARDS ? new Set(openers) : null;
    let lastPrompt = null;
    for (let attempt = 0; attempt < 48; attempt++) {
        // a new prompt every few attempts, so one thin category cannot stall the deal
        const prompt = attempt % 4 === 0 || !lastPrompt ? pickPrompt(rng, deck, recent) : lastPrompt;
        lastPrompt = prompt;
        const knowledge = KNOWLEDGE.has(prompt.val);
        const want = knowledge ? Math.min(1, wantRun) : wantRun;
        const hard = hardMode;
        const need = hard && knowledge ? MIN_ANSWERS_KNOWLEDGE : want >= 2 ? MIN_ANSWERS_HARD : MIN_ANSWERS;
        const core = coreFor(prompt, hard);
        if (core.length < need) continue;
        // Letter rule: slides from all STARTS WITH toward half as the run goes on.
        const rule = pickRule(rng, cardsCleared);
        let target, letter;
        if (rule.id === 'start' || rule.id === 'end') {
            // the letter first, evenly among those with enough well-known answers, then a
            // target under it (picking the target first lets a big letter, like C for
            // vegetables, win most deals)
            const at = (w) => (rule.id === 'start' ? w[0] : w[w.length - 1]);
            const byLetter = {};
            for (const w of core) (byLetter[at(w)] ||= []).push(w);
            let open = Object.keys(byLetter).filter((l) => byLetter[l].length >= need);
            const unseen = seenPairs ? open.filter((l) => !seenPairs.has(`${prompt.val}|${l.toUpperCase()}`)) : open;
            if (unseen.length) open = unseen;
            else if (seenPairs && attempt < 24) { lastPrompt = null; continue; } // a one-letter category the last runs already had: another prompt
            if (!open.length) continue;
            letter = open[Math.floor(rng() * open.length)];
            const under = byLetter[letter];
            target = under[Math.floor(rng() * under.length)];
        } else {
            target = core[Math.floor(rng() * core.length)];
            const letters = target.replace(/[^a-z]/g, '');
            letter = letters[Math.floor(rng() * letters.length)] || 'a';
        }
        // the same rule and letter as the card before: try again
        if (last && last.rule?.id === rule.id && last.letter === letter.toUpperCase()) continue;

        // the extra rules: chosen from those the target passes, and only if enough
        // well-known words still fit once they are added
        const active = [{ type: rule.type, val: letter.toUpperCase() }];
        const constraints = [];
        let pool = core.filter((w) => fits(w, rule, letter, []));
        if (pool.length < need) continue;
        const options = EXTRA_CONSTRAINTS.filter((c) => c.check(target));
        for (let k = 0; k < want; k++) {
            // the rules that keep enough answers, weighted toward those that keep more
            const viable = options
                .filter((c) => !constraints.includes(c) && compatible(c, active))
                .map((c) => ({ c, left: pool.filter((w) => c.check(w)).length }))
                .filter((x) => x.left >= need);
            if (!viable.length) break;
            let total = 0; for (const x of viable) total += x.left * x.left;
            let r = rng() * total, picked = viable[viable.length - 1].c;
            for (const x of viable) { r -= x.left * x.left; if (r <= 0) { picked = x.c; break; } }
            constraints.push(picked); active.push(picked);
            pool = pool.filter((w) => picked.check(w));
        }
        // a knowledge card keeps to one extra rule but is worth what the run has earned
        const multiplier = multiplierFor(knowledge ? Math.max(constraints.length, wantRun) : constraints.length);
        const card = { prompt, rule, letter: letter.toUpperCase(), constraints, target, multiplier, known: pool.length, hard };
        if (constraints.length === want) {
            if (pool.length >= need + (want ? ROOMY : 0)) return card; // roomy (a plain letter card's floor is choice enough): take it
            if (!best || pool.length > best.known) best = card;     // tight: keep looking a little
            continue;
        }
        // a card with fewer rules than the run has earned is a last resort
        if (!short || constraints.length > short.constraints.length) short = card;
    }
    return best || short || drawWarmupCard(rng, recent);
}

// The rules on a card, in the order of the word they ask for: what it starts
// with on the left, what it ends with on the right, everything else between -
// so a card reads the way the word is written. The letter rule keeps its
// accent wherever it lands; otherwise the deal's order holds.
export function rulesInOrder(card) {
    const all = [
        { label: card.rule.label, value: card.letter, type: card.rule.type, accent: true },
        ...card.constraints.map((c) => ({ label: c.header, value: c.val, type: c.type, accent: false })),
    ];
    const rank = (r) => (r.type === 'pos_start' ? 0 : r.type === 'pos_end' || r.type === 'end_class' ? 2 : 1);
    return all.map((r, i) => [r, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([r]) => r);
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

// `fits`, when given, is the card's letter rule and constraints: a misspelling only counts when the
// word it is a misspelling OF passes them. Without it, "tomatoe" on a vegetables card that wants an
// E at the end sailed through - the E satisfied the rule, and the typo tolerance read the rest as
// tomato. The typed word must still pass the rules itself (checkWord sees to that first).
// `exact` leaves the typo allowance out: the word as typed, or nothing.
function inDictionary(prompt, input, fits = null, exact = false) {
    const { megaDB, Encyclopedia } = buildIndex();
    const needle = clean(input.toLowerCase());
    const budget = exact ? 0 : typoBudget(needle.length);
    // the word and its other spellings (colour / color, doughnut / donut, aubergine / eggplant)
    const needles = [needle, ...variants(input).map((v) => clean(v))];

    // Tolerate a stray plural in either direction - but a form the book does not list has to be
    // a word in its own right (carrot for a listed carrots), unless the listed form passes the
    // card's rules anyway. "tomatoe" is a listed "tomatoes" less an s, and not a word: no.
    const plural = (candidate, n) =>
        (n.endsWith('s') && candidate === n.slice(0, -1)) ||
        candidate + 's' === n ||
        candidate === n + 's' || candidate === n + 'es'; // "sprint" for a listed "sprints"
    const matchOne = (candidate, n) => candidate === n || (plural(candidate, n) && (!fits || fits(candidate) || inLexicon(n)));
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
    // a real word is never read as a typo of another (steak is not teak, table is not sable)
    if (lexiconReady() && !input.trim().includes(' ') && isWord(input)) return false;
    return candidates.some((c) => within(needle, c, budget) && (!fits || fits(c)));
}

// Two separate verdicts, deliberately:
//   `fits`   — is this word a member of the prompt's set? Fuzzy, and the thing
//              the player may legitimately override when our dictionary is thin.
//   `breaks` — does it violate a letter or constraint rule? Objective, checked
//              against the typed word, and never overridable.
// `exact` is for a word still being typed (a right word enters itself): right as it stands, letter for
// letter, or not yet. The typo allowance is for a word the player has sent - with it, "banan" would be
// taken before the last a. An exact miss says only that: no message worked out, no suggestion.
export function checkWord(card, raw, { exact = false } = {}) {
    const word = raw.trim().toLowerCase();
    if (!word) return null;

    const letter = card.letter.toLowerCase();
    if (!card.rule.check(word, letter)) {
        return { ok: false, overridable: false, message: `Must ${card.rule.demand} ${card.letter}` };
    }
    for (const c of card.constraints) {
        if (!c.check(word)) {
            return { ok: false, overridable: false, message: `${c.header}: ${c.val}` };
        }
    }
    const fits = (w) => card.rule.check(w, letter) && card.constraints.every((c) => c.check(w));
    if (!inDictionary(card.prompt, word, fits, exact)) {
        // the learning dictionary: a word this device stood by, or one enough players have
        if (learned(card.prompt.val, word)) return { ok: true, overridable: false, message: '', learned: true };
        if (exact) return { ok: false, overridable: false, message: '' };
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
/* A card that has been through JSON has lost its checks (a duel's joiner gets its cards from the host).
   Put them back, from the rule's id and each constraint's header and value; null if one is not ours. */
export function reviveCard(card) {
    if (!card || typeof card.rule?.check === 'function') return card;
    const rule = LETTER_RULES.find((r) => r.id === card.rule?.id);
    const constraints = (card.constraints || []).map((c) => EXTRA_CONSTRAINTS.find((x) => x.header === c.header && x.val === c.val));
    if (!rule || constraints.some((c) => !c)) return null;
    return { ...card, rule, constraints };
}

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
// A prompt's words a player knows: its curated common list where it has one, else all of them. Kept per prompt.
const everydayCache = new Map();
function everydayWords(p) {
    const key = `${p.type}:${p.val}`;
    if (everydayCache.has(key)) return everydayCache.get(key);
    const curated = commonWordsMap[p.val] || moreCommon[p.val] || popCommon[p.val];
    const pool = targetPool(p);
    let out = pool;
    if (curated) {
        const known = new Set(curated);
        const common = pool.filter((w) => known.has(w.toLowerCase().trim()));
        if (common.length >= 6) out = common;
    }
    everydayCache.set(key, out);
    return out;
}

export function optionsFor(card, rng, n = 4) {
    const target = card.target.toLowerCase().trim();
    const seen = new Set([target]);
    const usable = (w) => {
        const c = w.toLowerCase().trim();
        const len = clean(c).length;
        return len >= 3 && len <= 11 && !c.includes('-') && !seen.has(c) && !checkWord(card, c)?.ok;
    };
    // A random usable word from a list. Checking a word is the costly part, so
    // words are drawn at random and checked one by one; only a list that keeps
    // turning up answers and repeats is filtered whole.
    const pick = (list) => {
        let w = null;
        for (let i = 0; i < 24 && list.length && !w; i++) {
            const c = list[Math.floor(rng() * list.length)];
            if (usable(c)) w = c;
        }
        if (!w) {
            const fresh = list.filter(usable);
            if (!fresh.length) return null;
            w = fresh[Math.floor(rng() * fresh.length)];
        }
        w = w.toLowerCase().trim();
        seen.add(w);
        return w;
    };
    // Decoys should be words a player knows - "cerastes" is a snake, but as a
    // decoy it is just noise - so each category's curated common list is
    // preferred, and the whole pool is the fallback.
    const everyday = everydayWords;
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
// The hint: the answer as tiles, one per letter, so the length is plain to see.
// The letter the card already gives sits in its place; of the rest, every other
// one is shown, spread across the word - "mules" on a STARTS WITH M card reads
// M _ L _ S - never the whole word, and never a bare prefix that says nothing.
// Returns words of tiles: [[{ ch, shown }], ...].
export function hintFor(word, card = null) {
    const w = word.toLowerCase().trim();
    const idx = [...w].map((c, i) => (/[a-z0-9]/.test(c) ? i : -1)).filter((i) => i >= 0);
    const given = new Set();
    if (card) {
        const l = card.letter.toLowerCase();
        if (card.rule.id === 'start') given.add(idx[0]);
        else if (card.rule.id === 'end') given.add(idx[idx.length - 1]);
        else { const at = w.indexOf(l); if (at >= 0) given.add(at); }
    }
    const rest = idx.filter((i) => !given.has(i));
    const shown = new Set(given);
    rest.forEach((i, k) => { if (k % 2 === 1) shown.add(i); });
    // a short word with nothing given still gets one letter, and never all of them
    if (shown.size === 0 && rest.length) shown.add(rest[Math.floor(rest.length / 2)]);
    if (shown.size >= idx.length && rest.length) shown.delete(rest[rest.length - 1]);
    return w.split(/\s+/).reduce((out, part, n, parts) => {
        const start = parts.slice(0, n).join(' ').length + (n ? 1 : 0);
        out.push([...part].map((ch, j) => ({ ch: ch.toUpperCase(), shown: shown.has(start + j) || !/[a-z0-9]/.test(ch) })));
        return out;
    }, []);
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
