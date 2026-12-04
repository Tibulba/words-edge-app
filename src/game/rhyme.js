import { variants } from './spelling';
import { blocked } from './blocklist';
import { isWord } from './lexicon';
import { learned } from './sage';
import { EXTRA_CONSTRAINTS, compatible, multiplierFor, WARMUP_CARDS, RULE_2_AT, RULE_3_AT, RULE_4_AT } from './engine';
import { asset } from '../lib/base';

/*
 * Fool's mode: "Rhymes with". The card shows a word; the answer is any word
 * that rhymes with it. The fool speaks in rhyme, and nothing here counts.
 *
 * The rhyme book (public/words/rhymes.txt, built by scripts/rhymes.mjs from the
 * CMU Pronouncing Dictionary) groups words by RHYME TAIL: the sounds from the
 * last stressed vowel to the end, "AY T" for light. Two words rhyme when they
 * share a tail - or share a LOOSE tail, which hears the way much of Britain
 * does: an r after a vowel is not sounded (saw / more, comma / bomber). The
 * game has no region, so either ear is enough.
 *
 * A card is shaped like the game's own cards, so the run, the tower and the
 * rules strip take it as it is: `rule` is RHYMES WITH and `letter` is the
 * word; extra rules arrive at the game's own thresholds and multiply the same
 * way. Fetched once, the first time Fool's mode opens.
 */
const SRC = asset('/words/rhymes.txt');
let book = null;      // { tails: Map(word -> [tail]), groups: Map(tail -> { fam, rest }), alone: Set, levels: [[], [], []] }
let loading = null;

function parse(text) {
    const tails = new Map(), groups = new Map(), alone = new Set(), levels = [[], [], []];
    for (const line of text.split('\n')) {
        if (!line) continue;
        const [key, a = '', b = ''] = line.split('\t');
        if (key[0] === '@') { levels[Number(key[1]) - 1] = a.split(' ').filter(Boolean); continue; }
        if (key === '!') { for (const w of a.split(' ')) if (w) alone.add(w); continue; }
        const fam = a.split(' ').filter(Boolean), rest = b.split(' ').filter(Boolean);
        groups.set(key, { fam, rest });
        for (const w of fam) { const t = tails.get(w); if (t) t.push(key); else tails.set(w, [key]); }
        for (const w of rest) { const t = tails.get(w); if (t) t.push(key); else tails.set(w, [key]); }
    }
    return { tails, groups, alone, levels };
}

/* Fetch the book. Resolves true when it is in hand, false if it could not be had. */
export function loadRhymes() {
    if (book) return Promise.resolve(true);
    if (!loading) {
        loading = fetch(SRC)
            .then((r) => (r.ok ? r.text() : Promise.reject(new Error('no book'))))
            .then((t) => { book = parse(t); if (!book.levels[0].length) { book = null; throw new Error('empty book'); } return true; })
            .catch(() => { loading = null; return false; });
    }
    return loading;
}
export const rhymesReady = () => !!book;

// ── hearing ─────────────────────────────────────────────────────────────────
const VOWELS = new Set(['AA', 'AE', 'AH', 'AO', 'AW', 'AY', 'EH', 'ER', 'EY', 'IH', 'IY', 'OW', 'OY', 'UH', 'UW']);
// The loose tail: an r after a vowel goes unsounded unless a vowel follows
// (more -> AO, like saw; here -> IY AH, like idea), and a weak vowel after the
// stressed one is just a weak vowel (bomber / comma, rabbit / habit).
function loose(tail) {
    const p = tail.split(' '), out = [];
    for (let i = 0; i < p.length; i++) {
        const x = p[i], prev = out[out.length - 1], next = p[i + 1];
        if (x === 'R' && i > 0 && VOWELS.has(p[i - 1]) && !(next && VOWELS.has(next))) {
            if (p[i - 1] === 'AO') continue;                                 // more / saw
            if (p[i - 1] === 'AA') { if (!next) continue; out.push('R'); continue; } // far / spa, but heart is not hot
            if (prev === 'IH' || prev === 'IY') out[out.length - 1] = 'IY';  // here / idea
            out.push('AH');
            continue;
        }
        if (i > 0 && (x === 'ER' || x === 'IH')) { out.push('AH'); continue; }
        out.push(x);
    }
    return out.join(' ');
}
const share = (a, b) => a.some((x) => b.includes(x));
function rhymes(a, b) {
    return share(a, b) || share(a.map(loose), b.map(loose));
}

const squash = (w) => w.toLowerCase().replace(/[^a-z]/g, '');
/* The tails of a typed word: its own, or those of its other spelling (colour / color). null if the book cannot hear it. */
function tailsOf(raw) {
    const w = squash(raw);
    if (!book || !w) return null;
    if (book.tails.has(w)) return book.tails.get(w);
    for (const v of variants(w)) { const t = book.tails.get(squash(v)); if (t) return t; }
    return null;
}
const sameWord = (a, b) => a === b || variants(a).map(squash).includes(b);

