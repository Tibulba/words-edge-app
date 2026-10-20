import React, { useEffect, useRef, useState } from 'react';
import WordsEdge from './components/WordsEdge';
import WordsEdgeLogo from './components/WordsEdgeLogo';
import { ArcanaStage, ArcanaCollection } from './components/ArcanaCard';
import { ARCANA, collection, history, lastUnlocked } from './game/arcana';
import CrystalBall from './components/CrystalBall';
import { ScreenHead } from './components/Nav';
import Account, { useUser } from './screens/Account';
import Leaderboard from './screens/Leaderboard';
import Duel from './components/Duel';
import { unlock, soundOn, setSoundOn, play } from './lib/sfx';
import { startMusic, stopMusic, duckMusic } from './lib/music';
import { FrameContext } from './components/Frame';
import { hasCloud, submitBest, nameOf, topScores } from './lib/supabase';

/*
 * Words Edge, the app. One column, phone first. Four places: home, a run
 * the collection, the board, and about. No router: the
 * screen is state, and the browser's back button steps home.
 */
const Btn = ({ children, primary = false, ...p }) => (
    <button type="button" {...p} className={`monolithic-btn w-full px-6 py-5 font-data text-[14px] uppercase tracking-[0.12em] ${primary ? 'is-primary' : ''} ${p.className || ''}`}>{children}</button>
);
export default function App() {
    const [screen, setScreen] = useState('home'); // home | play | collection | board | account | about
    const user = useUser();
    const [how, setHow] = useState(false); // the how-to-play, on the home screen
    // the haze's floor: it is gone by the top of Play. Declared here, above the
    // early returns: a hook after them renders on the home screen only, and the
    // moment the screen changes React sees fewer hooks and throws.
    const playRef = useRef(null);
    // the page frame's bands, handed to the screens (see components/Frame.jsx)
    const [bands, setBands] = useState({ top: null, foot: null });
    // the gate: one tap (or key) to enter, which is the gesture the browser
    // needs before it lets the room's sound begin; the title then reveals
    const [entered, setEntered] = useState(false);
    const topRef = (n) => { if (n) setBands((b) => (b.top === n ? b : { ...b, top: n })); };
    const footRef = (n) => { if (n) setBands((b) => (b.foot === n ? b : { ...b, foot: n })); };
    // a finished run goes to the board when someone is signed in
    const onRun = (r) => { if (user) submitBest(user, r.peak, r.cleared); };
    const go = (s) => { setScreen(s); if (s !== 'home') window.history.pushState({ s }, ''); };
    const [sound, setSound] = useState(soundOn);
    useEffect(() => {
        const onPop = () => setScreen('home');
        const onKey = (e) => { if (e.key === 'Escape') setHow(false); };
        // browsers keep audio locked until a gesture: the first tap or key opens
        // it, and the room's music starts with it (after its own fade-in)
        const onGesture = () => { unlock(); startMusic(); };
        // fetch and decode the track now, and start it if the browser lets us before a gesture
        startMusic();
        const onVis = () => { if (document.hidden) stopMusic(0.4); else startMusic(); };
        document.addEventListener('visibilitychange', onVis);
        window.addEventListener('popstate', onPop); window.addEventListener('keydown', onKey);
        window.addEventListener('pointerdown', onGesture, { passive: true }); window.addEventListener('keydown', onGesture);
        return () => { window.removeEventListener('popstate', onPop); window.removeEventListener('keydown', onKey); window.removeEventListener('pointerdown', onGesture); window.removeEventListener('keydown', onGesture); document.removeEventListener('visibilitychange', onVis); };
    }, []);
    // the music sits under a run or a duel, and comes back up on the home screen
    useEffect(() => { duckMusic(screen === 'play' || screen === 'fools' || screen === 'duel'); }, [screen]);
    const home = () => setScreen('home');

    // Each screen carries its own way home, beside its title (or beside Points, in a run).
    // Every page sits in the same frame: a top band, the body starting right
    // under it, a footer - so headlines land in the same spot.
    const page = (body) => (
        <FrameContext.Provider value={bands}>
            <div className="we-shell we-shell--page">
                <div className="we-top" ref={topRef} />
                <div className="we-body">{body}</div>
                <div className="we-foot" ref={footRef} />
            </div>
        </FrameContext.Provider>
    );
    if (screen === 'play') return page(<WordsEdge onExit={home} onRun={onRun} />);
    // Fool's mode: no onRun - its scores never go to the board
    if (screen === 'fools') return page(<WordsEdge mode="fools" onExit={home} />);
    if (screen === 'duel') return page(<Duel onExit={home} />);
    if (screen === 'collection') return page(<Collection onBack={home} />);
    if (screen === 'about') return page(<About onBack={home} />);
    if (screen === 'board') return page(<Leaderboard user={user} onBack={home} onSignIn={() => go('account')} />);
    if (screen === 'account') return page(<Account user={user} onBack={home} />);

    const h = history(); const owned = collection(); const have = Object.keys(owned).length;
    const foolOwned = !!owned['fools-cap']; // The Fool's Cap unlocks Fool's mode
    const played = h.runs > 0; // the first run unlocks the rest of the home screen
    return (
        !entered ? (
        <Gate onEnter={() => { unlock(); startMusic(); setEntered(true); }} />
        ) : (
        <div className="we-shell we-shell--title">
            {/* the title screen keeps the same bands, empty, so the frame is the same everywhere */}
            <div className="we-top" aria-hidden="true" />
            <div className="we-foot" aria-hidden="true" />
            <div className="we-body">
            {/* The page glitches in, piece by piece - the mark, the line, the
                buttons, the small type - the same entrance the cards use. The ball
                does not glitch: its own fire reveals it. */}
            <div className="text-center">
                {/* the crystal ball: your last card through the glass, or potential */}
                {/* the base dissolves toward its bottom; the wordmark is pulled up into
                    that fade so the type rises out of it rather than sitting on a shelf */}
                <CrystalBall card={lastUnlocked()} floorRef={playRef} className="-mb-6" />
                {/* the mark, centred on its own; the ? hangs off its right edge without moving it.
                    z-2: the ball's canvas (z-1) overlaps the top of the mark by the -mb-6, and
                    the mark must sit ON the base's fade, not under the fumes */}
                <div className="glitch-in relative z-[2] mx-auto w-[360px] max-w-full">
                    {/* the shadow sits on a wrapper, not the svg: an inline svg clips its
                        filter output to its own box, which cut the halo flat at the edges */}
                    <div className="wordmark-shadow">
                        <WordsEdgeLogo className="block h-auto w-full overflow-visible text-accent" />
                    </div>
                    <button type="button" onClick={() => setHow((v) => !v)} aria-expanded={how} aria-label="How to play" className="absolute -right-8 -top-1 inline-flex h-7 w-7 items-center justify-center rounded-full border border-surfaceLight font-data text-[12px] text-textSecondary hover:border-accent hover:text-accent">?</button>
                </div>
                <h1 className="glitch-in mt-6 font-heading text-3xl font-bold tracking-tight" style={{ animationDelay: '0.14s' }}><span className="outline-text">Type fast.</span> Think faster.</h1>
            </div>

            <div className="glitch-in mt-10 flex flex-col gap-3" style={{ animationDelay: '0.28s' }}>
                <Btn primary ref={playRef} onClick={() => { play('toll'); go('play'); }}><span className="inline-flex items-center justify-center gap-3"><PlayIcon />Play</span></Btn>
                {played && (
                    <Btn onClick={() => { play('woosh'); go('collection'); }}>
                        <span className="inline-flex items-center justify-center gap-3">
                            <CardIcon />
                            Your arcana
                            <span className="text-textSecondary">{have}/{ARCANA.length}</span>
                        </span>
                    </Btn>
                )}
                {/* The duel: two players, one card, shields on a grid. Points don't matter. */}
                {played && (
                    <Btn onClick={() => { play('toll'); go('duel'); }}>
                        <span className="inline-flex items-center justify-center gap-3"><GridIcon />Duel</span>
                    </Btn>
                )}
                {/* Fool's mode: pick the word from four. Shown once you have played;
                    The Fool's Cap unlocks it, and the locked button says so. */}
                {played && (
                    <Btn onClick={() => { play('jingle'); go('fools'); }} disabled={!foolOwned} aria-label={foolOwned ? "Fool's mode" : "Fool's mode, locked: The Fool's Cap unlocks it"}>
                        <span className="inline-flex items-center justify-center gap-3">
                            <CapIcon />
                            Fool's mode
                            {!foolOwned && <span className="text-textSecondary">· The Fool's Cap unlocks it</span>}
                        </span>
                    </Btn>
                )}
            </div>

            {/* earned by playing: the best, and the board */}
            {played && <p className="mt-6 text-center font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">Best {h.best.toLocaleString('en-GB')}</p>}
            {played && hasCloud && <HomeBoard user={user} onMore={() => go('board')} onSignIn={() => go('account')} />}

            <div className="glitch-in mt-8 flex flex-col items-center gap-3" style={{ animationDelay: '0.42s' }}>
                {played && hasCloud && (
                    <button type="button" onClick={() => go('account')} className="font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">
                        {user ? `Signed in as ${nameOf(user)}` : 'Sign in for the board'}
                    </button>
                )}
                <button type="button" onClick={() => go('about')} className="font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">Free. No ads. About the game</button>
                <button type="button" onClick={() => { const on = !sound; setSound(on); setSoundOn(on); if (on) startMusic(); else stopMusic(); }} aria-pressed={sound} className="font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary hover:text-accent">
                    Sound {sound ? 'on' : 'off'}
                </button>
            </div>
            </div>

            {/* How to play: an overlay over the home screen, so opening it moves
                nothing underneath. Backdrop, Escape or the ? again close it. */}
            {how && (
                <div
                    className="fixed inset-0 z-20 flex items-center justify-center bg-background/90 p-6 backdrop-blur-sm"
                    onMouseDown={(e) => e.target === e.currentTarget && setHow(false)}
                    role="dialog" aria-modal="true" aria-label="How to play"
                >
                    <div className="glitch-in w-full max-w-sm border border-surfaceLight bg-background p-6">
                        <div className="mb-3 flex items-center justify-between">
                            <span className="font-data text-[11px] uppercase tracking-[0.2em] text-accent">How to play</span>
                            <button type="button" onClick={() => setHow(false)} aria-label="Close" className="font-heading text-xl leading-none text-textSecondary hover:text-accent">✕</button>
                        </div>
                        <p className="font-heading text-base leading-relaxed text-textPrimary">
                            You get a category and a letter. Type a word that fits both. The faster you answer, the more points you keep.
                            Skip if you are stuck; it costs more the further you get. When your points run out, the run ends and you unlock your cards.
                        </p>
                    </div>
                </div>
            )}
        </div>
        )
    );
}

/*
 * The gate. The room asks before it lets you in; the answer is the tap (or
 * the Enter key) that browsers need before any sound, so the music begins
 * with it and the title reveals after. The lines glitch in one by one, the
 * way the cards do. "Turn back" is a door painted on the wall.
 */
function Gate({ onEnter }) {
    const [back, setBack] = useState(0);
    useEffect(() => {
        const onKey = (e) => { if (e.key === 'Enter') onEnter(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onEnter]);
    const turnBack = () => { setBack((n) => n + 1); };
    const backText = ['Turn back', 'There is no back.', 'Only the door.', 'It is waiting.'][Math.min(back, 3)];
    return (
        <div className="we-gate" role="dialog" aria-labelledby="gate-q">
            <div className="w-full max-w-[520px] px-5 text-center">
                <div className="glitch-in flex justify-center text-accent"><EyeIcon /></div>
                <div className="glitch-in mt-6 font-data text-[11px] uppercase tracking-[0.35em] text-textSecondary" style={{ animationDelay: '0.3s' }}>The threshold</div>
                <h1 id="gate-q" className="glitch-in mt-3 font-heading text-3xl font-bold tracking-tight sm:text-4xl" style={{ animationDelay: '0.6s' }}>Are you ready to enter?</h1>
                <p className="glitch-in mx-auto mt-4 max-w-[340px] font-heading text-base leading-relaxed text-textSecondary" style={{ animationDelay: '1s' }}>
                    Past this door, words have edges. Whatever you speak here is kept.
                </p>
                <div className="glitch-in mt-10 flex flex-col items-center gap-4" style={{ animationDelay: '1.5s' }}>
                    <button type="button" onClick={onEnter} autoFocus className="monolithic-btn is-primary px-10 py-4 font-data text-[14px] uppercase tracking-[0.12em]">I am ready</button>
                    <button type="button" onClick={turnBack} className="font-data text-[11px] uppercase tracking-[0.25em] text-textSecondary/60 transition-colors hover:text-textSecondary">{backText}</button>
                </div>
            </div>
        </div>
    );
}

/* An eye, in pixels, open: the room sees you before you see it. */
function EyeIcon() {
    const rows = ['....#####....', '..##.....##..', '.#...###...#.', '#...#####...#', '#...##.##...#', '#...#####...#', '.#...###...#.', '..##.....##..', '....#####....'];
    const cells = [];
    rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') cells.push([x, y]); }));
    return (
        <svg aria-hidden="true" viewBox="0 0 13 9" width="52" height="36" shapeRendering="crispEdges" className="we-gate-eye">
            {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="currentColor" />)}
        </svg>
    );
}

/* Play, in pixels: a 5 x 7 arrow. */
function PlayIcon() {
    const rows = ['#....', '##...', '###..', '####.', '###..', '##...', '#....'];
    const cells = [];
    rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') cells.push([x, y]); }));
    return (
        <svg aria-hidden="true" viewBox="0 0 5 7" width="12" height="17" shapeRendering="crispEdges" className="text-accent">
            {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="currentColor" />)}
        </svg>
    );
}

/* The duel, in pixels: a 4 x 4 grid with a shield on it, on a 9 x 9 grid. */
function GridIcon() {
    const rows = ['#########', '#.#.#.#.#', '#########', '#.#.###.#', '#########', '#.#.#.#.#', '#########', '#.#.#.#.#', '#########'];
    const cells = [];
    rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') cells.push([x, y]); }));
    return (
        <svg aria-hidden="true" viewBox="0 0 9 9" width="16" height="16" shapeRendering="crispEdges" className="text-accent">
            {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="currentColor" />)}
        </svg>
    );
}

