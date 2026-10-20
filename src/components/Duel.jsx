import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Back } from './Nav';
import { hasCloud } from '../lib/supabase';
import { openRoom } from '../game/duelNet';
import { GRID, CELLS, SHIELDS, WINDOW_MS, SHOT_MS, LONG_WORD, newMatch, startRound, answer, shoot, tick, botAim, randomShields, roomCode, viewFor } from '../game/duel';

/*
 * The duel, on screen: pick an opponent (the computer, or a person by room
 * code), hide three shields on your grid, then rounds of one card each - a
 * correct word earns a shot at the other grid. Points don't matter here; the
 * only numbers are shields left. See game/duel.js for the rules.
 *
 * The host (or the player against the computer) owns the engine; a joiner
 * renders the host's view of the match and sends inputs. The two paths share
 * every screen below.
 */
const BOT = { id: 'bot', name: 'The computer' };
const BOT_ANSWERS = 0.7; // how often the computer finds a word in the window
const myId = () => `p-${Math.random().toString(36).slice(2, 8)}`;

function Rule({ label, value, accent = false }) {
    return (
        <div className="flex-1 px-3 py-2 text-center">
            <div className="font-data text-[11px] uppercase tracking-[0.18em] text-textSecondary">{label}</div>
            <div className={`mt-1 font-heading text-xl font-bold ${accent ? 'text-accent' : 'text-textPrimary'}`}>{value}</div>
        </div>
    );
}

