import { drawCard, checkWord, makeRng } from './engine';

/*
 * The duel: two players, one card at a time, and a 4 x 4 grid each with three
 * shields hidden on it. Points don't matter here. Each round both players get
 * the same card and the same window; a correct word inside the window earns a
 * shot (two for a long word - the thinker's edge over the typist). A shot is a
 * cell on the other grid: a shield there breaks, otherwise it is a miss and the
 * cell is marked. Once a player's three shields are gone, the next shot that
 * reaches them is the kill: four good guesses end it.
 *
 * This is the host's engine - a pure state machine driven by events with a
 * clock passed in - so the same code runs a match against the computer, and a
 * match over the network where the host is the referee and the other player
 * sends inputs.
 */
export const GRID = 4;
export const CELLS = GRID * GRID;
export const SHIELDS = 3;
export const WINDOW_MS = 12000;
export const SHOT_MS = 10000;   // how long the shots phase waits for a player to aim
export const LONG_WORD = 7;     // letters: a word this long earns two shots

export function newMatch({ seed = Math.floor(Math.random() * 1e9), players }) {
    // players: [{ id, name, shields: [cell, cell, cell] }, { ... }]
    const p = {};
    for (const pl of players) {
        p[pl.id] = { id: pl.id, name: pl.name, shields: [...pl.shields], broken: [], missed: [], shots: 0, answered: null, alive: true };
    }
    return { seed, rng: makeRng(seed), round: 0, phase: 'lobby', card: null, deadline: 0, players: p, order: players.map((x) => x.id), winner: null, log: [], recent: [] };
}

const other = (m, id) => m.order.find((x) => x !== id);
const everyone = (m) => m.order.map((id) => m.players[id]);

export function startRound(m, now) {
    const round = m.round + 1;
    // the deck ramps gently, and never to a third rule: a duel wants a card both
    // players can read at a glance, with the grid as the hard part
    const card = drawCard(m.rng, Math.min(round + 1, 9), m.recent);
    const recent = [...m.recent.slice(-5), card];
    const players = {};
    for (const pl of everyone(m)) players[pl.id] = { ...pl, answered: null, shots: 0, aimed: false };
    return { ...m, round, phase: 'answer', card, deadline: now + WINDOW_MS, players, recent, log: [...m.log, { round, t: 'card', label: card.prompt.label }] };
}

export function answer(m, id, word, now) {
    if (m.phase !== 'answer' || !m.card || m.winner) return m;
    const pl = m.players[id];
    if (!pl || pl.answered || now > m.deadline) return m;
    const verdict = checkWord(m.card, word);
    if (!verdict?.ok) return { ...m, lastVerdict: { id, ok: false, message: verdict?.message || '' } };
    const clean = word.trim().toLowerCase();
    const shots = clean.replace(/[^a-z]/g, '').length >= LONG_WORD ? 2 : 1;
    const players = { ...m.players, [id]: { ...pl, answered: { word: clean, at: now }, shots } };
    let next = { ...m, players, lastVerdict: { id, ok: true, message: '' }, log: [...m.log, { round: m.round, t: 'answer', id, word: clean, shots }] };
    if (everyone(next).every((p) => p.answered)) next = toShots(next, now);
    return next;
}

// The answer window closed, or both have answered: whoever earned shots aims.
function toShots(m, now) {
    const armed = everyone(m).filter((p) => p.shots > 0 && p.alive);
    if (!armed.length) return startRound(m, now);
    return { ...m, phase: 'shots', deadline: now + SHOT_MS };
}

export function shoot(m, id, cell, now) {
    if (m.phase !== 'shots' || m.winner) return m;
    const me = m.players[id];
    if (!me || me.shots <= 0 || !me.alive) return m;
    const foe = m.players[other(m, id)];
    let foeNext = foe;
    let entry;
    const shieldsLeft = foe.shields.filter((c) => !foe.broken.includes(c));
    if (shieldsLeft.length === 0) {
        // no shields: the shot reaches them
        foeNext = { ...foe, alive: false };
        entry = { round: m.round, t: 'kill', id };
    } else if (foe.shields.includes(cell) && !foe.broken.includes(cell)) {
        foeNext = { ...foe, broken: [...foe.broken, cell] };
        entry = { round: m.round, t: 'hit', id, cell, left: shieldsLeft.length - 1 };
    } else {
        if (foe.missed.includes(cell) || foe.broken.includes(cell)) return m; // already tried
        foeNext = { ...foe, missed: [...foe.missed, cell] };
        entry = { round: m.round, t: 'miss', id, cell };
    }
    const meNext = { ...me, shots: me.shots - 1, aimed: true };
    const players = { ...m.players, [id]: meNext, [foe.id]: foeNext };
    let next = { ...m, players, log: [...m.log, entry] };
    if (!foeNext.alive) return { ...next, phase: 'over', winner: id };
    if (everyone(next).every((p) => p.shots <= 0)) next = startRound(next, now);
    return next;
}

// The clock: closes the answer window, and ends a shots phase nobody used.
export function tick(m, now) {
    if (m.winner || m.phase === 'lobby' || m.phase === 'over') return m;
    if (now < m.deadline) return m;
    if (m.phase === 'answer') return toShots(m, now);
    if (m.phase === 'shots') return startRound(m, now);
    return m;
}

// Where the computer aims: a cell it has not tried, at random. It knows nothing.
export function botAim(m, id, rng = Math.random) {
    const foe = m.players[other(m, id)];
    const tried = new Set([...foe.broken, ...foe.missed]);
    const open = [];
    for (let c = 0; c < CELLS; c++) if (!tried.has(c)) open.push(c);
    return open[Math.floor(rng() * open.length)] ?? 0;
}

// Three distinct cells for a computer's shields.
export function randomShields(rng = Math.random) {
    const cells = new Set();
    while (cells.size < SHIELDS) cells.add(Math.floor(rng() * CELLS));
    return [...cells];
}

// A room code: five letters, none that read as another.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ';
export function roomCode(rng = Math.random) {
    let s = '';
    for (let i = 0; i < 5; i++) s += ALPHABET[Math.floor(rng() * ALPHABET.length)];
    return s;
}

// What the other side sees: the match without the referee's rng, and the
// other player's shields hidden until the match is over.
export function viewFor(m, id) {
    const players = {};
    for (const pl of everyone(m)) {
        players[pl.id] = pl.id === id || m.phase === 'over' ? { ...pl } : { ...pl, shields: [] };
    }
    const { rng, recent, ...rest } = m;
    return { ...rest, players };
}