/* The Fool's Cap, in pixels: three points and a brim, on a 9 x 7 grid. */
function CapIcon() {
    const rows = ['#...#...#', '#...#...#', '##.###.##', '#########', '.#######.', '.#######.', '..#####..'];
    const cells = [];
    rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') cells.push([x, y]); }));
    return (
        <svg aria-hidden="true" viewBox="0 0 9 7" width="18" height="14" shapeRendering="crispEdges" className="text-accent">
            {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="currentColor" />)}
        </svg>
    );
}

/* A card, in pixels: a 7 x 9 grid, the frame and a mark in the middle. */
function CardIcon() {
    const rows = ['#######', '#.....#', '#..#..#', '#.###.#', '#..#..#', '#.....#', '#..#..#', '#.....#', '#######'];
    const cells = [];
    rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') cells.push([x, y]); }));
    return (
        <svg aria-hidden="true" viewBox="0 0 7 9" width="14" height="18" shapeRendering="crispEdges" className="text-accent">
            {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="currentColor" />)}
        </svg>
    );
}

/* The top of the all-time board, on the home screen once you have played: other people's scores, and yours among them. */
function HomeBoard({ user, onMore, onSignIn }) {
    const [rows, setRows] = useState(null);
    useEffect(() => { topScores(5).then(setRows); }, [user]);
    if (!rows || rows.length === 0) return null;
    return (
        <div className="mt-8">
            <div className="mb-2 flex items-baseline justify-between font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">
                <span>All time</span>
                <button type="button" onClick={onMore} className="hover:text-accent">See all →</button>
            </div>
            <ol className="divide-y divide-surfaceLight border-y border-surfaceLight">
                {rows.map((r, i) => (
                    <li key={`${r.handle}-${i}`} className="flex items-center gap-4 py-2">
                        <span className="w-6 font-data text-[12px] tabular-nums text-textSecondary">{i + 1}</span>
                        <span className="min-w-0 flex-1 truncate font-heading text-base">{r.handle}</span>
                        <span className="font-heading text-base font-bold tabular-nums">{r.best.toLocaleString('en-GB')}</span>
                    </li>
                ))}
            </ol>
            {!user && <button type="button" onClick={onSignIn} className="mt-3 font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary hover:text-accent">Sign in to put your score up →</button>}
        </div>
    );
}

