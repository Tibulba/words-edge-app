import { drawCard, checkWord, makeRng } from './engine';

/*
 * The duel: two players, one card at a time, and a 4 x 4 grid each with three
 * shields hidden on it. Points don't matter here.
 *
 * A round is a race: both see the same card, and the FIRST correct word takes
 * the round's one shot - a cell on the other grid. The attack is its own
 * moment: the grid takes the screen, the shot lands (phase 'reveal', a beat
 * for both to see it), and the cards come back. A shield there breaks and
 * the broken shield STAYS on the board; a shot into an empty cell leaves no
 * mark at all - the player has to remember where they have shot, and may
 * waste a shot on the same empty cell twice. Once a player has no shields
 * left, the next word against them IS the kill: no cell to pick, the word
 * goes straight through (a beat to see it, then it is over). Once a player's three
 * shields are gone, the next shot that reaches them ends it: four good
 * guesses win. The slower player's edge is the grid, not the clock - where
 * they hid their shields, and where they guess yours are. Nobody answers
 * within CARD_MS and the card is thrown away, no shot.
 *
 * The cards are the solo game's: the same deck, the same ramp (by cards
 * cleared in this match, by either player), the same checks and typo budget.
 *
 * This is the host's engine - a pure state machine driven by events with a
 * clock passed in - so the same code runs a match against the computer, and
 * a match over the network where the host is the referee and the other
 * player sends inputs.
 */
export const GRID = 4;
export const CELLS = GRID * GRID;
export const SHIELDS = 3;
export const CARD_MS = 20000;   // nobody answers within this and the card is thrown away
export const SHOT_MS = 25000;   // the shooter has this long to aim - time to think
export const REVEAL_MS = 1800;  // the shot's result stays on screen this long before the next card
// The first two rounds go slower: the player is still learning the shape of
// a round, so a shot's result stays up longer before the next card.
export const SLOW_ROUNDS = 2;
export const revealMs = (round) => (round <= SLOW_ROUNDS ? 4200 : REVEAL_MS);

export function newMatch({ seed = Math.floor(Math.random() * 1e9), players }) {
    // players: [{ id, name, shields: [cell, cell, cell] }, { ... }]
    const p = {};
    for (const pl of players) {
        p[pl.id] = { id: pl.id, name: pl.name, shields: [...pl.shields], broken: [], missed: [], alive: true, activity: '', wrong: 0, hover: null };
    }
    return { seed, rng: makeRng(seed), round: 0, cleared: 0, phase: 'lobby', card: null, deadline: 0, shooter: null, players: p, order: players.map((x) => x.id), winner: null, log: [], recent: [], lastVerdict: null };
}

const other = (m, id) => m.order.find((x) => x !== id);

export function startRound(m, now) {
    const round = m.round + 1;
    const card = drawCard(m.rng, m.cleared, m.recent);
    const recent = [...m.recent.slice(-5), card];
    const players = {};
    for (const id of m.order) players[id] = { ...m.players[id], activity: '', wrong: 0, hover: null };
    return { ...m, round, phase: 'answer', card, deadline: now + CARD_MS, shooter: null, players, recent, lastVerdict: null, log: [...m.log, { round, t: 'card', label: card.prompt.label }] };
}

// Where the shooter's cursor is, for the other to see: the cell under it, or null.
export function setHover(m, id, cell) {
    if (m.phase !== 'shot' || m.shooter !== id || !m.players[id] || m.players[id].hover === cell) return m;
    return { ...m, players: { ...m.players, [id]: { ...m.players[id], hover: cell } } };
}

// What a player is doing, for the other to see: 'typing' (with how many letters), 'thinking', ''.
export function setActivity(m, id, activity) {
    if (!m.players[id] || m.players[id].activity === activity) return m;
    return { ...m, players: { ...m.players, [id]: { ...m.players[id], activity } } };
}

