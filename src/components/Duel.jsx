import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Back, Hint } from './Nav';
import { TopBand, FootBand } from './Frame';
import { setIntensity } from '../lib/score';
import { play } from '../lib/sfx';
import { hasCloud } from '../lib/supabase';
import { openRoom } from '../game/duelNet';
import { GRID, CELLS, SHIELDS, CARD_MS, SHOT_MS, SLOW_ROUNDS, revealMs, newMatch, startRound, answer, shoot, tick, setActivity, setHover, botAim, randomShields, roomCode, viewFor } from '../game/duel';
import { BrickCell, BrickShield } from './BrickArt';
import { Rules } from './Rules';
import SubmitArrow from './SubmitArrow';
import { checkWord, reviveCard } from '../game/engine';
import { home } from '../lib/base';
import { autoEnterOn } from '../lib/flags';

/*
 * The duel, on screen. Pick an opponent (the computer, or a person by room
 * code), hide three shields on your grid, then cards: the first correct word
 * takes the round's one shot at the other grid. Points don't matter; the only
 * numbers are shields left. Rules in game/duel.js.
 *
 * The match screen is three bands: the opponent on top - their grid, which is
 * where you aim, and what they are doing right now, down to the letters they
 * are typing - the card in the middle
 * with your answer under it, and your own grid at the foot with your shields
 * and their shots on it.
 *
 * The host (or the player against the computer) owns the engine; a joiner
 * renders the host's view of the match and sends inputs. One set of screens.
 */
const BOT = { id: 'bot', name: 'The computer' };
const DIAL_MS = 8000;                 // how long a room is waited for before the menu says it cannot be reached
const BOT_ANSWERS = 0.7;              // how often the computer finds a word before the card is thrown
const BOT_DELAY = [3000, 9000];       // and how long it takes when it does
const BOT_DELAY_SLOW = [9000, 15000]; // in the first rounds, while the player finds their feet
const myId = () => `p-${Math.random().toString(36).slice(2, 8)}`;
// Whether your own shots are marked on their grid. On by default; chosen before
// the match, kept on this device. Off is the harder game: you remember.
const MARKS_KEY = 'we:duel-marks';
const readMarks = () => { try { return localStorage.getItem(MARKS_KEY) !== 'off'; } catch { return true; } };
const writeMarks = (on) => { try { localStorage.setItem(MARKS_KEY, on ? 'on' : 'off'); } catch { /* no storage: the default stands */ } };

// The host's room code, big enough to read out across a room: one tile per
// letter (the alphabet has no I, L or O to misread), spelled out letter by
// letter for a screen reader, with Copy and, where the device has it, Share.
function RoomCode({ code }) {
    const [copied, setCopied] = useState(false);
    useEffect(() => { if (!copied) return undefined; const id = setTimeout(() => setCopied(false), 2000); return () => clearTimeout(id); }, [copied]);
    const copy = async () => { try { await navigator.clipboard.writeText(code); setCopied(true); } catch { /* no clipboard: the tiles are there to read */ } };
    const canShare = typeof navigator !== 'undefined' && !!navigator.share;
    const share = () => navigator.share({ title: 'Words Edge duel', text: `Duel me on Words Edge. Room code: ${code}`, url: home() }).catch(() => {});
    const spelled = code.split('').join(' ');
    return (
        <section aria-labelledby="room-code-label" className="mt-5 border border-accent/50 bg-surface px-4 py-5">
            <h3 id="room-code-label" className="text-center font-data text-[12px] uppercase tracking-[0.15em] text-textPrimary">Room code</h3>
            <p role="img" aria-label={`Room code: ${spelled}`} className="mt-4 flex justify-center gap-2">
                {code.split('').map((ch, i) => (
                    <span key={i} aria-hidden="true" className="flex h-16 w-12 items-center justify-center border border-surfaceLight bg-background font-data text-[34px] leading-none text-textPrimary">{ch}</span>
                ))}
            </p>
            <div className="mt-5 flex gap-2">
                <button type="button" onClick={copy} className="pixel-btn flex-1 px-4 py-3 font-data text-[12px] uppercase tracking-[0.12em]">{copied ? 'Copied ✓' : 'Copy code'}</button>
                {canShare && <button type="button" onClick={share} className="pixel-btn flex-1 px-4 py-3 font-data text-[12px] uppercase tracking-[0.12em]">Share</button>}
            </div>
            <p aria-live="polite" className="sr-only">{copied ? `Room code ${spelled} copied` : ''}</p>
        </section>
    );
}