/* Your Arcana: the same stage as the end of a run - triangles through the whole
   deck, locked cards as a tease, a ? for the words - opening on the first card
   you own, or the top of the deck if you own none yet. */
function Collection({ onBack }) {
    const owned = collection();
    const have = Object.keys(owned).length;
    const [stage, setStage] = useState(() => Math.max(0, ARCANA.findIndex((c) => owned[c.id])));
    return (
        <div className="pt-1">
            <ScreenHead
                onBack={onBack}
                title="Your arcana"
                hintLabel="Your arcana"
                hint={have ? 'Cards for how a run went. Rare ones need a particular kind of run.' : 'Nothing earned yet. Page through to see what is out there, and what it takes.'}
            />
            <ArcanaStage owned={owned} stage={stage} setStage={setStage} className="mt-6" />
            <ArcanaCollection
                owned={owned}
                current={ARCANA[stage]}
                onSelect={(c) => setStage(Math.max(0, ARCANA.findIndex((a) => a.id === c.id)))}
                browseLocked
                className="mt-8"
            />
        </div>
    );
}

function About({ onBack }) {
    return (
        <div className="pt-1 font-heading text-base leading-relaxed text-textPrimary">
            <ScreenHead onBack={onBack} title="About" />
            <p className="mt-4">Words Edge is a word game. Each card gives you a category and a letter rule, and the card's value bleeds away while you think. Type a word that fits, bank the value, move on. Skip and it costs you. Run out and the run ends, and you unlock cards of the arcana for how it went.</p>
            <p className="mt-4">It is free, with no ads and no account. Your collection lives on this device.</p>
            <p className="mt-4">The dictionary is thin in places. When you know a word fits and the game disagrees, say so: <em>I don't care, I'm right</em> is a real button.</p>
            <p className="mt-4 text-textSecondary">Made by Slayer.studio.</p>
        </div>
    );
}
