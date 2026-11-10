/*
 * The Daily: one run a day, the same cards for everyone, one attempt.
 *
 * Day №1 is DAILY_EPOCH; the number goes up at the player's own midnight, as
 * Wordle's does, so people in different time zones get the same puzzle on the
 * same calendar day. The run is the ordinary game (src/components/WordsEdge)
 * seeded from the day number and dealt by deal rather than by cards cleared,
 * so everyone's ninth card is the same ninth card whatever they skipped.
 *
 * What a day came to is kept on this device (we:daily, the last few weeks):
 * the peak, the cards cleared, a trail of the run (one glyph a card) and
 * whether it was walked away from. A started day counts as spent the moment
 * it ends - by zero, by Quit, or by closing the page mid-run (the screen
 * records the peak so far). A day started and never ended (a crash, a killed
 * app) is not held against the player: it can be played again.
 */
export const DAILY_EPOCH = '2026-11-09';
// The Daily is earned, not given: it opens once this many runs have been played (any mode).
export const DAILY_AFTER = 3;
export const dailyOpen = (runs = 0) => runs >= DAILY_AFTER;
const KEY = 'we:daily';
const KEEP_DAYS = 60;
const DAY_MS = 86400000;

const epochDate = () => { const [y, m, d] = DAILY_EPOCH.split('-').map(Number); return new Date(y, m - 1, d); };
const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/* Today's number: 1 on the epoch day, counted in the player's own calendar. */
export function todayNumber(now = new Date()) {
    return Math.round((dayStart(now) - epochDate()) / DAY_MS) + 1;
}
/* The calendar date of day `n`. */
export function dateOf(n) { const e = epochDate(); return new Date(e.getFullYear(), e.getMonth(), e.getDate() + n - 1); }
/* Milliseconds until the next day's run opens. */
export function msToNext(now = new Date()) {
    const next = dayStart(now); next.setDate(next.getDate() + 1);
    return Math.max(0, next - now);
}
export function untilNext(now = new Date()) {
    const ms = msToNext(now), h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000);
    return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
}

/*
 * The seed for a day: the day number put through an integer hash, so
 * neighbouring days share nothing. The run's rng (engine.makeRng) is
 * integer arithmetic too, so the same seed deals the same cards on every
 * browser and phone.
 */
export function seedFor(n) {
    let h = (n ^ 0x9e3779b9) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
    return (h ^ (h >>> 16)) >>> 0;
}

const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
const write = (all) => {
    // keep the recent weeks only
    const days = Object.keys(all).map(Number).sort((a, b) => b - a).slice(0, KEEP_DAYS);
    const kept = {}; for (const d of days) kept[d] = all[d];
    try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch { /* private mode: this visit only */ }
};

/* What this device did with day `n`: null, or { day, startedAt, done, peak, cleared, trail, walked, finishedAt }. */
export function dailyResult(n = todayNumber()) { return read()[n] || null; }
/* Day `n` has been played to an end here. */
export const dailyDone = (n = todayNumber()) => !!dailyResult(n)?.done;

/* The run begins: the day is spent from here. */
export function startDaily(n) {
    const all = read();
    all[n] = { day: n, startedAt: Date.now(), done: false, peak: 0, cleared: 0, trail: '', walked: false };
    write(all);
    return all[n];
}
/* The run ended, by zero, by Quit, or by leaving: what it came to. A day already ended keeps its first result. */
export function finishDaily(n, { peak = 0, cleared = 0, trail = '', walked = false } = {}) {
    const all = read();
    if (all[n]?.done) return all[n];
    all[n] = { ...(all[n] || { day: n, startedAt: Date.now() }), done: true, peak, cleared, trail, walked, finishedAt: Date.now() };
    write(all);
    return all[n];
}

/* Days in a row ended here, counting back from today (or from yesterday, while today is still open). */
export function streak(today = todayNumber()) {
    const all = read();
    let n = all[today]?.done ? today : today - 1, count = 0;
    while (n >= 1 && all[n]?.done) { count += 1; n -= 1; }
    return count;
}

/*
 * The run's trail, for the share: a glyph a card, red where a word landed,
 * dark where the card was skipped, ten to a row.
 */
export const TRAIL_CLEARED = '▮', TRAIL_SKIPPED = '▯';
export function trailLines(trail = '', per = 10) {
    const glyphs = [...trail].map((g) => (g === TRAIL_SKIPPED ? '⬛' : '🟥'));
    const lines = [];
    for (let i = 0; i < glyphs.length; i += per) lines.push(glyphs.slice(i, i + per).join(''));
    return lines;
}

/* The line that travels: "Words Edge #142 · 1,250 · 18 cards", then the trail. */
export function dailyShareText({ day, peak = 0, cleared = 0, trail = '' }) {
    const head = `Words Edge #${day} · ${peak.toLocaleString('en-GB')} · ${cleared} ${cleared === 1 ? 'card' : 'cards'}`;
    const rows = trailLines(trail);
    return rows.length ? `${head}\n${rows.join('\n')}` : head;
}
/* Where the share points: this site's daily. */
export const dailyUrl = () => `${typeof window !== 'undefined' ? window.location.origin : 'https://wordsedge.netlify.app'}/?daily`;