export function answer(m, id, word, now) {
    if (m.phase !== 'answer' || !m.card || m.winner) return m;
    const pl = m.players[id];
    if (!pl || now > m.deadline) return m;
    const verdict = checkWord(m.card, word);
    if (!verdict?.ok) {
        return { ...m, lastVerdict: { id, ok: false, message: verdict?.message || '', round: m.round }, players: { ...m.players, [id]: { ...pl, wrong: pl.wrong + 1 } } };
    }
    const clean = word.trim().toLowerCase();
    const players = { ...m.players, [id]: { ...pl, activity: 'answered' } };
    const base = {
        ...m, players, cleared: m.cleared + 1,
        lastVerdict: { id, ok: true, message: '', round: m.round, word: clean },
        log: [...m.log, { round: m.round, t: 'answer', id, word: clean }],
    };
    // no shields left on the other side: the word goes straight through
    const foe = m.players[other(m, id)];
    if (foe.shields.filter((c) => !foe.broken.includes(c)).length === 0) {
        const entry = { round: m.round, t: 'kill', id, direct: true };
        return { ...base, phase: 'reveal', shooter: null, deadline: now + revealMs(m.round) * 1.5, lastShot: entry, pendingWinner: id, players: { ...players, [foe.id]: { ...foe, alive: false } }, log: [...base.log, entry] };
    }
    return { ...base, phase: 'shot', shooter: id, deadline: now + SHOT_MS };
}

export function shoot(m, id, cell, now) {
    if (m.phase !== 'shot' || m.shooter !== id || m.winner) return m;
    const foe = m.players[other(m, id)];
    const shieldsLeft = foe.shields.filter((c) => !foe.broken.includes(c));
    let foeNext; let entry;
    if (shieldsLeft.length === 0) {
        foeNext = { ...foe, alive: false };
        entry = { round: m.round, t: 'kill', id };
    } else if (foe.shields.includes(cell) && !foe.broken.includes(cell)) {
        foeNext = { ...foe, broken: [...foe.broken, cell] };
        entry = { round: m.round, t: 'hit', id, cell, left: shieldsLeft.length - 1 };
    } else {
        if (foe.broken.includes(cell)) return m; // a broken shield is on the board; nothing to shoot
        // a miss is recorded (for the log, and so the computer can remember) but never shown
        foeNext = { ...foe, missed: foe.missed.includes(cell) ? foe.missed : [...foe.missed, cell] };
        entry = { round: m.round, t: 'miss', id, cell, again: foe.missed.includes(cell) };
    }
    const next = { ...m, players: { ...m.players, [foe.id]: foeNext }, log: [...m.log, entry], lastShot: entry };
    if (!foeNext.alive) return { ...next, phase: 'over', winner: id, shooter: null };
    return { ...next, phase: 'reveal', deadline: now + revealMs(m.round) };
}

// The clock: throws away a card nobody answered, and a shot nobody took.
export function tick(m, now) {
    if (m.winner || m.phase === 'lobby' || m.phase === 'over') return m;
    if (now < m.deadline) return m;
    if (m.phase === 'answer') return startRound({ ...m, log: [...m.log, { round: m.round, t: 'thrown' }] }, now);
    if (m.phase === 'shot') return startRound({ ...m, log: [...m.log, { round: m.round, t: 'forfeit', id: m.shooter }] }, now);
    if (m.phase === 'reveal') return m.pendingWinner ? { ...m, phase: 'over', winner: m.pendingWinner, pendingWinner: null } : startRound(m, now);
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

// What a player sees: the match without the referee's rng, the other's
// shields hidden until the match is over, and the card's answer kept back.
export function viewFor(m, id) {
    const players = {};
    for (const pid of m.order) {
        const pl = m.players[pid];
        players[pid] = pid === id || m.phase === 'over' ? { ...pl } : { ...pl, shields: [] };
    }
    const { rng, recent, ...rest } = m;
    const card = m.card ? { ...m.card, target: undefined } : null;
    return { ...rest, players, card };
}