// ── the cards ───────────────────────────────────────────────────────────────
// The extra rules that make sense on a rhyme: a rhyme already settles how a
// word ends, so nothing about endings; and a rhyme is one word.
const RHYME_RULES = EXTRA_CONSTRAINTS.filter((c) => ['no_char', 'also_has', 'len', 'structure'].includes(c.type) && c.val !== '2 WORDS');
const startsWith = (x) => ({ type: 'pos_start', header: 'STARTS WITH', val: x.toUpperCase(), check: (w) => squash(w).startsWith(x) });

const MIN_FAMILIAR = 2;   // well-known answers a card must leave, whatever its rules
const ramp = (x, from, to) => Math.min(1, Math.max(0, (x - from) / (to - from)));

/* The well-known answers a card has: familiar rhymes that pass its rules. */
export function rhymeAnswers(card) {
    const g = book?.groups.get(card.tail);
    if (!g) return [];
    return g.fam.filter((w) => !sameWord(card.word, w) && !blocked(w) && card.constraints.every((c) => c.check(w)));
}

function rulesFor(rng, word, tail, want) {
    const fam = book.groups.get(tail).fam.filter((w) => !sameWord(word, w) && !blocked(w));
    const active = [];
    const left = () => fam.filter((w) => active.every((c) => c.check(w)));
    for (let tries = 0; tries < 80 && active.length < want; tries++) {
        // one in three is a first letter taken from an answer; the rest come from the game's own rules
        const pool = left();
        const c = rng() < 0.34 ? startsWith(pool[Math.floor(rng() * pool.length)][0]) : RHYME_RULES[Math.floor(rng() * RHYME_RULES.length)];
        if (active.some((a) => a.header === c.header && a.val === c.val) || !compatible(c, active)) continue;
        // a rule the word under the rhyme already breaks or keeps says little: it must split the answers
        const after = pool.filter((w) => c.check(w));
        if (after.length < MIN_FAMILIAR || after.length === pool.length) continue;
        active.push(c);
    }
    return active;
}

/*
 * Deal a rhyme card. `cleared` sets how hard: easy words to begin with, the
 * middle and hard ones phased in, and an extra rule at each of the game's
 * thresholds. `used` (a Set) holds the words and tails already dealt this run.
 */
export function drawRhymeCard(rng, cleared = 0, used = new Set()) {
    if (!book) return null;
    const want = cleared >= RULE_4_AT ? 3 : cleared >= RULE_3_AT ? 2 : cleared >= RULE_2_AT ? 1 : 0;
    let best = null;
    for (let tries = 0; tries < 40; tries++) {
        const lvl = cleared < WARMUP_CARDS ? 0 : rng() < ramp(cleared, 12, 30) * 0.5 ? 2 : rng() < ramp(cleared, WARMUP_CARDS - 1, 14) * 0.6 ? 1 : 0;
        const list = book.levels[lvl];
        const word = list[Math.floor(rng() * list.length)];
        const tail = book.tails.get(word)?.[0];
        if (!tail || used.has(word) || used.has('~' + tail)) continue; // not the same word, nor the same rhyme, twice in a run
        const constraints = rulesFor(rng, word, tail, want);
        const card = {
            kind: 'rhyme', word, tail,
            prompt: { type: 'rhyme', val: `rhyme:${word}`, label: `Rhymes with ${word}` },
            rule: { id: 'rhyme', type: 'rhyme', label: 'RHYMES WITH', demand: 'rhyme with' },
            letter: word.toUpperCase(),
            constraints,
            multiplier: multiplierFor(constraints.length),
        };
        card.target = rhymeAnswers(card)[0] || word;
        if (constraints.length === want) { best = card; break; }
        if (!best || constraints.length > best.constraints.length) best = card;
    }
    if (best) { used.add(best.word); used.add('~' + best.tail); }
    return best;
}

/*
 * Judge an answer. { ok, message, overridable } as the game's own checkWord:
 * `overridable` is a real word the book cannot hear, which the player may
 * stand by (S.A.G.E. keeps it under "Rhymes with <word>").
 */
export function checkRhyme(card, raw) {
    const typed = raw.trim().toLowerCase();
    const w = squash(typed);
    if (!w || !book) return null; // nothing typed, or no book to judge by
    if (sameWord(card.word, w)) return { ok: false, overridable: false, message: 'That is the word itself' };
    for (const c of card.constraints) {
        if (!c.check(typed)) return { ok: false, overridable: false, message: `${c.header}: ${c.val}` };
    }
    const mine = tailsOf(w);
    if (mine) {
        const theirs = book.tails.get(card.word) || [card.tail];
        return rhymes(mine, theirs) ? { ok: true, overridable: false, message: '' } : { ok: false, overridable: false, message: `Doesn't rhyme with ${card.word}` };
    }
    if (book?.alone.has(w)) return { ok: false, overridable: false, message: `Doesn't rhyme with ${card.word}` };
    if (learned(card.prompt.val, typed)) return { ok: true, overridable: false, message: '', learned: true };
    const known = isWord(typed);
    return { ok: false, overridable: known, message: known ? 'Not in our rhyme book' : 'Not a word we know' };
}

/* For the console: how big the book is. */
export const rhymeStats = () => (book ? { words: book.tails.size + book.alone.size, tails: book.groups.size, cards: book.levels.map((l) => l.length) } : null);
