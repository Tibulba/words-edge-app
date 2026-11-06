import React, { useEffect, useRef, useState } from 'react';
import WordsEdge from './components/WordsEdge';
import WordsEdgeLogo from './components/WordsEdgeLogo';
import { ArcanaStage, ArcanaCollection } from './components/ArcanaCard';
import { ARCANA, collection, history, lastUnlocked, newArcana, seenArcana } from './game/arcana';
import CrystalBall from './components/CrystalBall';
import { ScreenHead } from './components/Nav';
import Account, { useUser } from './screens/Account';
import Leaderboard from './screens/Leaderboard';
import Duel from './components/Duel';
import { unlock, soundOn, setSoundOn, play } from './lib/sfx';
import { startMusic, stopMusic, preloadMusic } from './lib/music';
import { startScore, stopScore, setIntensity } from './lib/score';
import { FrameContext } from './components/Frame';
import GateEye from './components/GateEye';
import Sage, { isSageAdmin } from './screens/Sage';
import { loadLexicon } from './game/lexicon';
import { syncSage } from './game/sage';
import { towerOn, builderLook, setBuilderLook } from './lib/flags';
import { hasCloud, submitBest, nameOf, topScores } from './lib/supabase';

/*
 * Words Edge, the app. One column, phone first. Four places: home, a run
 * the collection, the board, and about. No router: the
 * screen is state, and the browser's back button steps home.
 */