/* A 4 x 4 grid. `marks` maps cell -> 'shield' | 'broken' | 'miss'; `onPick` makes the open cells buttons. */
function Grid({ marks, onPick = null, label, sub }) {
    const cells = [];
    for (let c = 0; c < CELLS; c++) cells.push(c);
    return (
        <div>
            <div className="mb-2 flex items-baseline justify-between font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">
                <span>{label}</span><span>{sub}</span>
            </div>
            <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${GRID}, minmax(0, 1fr))` }}>
                {cells.map((c) => {
                    const m = marks[c];
                    const open = !m || m === 'shield';
                    const canPick = !!onPick && (!m || m === 'shield');
                    return (
                        <button
                            key={c}
                            type="button"
                            disabled={!canPick}
                            onClick={() => onPick?.(c)}
                            aria-label={`Cell ${Math.floor(c / GRID) + 1}-${(c % GRID) + 1}${m ? `, ${m}` : ''}`}
                            className={`relative aspect-square border font-data text-[11px] transition-colors ${
                                m === 'broken' ? 'border-accent bg-accent/20 text-accent'
                                : m === 'miss' ? 'border-surfaceLight bg-surfaceLight/40 text-textSecondary'
                                : m === 'shield' ? 'border-accent/70 text-accent'
                                : 'border-surfaceLight text-textSecondary'
                            } ${canPick ? 'hover:border-accent hover:text-accent' : ''} ${open && !onPick ? 'cursor-default' : ''}`}
                        >
                            {m === 'shield' && <ShieldGlyph />}
                            {m === 'broken' && <ShieldGlyph broken />}
                            {m === 'miss' && <span className="absolute inset-0 flex items-center justify-center">·</span>}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
/* A shield in pixels: a 5 x 6 badge; broken is the same with a crack through it. */
function ShieldGlyph({ broken = false }) {
    const rows = broken ? ['##.##', '#.#.#', '##.##', '#.#.#', '.#.#.', '..#..'] : ['#####', '#####', '#####', '#####', '.###.', '..#..'];
    const cells = [];
    rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') cells.push([x, y]); }));
    return (
        <svg aria-hidden="true" viewBox="0 0 5 6" className="absolute inset-0 m-auto h-[46%] w-auto" shapeRendering="crispEdges">
            {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="currentColor" />)}
        </svg>
    );
}

const marksFor = (pl, { showShields }) => {
    const marks = {};
    if (showShields) for (const c of pl.shields) marks[c] = 'shield';
    for (const c of pl.missed) marks[c] = 'miss';
    for (const c of pl.broken) marks[c] = 'broken';
    return marks;
};

export default function Duel({ onExit }) {
    const [stage, setStage] = useState('menu'); // menu | place | lobby | match | over
    const [kind, setKind] = useState('bot');    // bot | host | join
    const [me] = useState(() => ({ id: myId(), name: 'You' }));
    const [shields, setShields] = useState([]);
    const [code, setCode] = useState('');
    const [joinCode, setJoinCode] = useState('');
    const [peers, setPeers] = useState([]);
    const [view, setView] = useState(null);     // what is rendered: the host's match, or the view it sent
    const [entry, setEntry] = useState('');
    const [note, setNote] = useState('');
    const [now, setNow] = useState(() => performance.now());
    const match = useRef(null);                 // the engine, on the host only
    const room = useRef(null);
    const foeShields = useRef(null);            // a joiner's shields, received by the host
    const foeInfo = useRef(null);
    const clockOffset = useRef(0);              // joiner: host clock minus ours
    const inputRef = useRef(null);
    const isHost = kind !== 'join';

    // ── the engine, on the host ─────────────────────────────────────────
    const publish = useCallback((m) => {
        match.current = m;
        setView(viewFor(m, me.id));
        if (room.current && kind === 'host') {
            const foeId = m.order.find((id) => id !== me.id);
            room.current.send({ t: 'state', view: viewFor(m, foeId), sentAt: performance.now() });
        }
        if (m.phase === 'over') setStage('over');
    }, [kind, me.id]);

    const apply = useCallback((fn) => { if (match.current) publish(fn(match.current)); }, [publish]);

    const begin = useCallback((foe) => {
        let m = newMatch({ players: [{ id: me.id, name: me.name, shields }, foe] });
        m = startRound(m, performance.now());
        setStage('match');
        publish(m);
    }, [me, shields, publish]);

    // the clock: 4 times a second, the host moves phases on their deadlines
    useEffect(() => {
        if (stage !== 'match') return undefined;
        const id = setInterval(() => {
            const t = performance.now();
            setNow(t);
            if (isHost) apply((m) => tick(m, t));
        }, 250);
        return () => clearInterval(id);
    }, [stage, isHost, apply]);

    // ── the computer ────────────────────────────────────────────────────
    const phaseKey = view ? `${view.round}:${view.phase}` : '';
    useEffect(() => {
        if (kind !== 'bot' || stage !== 'match' || !match.current) return undefined;
        const m = match.current;
        const bot = m.players[BOT.id];
        if (m.phase === 'answer') {
            if (Math.random() > BOT_ANSWERS) return undefined;
            const delay = 2000 + Math.random() * (WINDOW_MS - 4000);
            const id = setTimeout(() => apply((mm) => answer(mm, BOT.id, mm.card.target, performance.now())), delay);
            return () => clearTimeout(id);
        }
        if (m.phase === 'shots' && bot.shots > 0) {
            const id = setTimeout(() => apply((mm) => (mm.players[BOT.id].shots > 0 ? shoot(mm, BOT.id, botAim(mm, BOT.id), performance.now()) : mm)), 1200);
            return () => clearTimeout(id);
        }
        return undefined;
    }, [phaseKey, kind, stage, apply]); // eslint-disable-line react-hooks/exhaustive-deps

    // ── the room, host or join ──────────────────────────────────────────
    const onMessage = useCallback((msg) => {
        if (kind === 'host') {
            if (msg.t === 'shields') { foeShields.current = msg.cells; foeInfo.current = { id: msg.id, name: msg.name || 'Them' }; setNote(`${msg.name || 'They'} placed their shields`); }
            if (msg.t === 'answer') apply((m) => answer(m, msg.id, msg.word, performance.now()));
            if (msg.t === 'shot') apply((m) => shoot(m, msg.id, msg.cell, performance.now()));
        } else if (kind === 'join') {
            if (msg.t === 'state') {
                clockOffset.current = msg.sentAt - performance.now();
                setView(msg.view);
                if (msg.view.phase === 'over') setStage('over');
                else if (stage !== 'match') setStage('match');
            }
        }
    }, [kind, apply, stage]);
    const onMessageRef = useRef(onMessage); onMessageRef.current = onMessage;

    const openAs = (asKind) => {
        const c = asKind === 'host' ? roomCode() : joinCode.trim().toUpperCase();
        if (asKind === 'join' && c.length !== 5) { setNote('A room code is five letters'); return; }
        setKind(asKind); setCode(c);
        room.current = openRoom(c, { me, onMessage: (m) => onMessageRef.current(m), onPresence: setPeers });
        if (!room.current) { setNote('Online play needs the cloud switched on in this build'); return; }
        setStage('place');
    };
    useEffect(() => () => { room.current?.close(); }, []);

    // host: once both have placed, start
    useEffect(() => {
        if (kind !== 'host' || stage !== 'lobby' || !foeShields.current || shields.length !== SHIELDS) return;
        begin({ id: foeInfo.current.id, name: foeInfo.current.name, shields: foeShields.current });
    }, [kind, stage, shields, note, begin]);

    // ── player actions ──────────────────────────────────────────────────
    const ready = () => {
        if (shields.length !== SHIELDS) return;
        if (kind === 'bot') { begin({ ...BOT, shields: randomShields() }); return; }
        if (kind === 'join') { room.current?.send({ t: 'shields', id: me.id, name: me.name, cells: shields }); setStage('lobby'); return; }
        setStage('lobby'); // host waits for the other's shields
    };
    const submit = () => {
        const word = entry.trim();
        if (!word || !view || view.phase !== 'answer') return;
        setEntry('');
        if (isHost) apply((m) => answer(m, me.id, word, performance.now()));
        else room.current?.send({ t: 'answer', id: me.id, word });
    };
    const aim = (cell) => {
        if (!view || view.phase !== 'shots') return;
        if (isHost) apply((m) => shoot(m, me.id, cell, performance.now()));
        else room.current?.send({ t: 'shot', id: me.id, cell });
    };
    useEffect(() => { if (view?.phase === 'answer') inputRef.current?.focus(); }, [view?.phase, view?.round]);

    // ── screens ─────────────────────────────────────────────────────────
    const title = (t) => <h2 className="font-heading text-2xl font-bold tracking-tight">{t}</h2>;
    const head = (t, right = null) => (
        <div className="flex items-center gap-1"><Back onClick={onExit} className="-ml-3" />{title(t)}{right && <div className="ml-auto">{right}</div>}</div>
    );

    if (stage === 'menu') {
        return (
            <div className="pt-6">
                {head('Duel')}
                <p className="mt-2 font-heading text-base text-textSecondary">
                    Same card, both of you. A word earns a shot at the other grid; find their three shields and the next shot ends it. A long word earns two.
                </p>
                <div className="mt-8 flex flex-col gap-3">
                    <button type="button" onClick={() => { setKind('bot'); setStage('place'); }} className="monolithic-btn is-primary w-full px-6 py-5 font-data text-[14px] uppercase tracking-[0.12em]">Against the computer</button>
                    <button type="button" onClick={() => openAs('host')} disabled={!hasCloud} className="monolithic-btn w-full px-6 py-5 font-data text-[14px] uppercase tracking-[0.12em]">Host a room</button>
                    <div className="flex gap-2">
                        <input value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase())} placeholder="ROOM CODE" maxLength={5} disabled={!hasCloud} aria-label="Room code" className="min-w-0 flex-1 border border-surfaceLight bg-transparent px-4 font-data text-[14px] uppercase tracking-[0.3em] outline-none focus:border-accent/60 placeholder:text-textSecondary/40 disabled:opacity-40" />
                        <button type="button" onClick={() => openAs('join')} disabled={!hasCloud} className="monolithic-btn px-6 py-5 font-data text-[14px] uppercase tracking-[0.12em]">Join</button>
                    </div>
                    {!hasCloud && <p className="font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">Online play needs the cloud switched on in this build</p>}
                    {note && <p className="font-data text-[11px] uppercase tracking-[0.15em] text-accent">{note}</p>}
                </div>
            </div>
        );
    }

    if (stage === 'place' || stage === 'lobby') {
        const marks = {}; for (const c of shields) marks[c] = 'shield';
        const toggle = (c) => setShields((s) => (s.includes(c) ? s.filter((x) => x !== c) : s.length < SHIELDS ? [...s, c] : s));
        return (
            <div className="pt-6">
                {head(stage === 'place' ? 'Hide your shields' : 'Waiting', kind !== 'bot' && code && <span className="font-data text-[12px] uppercase tracking-[0.3em] text-accent">{code}</span>)}
                <p className="mt-2 font-heading text-base text-textSecondary">
                    {stage === 'place' ? `Three cells. They won't see them until one breaks.` : kind === 'host' ? `Share the code. ${peers.length > 1 ? 'They are in; waiting for their shields.' : 'Waiting for the other player.'}` : 'Shields sent. Waiting for the host to begin.'}
                </p>
                <div className="mx-auto mt-6 max-w-[280px]">
                    <Grid marks={marks} onPick={stage === 'place' ? toggle : null} label="Your grid" sub={`${shields.length}/${SHIELDS} placed`} />
                </div>
                {stage === 'place' && (
                    <button type="button" onClick={ready} disabled={shields.length !== SHIELDS} className="monolithic-btn is-primary mt-8 w-full px-6 py-5 font-data text-[14px] uppercase tracking-[0.12em] disabled:opacity-40">Ready</button>
                )}
                {note && <p className="mt-4 font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">{note}</p>}
            </div>
        );
    }

    if (!view) return null;
    const mine = view.players[me.id];
    const foeId = view.order.find((id) => id !== me.id);
    const foe = view.players[foeId];
    const left = (pl) => pl.shields.length ? pl.shields.filter((c) => !pl.broken.includes(c)).length : SHIELDS - pl.broken.length;
    const hostNow = isHost ? now : now + clockOffset.current;
    const total = view.phase === 'answer' ? WINDOW_MS : SHOT_MS;
    const frac = Math.max(0, Math.min(1, (view.deadline - hostNow) / total));

    if (stage === 'over') {
        const won = view.winner === me.id;
        return (
            <div className="pt-6 text-center">
                <div className="font-data text-[11px] uppercase tracking-[0.3em] text-textSecondary">Round {view.round}</div>
                <div className={`mt-4 font-heading text-5xl font-bold ${won ? 'text-accent' : ''}`}>{won ? 'You win' : `${foe.name} wins`}</div>
                <p className="mt-3 font-heading text-base text-textSecondary">{won ? `Their shields fell and your shot got through.` : `Your shields fell and their shot got through.`}</p>
                <div className="mx-auto mt-8 grid max-w-[460px] grid-cols-2 gap-4">
                    <Grid marks={marksFor(mine, { showShields: true })} label="Your grid" sub={`${left(mine)} left`} />
                    <Grid marks={marksFor(foe, { showShields: true })} label={`${foe.name}`} sub={`${left(foe)} left`} />
                </div>
                <div className="mt-8 flex flex-wrap justify-center gap-3">
                    {kind === 'bot' && <button type="button" onClick={() => { setShields([]); setView(null); setStage('place'); }} className="monolithic-btn is-primary px-8 py-4 font-data text-[14px] uppercase tracking-[0.1em]">Again</button>}
                    <button type="button" onClick={onExit} className="border border-surfaceLight px-8 py-4 font-data text-[14px] uppercase tracking-[0.1em] text-textSecondary hover:border-accent/50 hover:text-textPrimary">Home</button>
                </div>
            </div>
        );
    }

    const card = view.card;
    const answered = !!mine.answered;
    const verdict = view.lastVerdict?.id === me.id ? view.lastVerdict : null;
    return (
        <div className="pt-2">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-1"><Back onClick={onExit} className="-ml-3" /><span className="font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">Round {view.round}</span></div>
                <span className={`font-data text-[11px] uppercase tracking-[0.15em] ${view.phase === 'shots' ? 'text-accent' : 'text-textSecondary'}`}>
                    {view.phase === 'answer' ? 'Find a word' : mine.shots > 0 ? `Aim · ${mine.shots} ${mine.shots === 1 ? 'shot' : 'shots'}` : foe.shots > 0 ? `${foe.name} is aiming` : 'Next card'}
                </span>
            </div>
            {/* the window, draining */}
            <div className="mt-2 h-[3px] w-full bg-surfaceLight"><div className={`h-full ${view.phase === 'shots' ? 'bg-accent' : 'bg-textSecondary'}`} style={{ width: `${frac * 100}%`, transition: 'width 0.25s linear' }} /></div>

            <div className="mt-5 text-center font-heading text-3xl font-bold tracking-tight">{card.prompt.label}</div>
            <div className="mt-3 flex gap-2">
                <Rule label={card.rule.label} value={card.letter} accent />
                {card.constraints.map((c) => <Rule key={`${c.header}-${c.val}`} label={c.header} value={c.val} />)}
            </div>

            {view.phase === 'answer' && (
                <>
                    <input
                        ref={inputRef}
                        value={entry}
                        onChange={(e) => setEntry(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && submit()}
                        disabled={answered}
                        placeholder={answered ? `${mine.answered.word} · ${mine.shots} ${mine.shots === 1 ? 'shot' : 'shots'} earned` : 'Type a word'}
                        autoComplete="off" autoCorrect="off" spellCheck="false" aria-label="Your answer"
                        className={`mt-5 w-full border-b-2 bg-transparent py-3 text-center font-heading text-2xl outline-none transition-colors placeholder:text-textSecondary/50 disabled:text-accent ${verdict && !verdict.ok ? 'border-accent' : 'border-surfaceLight focus:border-accent/60'}`}
                    />
                    <p className="mt-2 h-5 text-center font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">
                        {verdict && !verdict.ok ? verdict.message : answered ? (foe.answered ? `${foe.name} answered too` : `Waiting for ${foe.name}`) : `${LONG_WORD}+ letters earns two shots`}
                    </p>
                </>
            )}
            {view.phase === 'shots' && (
                <p className="mt-5 h-5 text-center font-data text-[11px] uppercase tracking-[0.15em] text-accent">
                    {mine.shots > 0 ? (left(foe) > 0 ? 'Pick a cell on their grid' : 'No shields left: any cell ends it') : foe.shots > 0 ? `${foe.name} has ${foe.shots} ${foe.shots === 1 ? 'shot' : 'shots'}` : ''}
                </p>
            )}

            <div className="mx-auto mt-6 grid max-w-[460px] grid-cols-2 gap-4">
                <Grid marks={marksFor(foe, { showShields: false })} onPick={view.phase === 'shots' && mine.shots > 0 ? aim : null} label={foe.name} sub={`${left(foe)} shields`} />
                <Grid marks={marksFor(mine, { showShields: true })} label="Your grid" sub={`${left(mine)} shields`} />
            </div>
        </div>
    );
}
