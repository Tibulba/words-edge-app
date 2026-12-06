/*
 * The Words Edge arcana: one tarot card per finished run, chosen by how the
 * run went. Rarer cards need a particular kind of run, so people replay to
 * collect. Earned cards are kept in localStorage on that browser.
 *
 * A run can only end one way (skipping down to zero), so the number that
 * matters is the peak score, not the final one. Every trigger below reads
 * from the stats WordsEdge gathers as it goes.
 *
 * The card itself is set in code (components/ArcanaCard.jsx): one frame, one
 * layout, the words below. A card's own part is its picture, `art`: the
 * illustration alone, cut by scripts/arcana-art.py out of the card as it was
 * first drawn (scripts/arcana). A card with no `art` is the same card with
 * nothing in the middle. (`crop` is for the social image: where its band
 * should start, when lower than the default catches the picture better.)
 *
 * A `|` in a reading is where the card turns the line. Everything else gets
 * the reading without it; the card gets `lines`.
 */
import { asset } from '../lib/base';

export const ARCANA = [
    // Numerals are the ones the cards were drawn with (so they are not a
    // clean sequence, and The Hierophant shares V with The Hyphenated Man).
    { id: 'fools-cap', numeral: '0', name: "The Fool's Cap", reading: 'Every word you know | was on a blank page once.', earn: 'Your first run', art: '/assets/arcana/fools-cap.webp' },
    { id: 'wordsmith', numeral: 'I', name: 'The Wordsmith', reading: 'Faster than the thought | behind it.', earn: 'A card cleared in under 3 seconds', art: '/assets/arcana/the-wordsmith.webp' },
    { id: 'which', numeral: 'II', name: 'The Which', reading: 'Knew which. Every time.', earn: 'No hints all run', art: '/assets/arcana/the-which.webp' },
    { id: 'wheel', numeral: 'III', name: 'The Wheel of Phrase', reading: 'Another way to say it. | And another. And another.', earn: 'Reached the 25× multiplier', art: '/assets/arcana/the-wheel-of-phrase.webp' },
    { id: 'strength', numeral: 'IV', name: 'Strength of Character', reading: 'The value kept bleeding. | You kept writing.', earn: '15 or more cards cleared', art: '/assets/arcana/strength-of-character.webp' },
    { id: 'hyphenated', numeral: 'V', name: 'The Hyphenated Man', reading: 'Struck through, moved on. | The page held.', earn: '3 or more skips, still finished above 100', art: '/assets/arcana/the-hyphenated-man.webp' },
    { id: 'towel', numeral: 'VI', name: 'The Towel', reading: 'One letter. The whole line.', earn: 'Out on a single 25× card', art: '/assets/arcana/the-towel.webp', crop: 0.18 },
    { id: 'deadline', numeral: 'VII', name: 'Deadline', reading: 'The full stop. | Start another sentence.', earn: 'Score hit exactly 0', art: '/assets/arcana/deadline.webp', crop: 0.27 },
    { id: 'advocate', numeral: 'VIII', name: "The Devil's Advocate", reading: 'Every word means | what you say it means.', earn: 'Your first "I don\'t care, I\'m right"', art: '/assets/arcana/the-devils-advocate.webp' },
    { id: 'asterisk', numeral: 'XVII', name: 'The Asterisk', reading: 'Dog-ear this page.', earn: 'A new personal best', art: '/assets/arcana/the-asterisk.webp', crop: 0.2 },
    { id: 'pun', numeral: 'X', name: 'The Pun', reading: 'The first letter | gets the gold.', earn: 'A peak score over 1,000', art: '/assets/arcana/the-pun.webp' },
    { id: 'last-word', numeral: 'XI', name: 'The Last Word', reading: 'Nothing | to add.', earn: 'A peak score over 5,000', art: '/assets/arcana/the-last-word.webp' },
    { id: 'hierophant', numeral: 'V', name: 'The Hierophant', reading: 'Three rules. One word. | Ordained.', earn: 'Cleared a card carrying three letter rules at once', art: '/assets/arcana/the-hierophant.webp' },
    { id: 'hanged-word', numeral: 'XIII', name: 'The Hanged Word', reading: 'It came to you | eventually.', earn: 'Solved at the last possible second', art: '/assets/arcana/the-hanged-word.webp' },
    { id: 'dictionary', numeral: 'IX', name: "The Devil's Dictionary", reading: 'Not in the dictionary. Yet.', earn: '"I\'m right" used 3 or more times', art: '/assets/arcana/the-devils-dictionary.webp' },
    // The two that stand apart from the run itself: the whole deck held, and the top of the board.
    { id: 'collector', numeral: 'XXI', name: 'The Collector', reading: 'The whole deck, | face up.', earn: 'Every other card, held', art: '/assets/arcana/the-collector.webp' },
    { id: 'one-above-all', numeral: 'XIX', name: 'One Above All', reading: 'No word | stands higher.', earn: 'The top of the all-time board', art: '/assets/arcana/one-above-all.webp' },
];
// (the pictures live in public/assets/arcana; `asset` puts them under the app's base path)
for (const card of ARCANA) {
    if (card.art) card.art = asset(card.art);
    card.lines = card.reading.split(' | ');
    card.reading = card.lines.join(' ');
}
// Cards earned apart from how a run went: The Collector needs every card but these two; One Above All comes from the board.
const APART = new Set(['collector', 'one-above-all']);