const Btn = ({ children, primary = false, ...p }) => (
    <button type="button" {...p} className={`monolithic-btn w-full px-6 py-5 font-data text-[14px] uppercase tracking-[0.12em] ${primary ? 'is-primary' : ''} ${p.className || ''}`}>{children}</button>
);
// The title screen's chant or the game's score, never both.
const GAME = new Set(['play', 'fools', 'duel']);
// Nothing plays until the player presses Enter on the gate: no autoplay on load,
// and a stray click anywhere else starts nothing.
// Once a player has passed the gate it is not shown again (we:entered).
const ENTERED_KEY = 'we:entered';
const wasEntered = () => { try { return localStorage.getItem(ENTERED_KEY) === '1'; } catch { return false; } };
let gateOpen = wasEntered();
function playFor(screen) {
    if (!gateOpen) return;
    if (GAME.has(screen)) { stopMusic(1.5); setIntensity(0); startScore(screen === 'fools' ? 'fools' : 'rite'); } else { stopScore(1.5); startMusic(); }
}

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
    const [entered, setEntered] = useState(wasEntered);
    const topRef = (n) => { if (n) setBands((b) => (b.top === n ? b : { ...b, top: n })); };
    const footRef = (n) => { if (n) setBands((b) => (b.foot === n ? b : { ...b, foot: n })); };
    // a finished run goes to the board when someone is signed in
    const onRun = (r) => { if (user) submitBest(user, r.peak, r.cleared); };
    const screenRef = useRef(screen);
    const go = (s) => { setScreen(s); if (s !== 'home') window.history.pushState({ s }, ''); };
    const [sound, setSound] = useState(soundOn);
    useEffect(() => {
        const onPop = () => setScreen('home');
        const onKey = (e) => { if (e.key === 'Escape') setHow(false); };
        // fetch and decode the track now, and start it if the browser lets us before a gesture
        // fetch and decode the chant now, silently: Enter on the gate starts it at once
        preloadMusic();
        // A returning player skips the gate. Browsers that trust the site let the
        // chant start at once; the rest need one gesture, so the first tap or key
        // starts it (only for players who have been through the gate before).
        let onFirst = null;
        if (gateOpen) {
            playFor(screenRef.current);
            onFirst = () => { unlock(); playFor(screenRef.current); window.removeEventListener('pointerdown', onFirst); window.removeEventListener('keydown', onFirst); };
            window.addEventListener('pointerdown', onFirst, { passive: true }); window.addEventListener('keydown', onFirst);
        }
        // the lexicon (is this a word?) and what S.A.G.E. has learned, for the verdicts
        loadLexicon();
        syncSage();
        const onVis = () => { if (document.hidden) { stopMusic(0.4); stopScore(0.4); } else playFor(screenRef.current); };
        document.addEventListener('visibilitychange', onVis);
        window.addEventListener('popstate', onPop); window.addEventListener('keydown', onKey);
       
        return () => { window.removeEventListener('popstate', onPop); window.removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onVis); if (onFirst) { window.removeEventListener('pointerdown', onFirst); window.removeEventListener('keydown', onFirst); } };
    }, []);
    // the chant belongs to the title screen; a run, a Fool's run and a duel have their own score
    screenRef.current = screen;
    useEffect(() => { playFor(screen); }, [screen]);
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
    if (screen === 'sage') return page(<Sage user={user} onBack={home} />);

    const h = history(); const owned = collection(); const have = Object.keys(owned).length;
    const foolOwned = !!owned['fools-cap']; // The Fool's Cap unlocks Fool's mode
    const played = h.runs > 0; // the first run unlocks the rest of the home screen
    return (
        !entered ? (
        <Gate onEnter={() => { unlock(); gateOpen = true; try { localStorage.setItem(ENTERED_KEY, '1'); } catch { /* private */ } playFor(screen); setEntered(true); }} />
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
                <CrystalBall card={lastUnlocked()} floorRef={playRef} className="-mb-11" />
                {/* the mark, centred on its own; the ? hangs off its right edge without moving it.
                    z-2: the ball's canvas (z-1) overlaps the top of the mark by the -mb-6, and
                    the mark must sit ON the base's fade, not under the fumes */}
                <div className="glitch-in relative z-[2] mx-auto w-[276px] max-w-full">
                    {/* the shadow sits on a wrapper, not the svg: an inline svg clips its
                        filter output to its own box, which cut the halo flat at the edges */}
                    <div className="wordmark-shadow">
                        <WordsEdgeLogo className="block h-auto w-full overflow-visible text-accent" />
                    </div>
                    <button type="button" onClick={() => setHow((v) => !v)} aria-expanded={how} aria-label="How to play" style={{ left: "89%", top: "17%" }} className="absolute inline-flex h-7 w-7 items-center justify-center rounded-full border border-surfaceLight font-data text-[12px] text-textSecondary hover:border-accent hover:text-accent">?</button>
                </div>
                <h1 className="glitch-in mt-6 font-heading text-3xl font-bold tracking-tight" style={{ animationDelay: '0.14s' }}><span className="outline-text">Type fast.</span> Think faster.</h1>
            </div>

            <div className="glitch-in mt-10 flex flex-col gap-3" style={{ animationDelay: '0.28s' }}>
                <Btn primary ref={playRef} onClick={() => { play('toll'); go('play'); }}><span className="inline-flex items-center justify-center gap-3"><PlayIcon />Play</span></Btn>
                {/* The duel: two players, one card, shields on a grid. Points don't matter.
                    Open from the first visit, like Play; the rest appear once you have played. */}
                <Btn onClick={() => { play('toll'); go('duel'); }}>
                    <span className="inline-flex items-center justify-center gap-3"><GridIcon />Duel</span>
                </Btn>
                {played && (
                    <Btn onClick={() => { play('woosh'); go('collection'); }} className={newArcana().length ? 'arcana-new-btn' : ''} aria-label={newArcana().length ? `Your arcana, ${have} of ${ARCANA.length}, new cards` : undefined}>
                        <span className="inline-flex items-center justify-center gap-3">
                            <CardIcon />
                            Your arcana
                            <span className="text-textSecondary">{have}/{ARCANA.length}</span>
                        </span>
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
                <button type="button" onClick={() => go('about')} className="font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">About the game</button>
                <button type="button" onClick={() => { const on = !sound; setSound(on); setSoundOn(on); if (on) playFor(screen); else { stopMusic(); stopScore(); } }} aria-pressed={sound} className="font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary hover:text-accent">
                    Sound {sound ? 'on' : 'off'}
                </button>
                {isSageAdmin(user) && (
                    <button type="button" onClick={() => go('sage')} className="font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">S.A.G.E.</button>
                )}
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
 * The gate. The room speaks before it lets you in; the answer, Enter (the
 * button or the key), is the gesture browsers need before any sound, so the
 * music begins with it and the title reveals after.
 */
const GATE_LINES = ['The eye is open,', 'the hour is late.', 'Speak the word', 'and pass the gate.'];
function Gate({ onEnter }) {
    const full = GATE_LINES.join('\n');
    const [n, setN] = useState(0); // letters typed so far
    useEffect(() => {
        if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setN(full.length); return undefined; }
        let id = 0;
        const start = setTimeout(() => {
            id = setInterval(() => setN((k) => { if (k + 1 >= full.length) clearInterval(id); return Math.min(full.length, k + 1); }), 46);
        }, 700);
        return () => { clearTimeout(start); clearInterval(id); };
    }, [full]);
    useEffect(() => {
        const onKey = (e) => { if (e.key === 'Enter') onEnter(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onEnter]);
    const done = n >= full.length;
    return (
        <div className="we-gate" role="dialog" aria-labelledby="gate-q">
            <div className="w-full max-w-[520px] px-5 text-center">
                <div className="glitch-in flex justify-center"><GateEye /></div>
                {/* the lines are typed; the finished text sits invisible underneath so nothing moves as they come */}
                <h1 id="gate-q" aria-label={full} className="relative mt-8 whitespace-pre-line font-data text-[19px] leading-relaxed tracking-[0.02em] text-textPrimary sm:text-[23px]">
                    <span aria-hidden="true" className="invisible block">{full}</span>
                    <span aria-hidden="true" className="absolute inset-0 block">{full.slice(0, n)}{!done && <span className="duel-caret text-accent">▮</span>}</span>
                </h1>
                <div className={`mt-10 flex justify-center transition-opacity duration-700 ${done ? 'opacity-100' : 'pointer-events-none opacity-0'}`}>
                    <button type="button" onClick={onEnter} className="monolithic-btn is-primary px-12 py-4 font-data text-[14px] uppercase tracking-[0.12em]">Enter</button>
                </div>
            </div>
        </div>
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
    // the cards new since the last look shine for this visit, then count as seen
    const [fresh] = useState(newArcana);
    useEffect(() => () => seenArcana(), []);
    const have = Object.keys(owned).length;
    const [stage, setStage] = useState(() => Math.max(0, ARCANA.findIndex((c) => owned[c.id])));
    // with the tower on, a card you hold is also a look for your builder
    const [tower] = useState(towerOn);
    const [worn, setWorn] = useState(builderLook);
    const wear = (id) => { setBuilderLook(id); setWorn(id || 'mason'); };
    return (
        <div className="pt-1">
            <ScreenHead
                onBack={onBack}
                title="Your arcana"
                hintLabel="Your arcana"
                hint={have ? `Cards for how a run went. Rare ones need a particular kind of run.${tower ? ' A card you hold can be worn: it dresses the builder on your tower.' : ''}` : 'Nothing earned yet. Page through to see what is out there, and what it takes.'}
            />
            <ArcanaStage owned={owned} stage={stage} setStage={setStage} worn={worn} onWear={tower ? wear : null} className="mt-6" />
            <ArcanaCollection
                owned={owned}
                current={ARCANA[stage]}
                onSelect={(c) => setStage(Math.max(0, ARCANA.findIndex((a) => a.id === c.id)))}
                browseLocked
                fresh={fresh}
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