/*
 * A 4 x 4 grid. `marks` maps cell -> 'shield' | 'broken' | 'miss' (a miss is
 * only ever shown on your OWN grid: where they shot you). `onPick` makes every
 * cell but a broken shield a button; `onHover` reports the cell under the
 * cursor. `hover` draws the other player's cursor as a crosshair on a cell;
 * `impact` pulses the cell a shot just landed on. A broken shield looks
 * disabled as well as cracked.
 *
 * Every cell is a block of brick wall (BrickArt.jsx): dark when nothing is
 * known of it, lit round a standing shield, ash round a broken one, holed by
 * a miss. The widths are picked so a cell is 32, 48, 64 or 80 px: a whole
 * number of screen pixels to each of the art's sixteen.
 */
function Grid({ marks, onPick = null, onHover = null, hover = null, impact = null, size = 'max-w-[204px]' }) {
    const cells = [];
    for (let c = 0; c < CELLS; c++) cells.push(c);
    return (
        <div className={`mx-auto grid w-full gap-1 ${size}`} style={{ gridTemplateColumns: `repeat(${GRID}, minmax(0, 1fr))` }} onPointerLeave={() => onHover?.(null)}>
            {cells.map((c) => {
                const m = marks[c];
                const canPick = !!onPick && m !== 'broken';
                const isHover = hover === c, isImpact = impact === c;
                return (
                    <button
                        key={c}
                        type="button"
                        disabled={!canPick}
                        onClick={() => onPick?.(c)}
                        onPointerEnter={() => onHover?.(c)}
                        aria-label={`Cell ${Math.floor(c / GRID) + 1}-${(c % GRID) + 1}${m ? `, ${m}` : ''}${isHover ? ', their cursor' : ''}${isImpact ? ', hit here' : ''}`}
                        className={`relative aspect-square overflow-hidden ${m === 'broken' ? 'opacity-70' : ''} ${canPick ? 'hover:ring-2 hover:ring-accent' : 'cursor-default'} ${isHover ? 'ring-2 ring-accent/70 ring-offset-0' : ''} ${isImpact ? 'duel-impact z-10 ring-1 ring-accent' : ''}`}
                    >
                        <BrickCell mark={m} seed={c} />
                        {isHover && <Crosshair />}
                    </button>
                );
            })}
        </div>
    );
}
/* The other player's cursor: a crosshair in pixels. */
function Crosshair() {
    const rows = ['..#..', '..#..', '##.##', '..#..', '..#..'];
    const cells = [];
    rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') cells.push([x, y]); }));
    return (
        <svg aria-hidden="true" viewBox="0 0 5 5" className="absolute inset-0 m-auto h-[40%] w-auto text-accent" shapeRendering="crispEdges">
            {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="currentColor" />)}
        </svg>
    );
}

/* The window, draining as one continuous bar: on each phase it jumps to the
   time left and then transitions to empty over exactly that long, so it never
   stutters with the clock's ticks. */