export const byId = (id) => ARCANA.find((c) => c.id === id);

const KEY_COLLECTION = 'we:arcana';
const KEY_RUNS = 'we:runs';
const KEY_BEST = 'we:best';
const KEY_OVERRIDES = 'we:overrides';

const read = (k, fallback) => {
    try {
        const v = localStorage.getItem(k);
        return v == null ? fallback : JSON.parse(v);
    } catch {
        return fallback;
    }
};
const write = (k, v) => {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ }
};

/* What this browser has earned: { id: timesEarned }. */
export function collection() {
    return read(KEY_COLLECTION, {});
}

/* Lifetime numbers the triggers need, read before the run is recorded. */
export function history() {
    return { runs: read(KEY_RUNS, 0), best: read(KEY_BEST, 0), overrides: read(KEY_OVERRIDES, 0) };
}

/*
 * Stats for one run:
 *   peak, cleared, hints, skips, overrides, fastestClear (seconds, after the
 *   warm-up), solvedAtFloor, threeRuleClears, outOnMultiplier, maxMultiplier
 *   (the highest multiplier any card in the run carried)
 * `before` is history() taken before this run counted.
 */
export function dealArcana(stats, before) {
    const s = stats;
    const rules = [
        ['fools-cap', () => before.runs === 0],
        ['last-word', () => s.peak >= 5000],
        ['pun', () => s.peak >= 1000],
        ['asterisk', () => before.best > 0 && s.peak > before.best],
        ['strength', () => s.cleared >= 15],
        ['hierophant', () => s.threeRuleClears >= 1],
        ['wheel', () => s.maxMultiplier >= 25],
        ['hanged-word', () => s.solvedAtFloor],
        ['wordsmith', () => s.fastestClear != null && s.fastestClear < 3],
        ['which', () => s.hints === 0 && s.cleared >= 5],
        ['hyphenated', () => s.skips >= 3 && s.peak > 100 && s.cleared >= 3],
        ['dictionary', () => s.overrides >= 3],
        ['advocate', () => before.overrides === 0 && s.overrides >= 1],
        ['towel', () => s.outOnMultiplier >= 25],
    ];
    // Every card the run earned, in the order above. A run that hits several
    // triggers unlocks several cards; the end screen pages through them. Only
    // when nothing fires does it fall back to the Deadline.
    const hits = rules.filter(([, test]) => test()).map(([id]) => byId(id));
    const dealt = hits.length ? hits : [byId('deadline')];
    // The Collector: the run that completes the deck earns it too, once.
    if (collectorDue(dealt)) dealt.push(byId('collector'));
    return dealt;
}

/* Does holding `dealt` on top of the collection make it every card but the two apart? (Not once The Collector is held.) */
function collectorDue(dealt) {
    const col = collection();
    if (col.collector) return false;
    const has = (id) => !!col[id] || dealt.some((c) => c.id === id);
    return ARCANA.filter((c) => !APART.has(c.id)).every((c) => has(c.id));
}

/* A card earned after the run was recorded (One Above All, once the board has answered): into the collection it goes. Returns the collection. */
export function awardCard(card) {
    const col = collection();
    const first = !col[card.id];
    col[card.id] = (col[card.id] || 0) + 1;
    write(KEY_COLLECTION, col);
    if (first) write(KEY_NEW, [...new Set([...newArcana(), card.id])]);
    write(KEY_LAST, card.id);
    return col;
}

/* Record the run and the cards it earned. Returns the updated collection. */
// `keepScore` false (Fool's mode): the run counts and its cards are earned,
// but the score is not remembered - no best, and the caller sends nothing to
// the board.
export function recordRun(stats, cards, { keepScore = true } = {}) {
    const h = history();
    write(KEY_RUNS, h.runs + 1);
    if (keepScore) write(KEY_BEST, Math.max(h.best, stats.peak));
    write(KEY_OVERRIDES, h.overrides + stats.overrides);
    const col = collection();
    const firsts = cards.filter((card) => !col[card.id]).map((card) => card.id);
    for (const card of cards) col[card.id] = (col[card.id] || 0) + 1;
    write(KEY_COLLECTION, col);
    // first-time cards shine in the row until Your Arcana has been looked at
    if (firsts.length) write(KEY_NEW, [...new Set([...newArcana(), ...firsts])]);
    // The run's headline card (first in trigger priority) is what the crystal
    // ball on the home screen shows until the next run.
    if (cards.length) write(KEY_LAST, cards[0].id);
    return col;
}

const KEY_LAST = 'we:last';
const KEY_NEW = 'we:arcana-new';

/* Cards earned for the first time and not yet looked at in Your Arcana (ids). */
export function newArcana() { const v = read(KEY_NEW, []); return Array.isArray(v) ? v : []; }
/* Your Arcana has been looked at: nothing is new any more. */
export function seenArcana() { write(KEY_NEW, []); }

/* The most recently unlocked card, or null before the first run. */
export function lastUnlocked() {
    const id = read(KEY_LAST, null);
    return id ? byId(id) || null : null;
}