function Bar({ phaseKey, remainingMs, totalMs, accent = false, full = false }) {
    const ref = useRef(null);
    useEffect(() => {
        const el = ref.current; if (!el) return;
        const start = Math.max(0, Math.min(1, remainingMs / totalMs)) * 100;
        el.style.transition = 'none';
        el.style.width = full ? '100%' : `${start}%`;
        if (full) return;
        void el.offsetWidth; // flush, so the transition starts from `start`
        el.style.transition = `width ${Math.max(0, remainingMs)}ms linear`;
        el.style.width = '0%';
    }, [phaseKey]); // eslint-disable-line react-hooks/exhaustive-deps
    return (
        <div className="h-[2px] w-full bg-surfaceLight">
            <div ref={ref} className={`h-full ${accent ? 'bg-accent' : 'bg-textSecondary'}`} />
        </div>
    );
}

// What a grid shows. Your own grid (showShields): your shields, the ones they
// broke, and where their shots landed - you can see your own board. Their
// grid: the shields you broke, and - if the setting is on - where you missed.
const marksFor = (pl, { showShields, showMisses = showShields }) => {
    const marks = {};
    if (showShields) for (const c of pl.shields) marks[c] = 'shield';
    if (showMisses) for (const c of pl.missed) marks[c] = 'miss';
    for (const c of pl.broken) marks[c] = 'broken';
    return marks;
};
const shieldsLeft = (pl) => (pl.shields.length ? pl.shields.filter((c) => !pl.broken.includes(c)).length : SHIELDS - pl.broken.length);

/* What the other player is doing, in words. */
function doing(pl, view, isShooter) {
    if (view.phase === 'shot') return isShooter ? 'aiming…' : 'waiting';
    if (pl.activity === 'answered') return 'answered';
    if (pl.activity?.startsWith('typing:')) return pl.activity.slice(7); // what they are typing, live (the caret is drawn by the screen)
    if (pl.activity === 'thinking') return 'thinking…';
    if (pl.wrong > 0) return `${pl.wrong} wrong ${pl.wrong === 1 ? 'try' : 'tries'}`;
    return 'reading the card';
}

export default function Duel({ onExit }) {
    const [stage, setStage] = useState('menu'); // menu | place | lobby | match | over
    const [kind, setKind] = useState('bot');    // bot | host | join
    // the name the OTHER player sees for you: every screen calls you "You" itself
    const [me] = useState(() => ({ id: myId(), name: 'Your rival' }));
    const [shields, setShields] = useState([]);
    const [code, setCode] = useState('');
    const [joinCode, setJoinCode] = useState('');
    const [peers, setPeers] = useState([]);
    const [view, setView] = useState(null);     // what is rendered: the host's match, or the view it sent
    const [entry, setEntry] = useState('');
    const [note, setNote] = useState('');
    const [shake, setShake] = useState(false);
    const [marks, setMarks] = useState(readMarks);   // mark my shots on their grid
    const [now, setNow] = useState(() => performance.now());
    const match = useRef(null);                 // the engine, on the host only
    const room = useRef(null);
    const [connecting, setConnecting] = useState(false);   // a room asked for, not yet up
    const dial = useRef(null);                  // how long that is waited for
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

    // the sounds, from what changed in the view - the same on the host and a joiner
    const prevView = useRef(null);
    useEffect(() => {
        const was = prevView.current; prevView.current = view;
        if (!view || !was) { if (view && !was) play('begin'); return; }
        if (view.round !== was.round) play('deal');
        if (view.phase === 'reveal' && was.phase !== 'reveal' && view.lastShot) play(view.lastShot.t === 'kill' ? 'kill' : view.lastShot.t === 'hit' ? 'hit' : 'miss');
        if (view.phase === 'shot' && was.phase === 'answer') play(view.shooter === me.id ? 'right' : 'whisper');
        const v = view.lastVerdict, w = was.lastVerdict;
        if (v && v.id === me.id && !v.ok && (!w || w !== v) && view.players[me.id]?.wrong !== was.players[me.id]?.wrong) play('wrong');
        const foeId = view.order.find((id) => id !== me.id);
        if (view.phase === 'answer' && view.players[foeId]?.activity?.startsWith('typing:') && !was.players[foeId]?.activity?.startsWith('typing:')) play('whisper');
    }, [view]); // eslint-disable-line react-hooks/exhaustive-deps

    // the clock: 4 times a second, the host throws away cards and shots nobody took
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
        if (m.phase === 'answer') {
            apply((mm) => setActivity(mm, BOT.id, 'thinking'));
            if (Math.random() > BOT_ANSWERS) return undefined;
            const range = m.round <= SLOW_ROUNDS ? BOT_DELAY_SLOW : BOT_DELAY;
            const delay = range[0] + Math.random() * (range[1] - range[0]);
            // it types its word out, letter by letter, in the last part of its delay - you can read it
            const timers = [];
            const word = m.card.target; const start = delay * 0.55; const step = Math.max(120, (delay - start) / (word.length + 1));
            for (let i = 1; i <= word.length; i++) timers.push(setTimeout(() => apply((mm) => setActivity(mm, BOT.id, `typing:${word.slice(0, i)}`)), start + step * i));
            timers.push(setTimeout(() => apply((mm) => (mm.phase === 'answer' ? answer(mm, BOT.id, mm.card.target, performance.now()) : mm)), delay));
            return () => timers.forEach(clearTimeout);
        }
        if (m.phase === 'shot' && m.shooter === BOT.id) {
            // it thinks: the cursor wanders over a few cells, then it fires
            const timers = [];
            let at = 700;
            const wander = 3 + Math.floor(Math.random() * 3);
            for (let i = 0; i < wander; i++) {
                timers.push(setTimeout(() => apply((mm) => setHover(mm, BOT.id, Math.floor(Math.random() * CELLS))), at));
                at += 500 + Math.random() * 900;
            }
            timers.push(setTimeout(() => apply((mm) => { const cell = botAim(mm, BOT.id); return setHover(mm, BOT.id, cell); }), at));
            timers.push(setTimeout(() => apply((mm) => (mm.shooter === BOT.id ? shoot(mm, BOT.id, mm.players[BOT.id].hover ?? botAim(mm, BOT.id), performance.now()) : mm)), at + 900));
            return () => timers.forEach(clearTimeout);
        }
        return undefined;
    }, [phaseKey, kind, stage, apply]); // eslint-disable-line react-hooks/exhaustive-deps

    // ── the room, host or join ──────────────────────────────────────────
    const onMessage = useCallback((msg) => {
        if (kind === 'host') {
            if (msg.t === 'shields') { foeShields.current = msg.cells; foeInfo.current = { id: msg.id, name: msg.name || 'Them' }; setNote(`${msg.name || 'They'} placed their shields`); }
            if (msg.t === 'typing') apply((m) => setActivity(m, msg.id, msg.text ? `typing:${msg.text}` : ''));
            if (msg.t === 'hover') apply((m) => setHover(m, msg.id, msg.cell));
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

    // Leave the room, or stop asking for one: back to a duel with nobody on the other end.
    const hangUp = (why = '') => {
        clearTimeout(dial.current);
        room.current?.close(); room.current = null;
        setConnecting(false); setKind('bot'); setCode(''); setPeers([]); setNote(why);
    };
    // A room is only a room once its channel is up. Until then there is no code to read out and no
    // shields to place; if it cannot be reached (DIAL_MS at most), the menu says so and stays.
    const openAs = (asKind) => {
        const c = asKind === 'host' ? roomCode() : joinCode.trim().toUpperCase();
        if (asKind === 'join' && c.length !== 5) { setNote('A room code is five letters'); return; }
        let up = false, down = false;
        const fail = () => { if (up || down) return; down = true; hangUp('Online play is unavailable'); };
        const opened = openRoom(c, {
            me,
            onMessage: (m) => onMessageRef.current(m),
            onPresence: setPeers,
            onStatus: (ok) => {
                if (!ok) { fail(); return; }   // (a drop once the match is on is not this screen's to report)
                if (up || down) return;
                up = true;
                clearTimeout(dial.current);
                setConnecting(false); setKind(asKind); setCode(c); setStage('place');
            },
        });
        if (!opened) { setNote('Online play needs the cloud switched on in this build'); return; }
        if (down) { opened.close(); return; }
        room.current = opened;
        setNote(''); setConnecting(true);
        dial.current = setTimeout(fail, DIAL_MS);
    };
    useEffect(() => () => { clearTimeout(dial.current); room.current?.close(); }, []);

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
        setStage('lobby');
    };
    const typed = (value) => {
        if (value.length > entry.length) play('key');
        setEntry(value);
        const text = value.trim().toLowerCase().slice(0, 24);
        if (isHost) apply((m) => setActivity(m, me.id, text ? `typing:${text}` : ''));
        else room.current?.send({ t: 'typing', id: me.id, text });
    };
    const submit = () => {
        const word = entry.trim();
        if (!word || !view || view.phase !== 'answer') return;
        setEntry('');
        if (isHost) apply((m) => answer(m, me.id, word, performance.now()));
        else room.current?.send({ t: 'answer', id: me.id, word });
    };
    // A right word enters itself, as in the solo game and under the same setting: right as it stands, or it
    // waits to be sent. The host has the card; a joiner's came over the wire without its checks, so they are put back first.
    const [autoEnter] = useState(autoEnterOn);
    useEffect(() => {
        if (!autoEnter || stage !== 'match' || view?.phase !== 'answer' || !entry.trim()) return;
        const card = isHost ? match.current?.card : reviveCard(view.card);
        if (card && checkWord(card, entry, { exact: true })?.ok) submit();
    }, [entry]); // eslint-disable-line react-hooks/exhaustive-deps
    const hoverCell = (cell) => {
        if (!view || view.phase !== 'shot' || view.shooter !== me.id) return;
        if (isHost) apply((m) => setHover(m, me.id, cell));
        else room.current?.send({ t: 'hover', id: me.id, cell });
    };
    const aim = (cell) => {
        if (!view || view.phase !== 'shot' || view.shooter !== me.id) return;
        if (isHost) apply((m) => shoot(m, me.id, cell, performance.now()));
        else room.current?.send({ t: 'shot', id: me.id, cell });
    };
    // a wrong word shakes the line, as in the solo game
    const verdictKey = view?.lastVerdict ? `${view.lastVerdict.round}:${view.lastVerdict.id}:${view.players[view.lastVerdict.id]?.wrong}` : '';
    useEffect(() => {
        if (!view?.lastVerdict || view.lastVerdict.ok || view.lastVerdict.id !== me.id) return undefined;
        setShake(true); const id = setTimeout(() => setShake(false), 500); return () => clearTimeout(id);
    }, [verdictKey]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => { if (view?.phase === 'answer') inputRef.current?.focus(); }, [view?.phase, view?.round]);
    // the score climbs with the match: the rounds, and every shield that has fallen on either side
    const fallen = view ? Object.values(view.players).reduce((n, pl) => n + (pl.broken?.length || 0), 0) : 0;
    useEffect(() => { setIntensity(stage === 'match' ? Math.min(1, (view?.round || 0) / 14 + fallen * 0.13) : stage === 'over' ? 0.12 : 0); }, [stage, view?.round, fallen]);

    // ── screens ─────────────────────────────────────────────────────────
    const title = (t, className = '') => <h2 className={`font-heading text-2xl font-bold tracking-tight ${className}`}>{t}</h2>;
    // the top band, the same on every duel screen: the way home, the label, the note, the room code
    const band = (
        <TopBand>
            <Back onClick={onExit} className="-ml-[21px]" />
            <span className="font-heading text-2xl font-bold tracking-tight">Duel</span>
            <Hint label="The duel" className="ml-2">
                <p className="font-heading text-base leading-relaxed text-textPrimary">Two players, one card at a time. The first right word takes a shot at the other player's hidden shields. Three shields each, no points: the last one standing wins.</p>
            </Hint>
            {kind !== 'bot' && code && <span aria-label={`Room code: ${code.split('').join(' ')}`} className="ml-auto font-data text-[16px] uppercase tracking-[0.25em] text-textPrimary">{code}</span>}
        </TopBand>
    );
    // the footer during a match: your shields, red while they stand, grey once broken
    const footShields = (pl) => (
        <FootBand>
            <div className="mx-auto flex items-center gap-3" aria-label={`Your shields: ${shieldsLeft(pl)} of ${SHIELDS}`}>
                {Array.from({ length: SHIELDS }, (_, i) => {
                    const up = i < shieldsLeft(pl);
                    return <BrickShield key={i} broken={!up} className={up ? '' : 'opacity-50'} />;
                })}
            </div>
        </FootBand>
    );

    if (stage === 'menu') {
        return (
            <div className="pt-1">
                {band}
                <div className="mt-2 flex flex-col gap-3">
                    <button type="button" onClick={() => { hangUp(); setStage('place'); }} className="pixel-btn is-primary w-full px-6 py-5 font-data text-[14px] uppercase tracking-[0.12em]">VS comp</button>
                    <button type="button" onClick={() => openAs('host')} disabled={!hasCloud || connecting} className="pixel-btn w-full px-6 py-5 font-data text-[14px] uppercase tracking-[0.12em]">Host a room</button>
                    <div className="flex gap-2">
                        <input value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase())} placeholder="ROOM CODE" maxLength={5} disabled={!hasCloud} aria-label="Room code" className="min-w-0 flex-1 border border-surfaceLight bg-transparent px-4 font-data text-[14px] uppercase tracking-[0.3em] outline-none focus:border-accent/60 placeholder:text-textSecondary/40 disabled:opacity-40" />
                        <button type="button" onClick={() => openAs('join')} disabled={!hasCloud || connecting} className="pixel-btn px-6 py-5 font-data text-[14px] uppercase tracking-[0.12em]">Join</button>
                    </div>
                    {!hasCloud && <p className="font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">Online play needs the cloud switched on in this build</p>}
                    {(connecting || note) && <p aria-live="polite" className="font-data text-[11px] uppercase tracking-[0.15em] text-accent">{connecting ? 'Connecting' : note}</p>}
                </div>
            </div>
        );
    }

    if (stage === 'place' || stage === 'lobby') {
        const placed = {}; for (const c of shields) placed[c] = 'shield'; // (not `marks`: that is the setting)
        const toggle = (c) => setShields((s) => (s.includes(c) ? s.filter((x) => x !== c) : s.length < SHIELDS ? [...s, c] : s));
        return (
            <div className="pt-1">
                {band}
                {stage === 'place' ? (
                    title('Place your shields', 'text-center')
                ) : (
                    <>
                        {title('Waiting')}
                        <p className="mt-2 font-heading text-base text-textSecondary">
                            {kind === 'host' ? (peers.length > 1 ? 'They are placing their shields.' : 'No one has joined yet.') : 'The host starts the match.'}
                        </p>
                    </>
                )}
                {kind === 'host' && code && peers.length < 2 && <RoomCode code={code} />}
                <div className="mt-6">
                    <div className="mb-2 text-center font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary" aria-label={`${shields.length} of ${SHIELDS} shields placed`}>{shields.length}/{SHIELDS}</div>
                    <Grid marks={placed} onPick={stage === 'place' ? toggle : null} size="max-w-[268px]" />
                </div>
                {stage === 'place' && (
                    <>
                        {/* the one setting, decided before the match */}
                        <button
                            type="button"
                            onClick={() => { const on = !marks; setMarks(on); writeMarks(on); }}
                            aria-pressed={marks}
                            className="mt-6 flex w-full items-center justify-between pixel-btn px-4 py-3 text-left font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary"
                        >
                            <span>Mark my shots</span>
                            <span className={marks ? 'text-accent' : ''}>{marks ? 'On' : 'Off'}</span>
                        </button>
                        <button type="button" onClick={ready} disabled={shields.length !== SHIELDS} className="pixel-btn is-primary mt-4 w-full px-6 py-5 font-data text-[14px] uppercase tracking-[0.12em] disabled:opacity-40">Ready</button>
                    </>
                )}
                {note && <p className="mt-4 font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">{note}</p>}
            </div>
        );
    }

    if (!view) return null;
    const mine = view.players[me.id];
    const foeId = view.order.find((id) => id !== me.id);
    const foe = view.players[foeId];
    const hostNow = isHost ? now : now + clockOffset.current;
    const total = view.phase === 'answer' ? CARD_MS : view.phase === 'reveal' ? revealMs(view.round) : SHOT_MS;

    if (stage === 'over') {
        const won = view.winner === me.id;
        return (
            <div className="pt-1 text-center duel-enter">
                {band}
                <div className={`glitch-in mt-4 font-heading text-5xl font-bold ${won ? 'text-accent' : ''}`}>{won ? 'You win' : `${foe.name} wins`}</div>
                <div className="mx-auto mt-8 grid max-w-[460px] grid-cols-2 gap-4">
                    <div><div className="mb-2 font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">Your grid · {shieldsLeft(mine)} left</div><Grid marks={marksFor(mine, { showShields: true })} size="max-w-[140px] sm:max-w-[204px]" /></div>
                    <div><div className="mb-2 font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">{foe.name} · {shieldsLeft(foe)} left</div><Grid marks={marksFor(foe, { showShields: true, showMisses: true })} size="max-w-[140px] sm:max-w-[204px]" /></div>
                </div>
                <div className="mt-8 flex flex-wrap justify-center gap-3">
                    {kind === 'bot' && <button type="button" onClick={() => { setShields([]); setView(null); setStage('place'); }} className="pixel-btn is-primary px-8 py-4 font-data text-[14px] uppercase tracking-[0.1em]">Again</button>}
                    <button type="button" onClick={onExit} className="pixel-btn px-8 py-4 font-data text-[14px] uppercase tracking-[0.1em] text-textSecondary hover:text-textPrimary">Home</button>
                </div>
            </div>
        );
    }

    const card = view.card;
    const iShoot = view.phase === 'shot' && view.shooter === me.id;
    const theyShoot = view.phase === 'shot' && view.shooter === foeId;
    const verdict = view.lastVerdict?.round === view.round && view.lastVerdict.id === me.id ? view.lastVerdict : null;
    const lastShot = view.lastShot;

    // ── the attack: its own screen. The shooter gets the other grid, big, to
    // aim at; the other player gets their own grid, big, and watches the shot
    // land. The result stays a beat (phase 'reveal'), then the cards return.
    if (view.phase === 'shot' || view.phase === 'reveal') {
        const shooterIsMe = view.shooter === me.id || (view.phase === 'reveal' && lastShot?.id === me.id);
        const word = view.lastVerdict?.ok ? view.lastVerdict.word : '';
        const result = view.phase === 'reveal' && lastShot ? lastShot : null;
        const target = shooterIsMe ? foe : mine;
        const headline = result
            ? result.t === 'hit' ? (shooterIsMe ? 'Shield broken' : 'Your shield broke')
            : result.t === 'kill' ? (shooterIsMe ? 'Straight through' : 'They are through')
            : result.t === 'miss' ? (shooterIsMe ? 'Nothing there' : 'They missed') : ''
            : shooterIsMe ? 'Your shot' : `${foe.name} is aiming`;
        const sub = result
            ? result.t === 'hit' ? `${shieldsLeft(target)} ${shieldsLeft(target) === 1 ? 'shield' : 'shields'} left`
            : result.t === 'kill' ? 'No shields left'
            : shooterIsMe && result.again ? 'Tried before' : ''
            : word;
        const struck = result && (result.t === 'hit' || result.t === 'kill');
        return (
            <div key={`${view.round}:${view.phase}`} className={`pt-2 duel-enter ${struck ? 'duel-hit' : ''}`}>
                {band}
                {footShields(mine)}
                <div className="text-center font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">{shooterIsMe ? `${foe.name}'s grid` : 'Your grid'}</div>
                <div className="mt-2"><Bar phaseKey={`${view.round}:${view.phase}`} remainingMs={view.deadline - hostNow} totalMs={total} accent={!result} full={!!result} /></div>
                <div className={`mt-8 text-center font-heading text-3xl font-bold tracking-tight ${struck ? 'text-accent' : ''}`}>{headline}</div>
                <p className="mt-2 min-h-[1.5em] text-center font-data text-[11px] uppercase tracking-[0.2em] text-textSecondary">{sub}</p>
                <div className="mt-8">
                    <Grid
                        marks={marksFor(target, { showShields: !shooterIsMe, showMisses: shooterIsMe ? marks : true })}
                        onPick={iShoot ? aim : null}
                        onHover={iShoot ? hoverCell : null}
                        hover={!shooterIsMe && view.phase === 'shot' ? view.players[view.shooter]?.hover ?? null : null}
                        impact={result ? result.cell ?? null : null}
                        size="max-w-[332px]"
                    />
                </div>
                <div className="mt-6 flex items-baseline justify-between font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">
                    <span>{shooterIsMe ? 'Their shields' : 'Your shields'}</span><span>{shieldsLeft(target)} left</span>
                </div>
            </div>
        );
    }

    const typingLive = foe.activity?.startsWith('typing:');
    return (
        <div key={`${view.round}:card`} className="pt-2 duel-enter">
            {band}
            {footShields(mine)}
            {/* ── top: the opponent, and what they are doing ───────────────── */}
            <div className="text-center font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">{foe.name} · {shieldsLeft(foe)} {shieldsLeft(foe) === 1 ? 'shield' : 'shields'}</div>
            <div className={`mt-1 text-center font-data text-[11px] uppercase tracking-[0.2em] ${theyShoot ? 'text-accent' : 'text-textSecondary'}`}>{doing(foe, view, theyShoot)}{typingLive && <span className="duel-caret">▮</span>}</div>
            <div className="mt-2 h-5 text-center font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">
                {lastShot && lastShot.round === view.round - 1 && lastShot.t === 'hit' ? `${lastShot.id === me.id ? 'You' : foe.name} broke a shield` : ''}
            </div>

            {/* ── middle: the card, centred, and your answer ───────────────── */}
            <div className="mt-6 text-center font-heading text-3xl font-bold tracking-tight">{card.prompt.label}</div>
            <Rules card={card} className="mt-3" />
            {/* the line you write on is the clock: the round's time, red, draining to grey */}
            <div className={`mt-5 ${shake ? 'animate-[shake_0.4s_ease]' : ''}`}>
                <div className="relative">
                    <input
                        ref={inputRef}
                        value={entry}
                        onChange={(e) => typed(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && submit()}
                        disabled={view.phase !== 'answer'}
                        placeholder={view.phase === 'answer' ? 'Type a word' : view.lastVerdict?.ok && view.lastVerdict.round === view.round ? view.lastVerdict.word : ''}
                        autoComplete="off" autoCorrect="off" spellCheck="false" enterKeyHint="go" aria-label="Your answer"
                        className="w-full bg-transparent px-11 py-3 text-center font-heading text-2xl outline-none placeholder:text-textSecondary/40 disabled:placeholder:text-accent"
                    />
                    <SubmitArrow show={view.phase === 'answer' && !!entry.trim()} onSubmit={submit} />
                </div>
                <Bar phaseKey={`${view.round}:${view.phase}`} remainingMs={view.deadline - hostNow} totalMs={total} accent />
            </div>
            <p className="mt-2 h-5 text-center font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">
                {verdict && !verdict.ok ? verdict.message : ''}
            </p>
        </div>
    );
}
