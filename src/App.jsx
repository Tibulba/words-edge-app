import React, { useEffect, useState } from 'react';
import WordsEdge from './components/WordsEdge';
import WordsEdgeLogo from './components/WordsEdgeLogo';
import { ArcanaStage, ArcanaCollection } from './components/ArcanaCard';
import { ARCANA, collection, history, lastUnlocked } from './game/arcana';
import CrystalBall from './components/CrystalBall';
import Account, { useUser } from './screens/Account';
import Leaderboard from './screens/Leaderboard';
import { hasCloud, submitBest, nameOf, topScores } from './lib/supabase';

/*
 * Words Edge, the app. One column, phone first. Four places: home, a run
 * the collection, the board, and about. No router: the
 * screen is state, and the browser's back button steps home.
 */
const Btn = ({ children, primary = false, ...p }) => (
    <button type="button" {...p} className={`monolithic-btn w-full px-6 py-5 font-data text-[14px] uppercase tracking-[0.12em] ${primary ? 'is-primary' : ''} ${p.className || ''}`}>{children}</button>
);
/* The way home: a chevron in pixels, muted, in a 44px target. It used to be the
   words "← Home", which sat on the same line as each screen's title and fought it. */
const Back = ({ onClick }) => {
    const rows = ['....#', '...#.', '..#..', '.#...', '..#..', '...#.', '....#'];
    const cells = [];
    rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') cells.push([x, y]); }));
    return (
        <button type="button" onClick={onClick} aria-label="Home" className="we-back flex h-11 w-11 items-center justify-center text-textSecondary/70 transition-colors hover:text-accent">
            <svg aria-hidden="true" viewBox="0 0 5 7" width="10" height="14" shapeRendering="crispEdges">
                {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="currentColor" />)}
            </svg>
        </button>
    );
};

export default function App() {
    const [screen, setScreen] = useState('home'); // home | play | collection | board | account | about
    const user = useUser();
    const [how, setHow] = useState(false); // the how-to-play, on the home screen
    // a finished run goes to the board when someone is signed in
    const onRun = (r) => { if (user) submitBest(user, r.peak, r.cleared); };
    const go = (s) => { setScreen(s); if (s !== 'home') window.history.pushState({ s }, ''); };
    useEffect(() => {
        const onPop = () => setScreen('home');
        const onKey = (e) => { if (e.key === 'Escape') setHow(false); };
        window.addEventListener('popstate', onPop); window.addEventListener('keydown', onKey);
        return () => { window.removeEventListener('popstate', onPop); window.removeEventListener('keydown', onKey); };
    }, []);
    const home = () => setScreen('home');

    if (screen === 'play') return <div className="we-shell"><Back onClick={home} /><div className="we-body"><WordsEdge onExit={home} onRun={onRun} /></div></div>;
    if (screen === 'collection') return <div className="we-shell"><Back onClick={home} /><div className="we-body"><Collection /></div></div>;
    if (screen === 'about') return <div className="we-shell"><Back onClick={home} /><div className="we-body"><About /></div></div>;
    if (screen === 'board') return <div className="we-shell"><Back onClick={home} /><div className="we-body"><Leaderboard user={user} onSignIn={() => go('account')} /></div></div>;
    if (screen === 'account') return <div className="we-shell"><Back onClick={home} /><div className="we-body"><Account user={user} /></div></div>;

    const h = history(); const have = Object.keys(collection()).length;
    const played = h.runs > 0; // the first run unlocks the rest of the home screen
    return (
        <div className="we-shell">
            <div className="we-body">
            <div className="text-center">
                {/* the crystal ball: your last card through the glass, or potential */}
                {/* the base dissolves toward its bottom; the wordmark is pulled up into
                    that fade so the type rises out of it rather than sitting on a shelf */}
                <CrystalBall card={lastUnlocked()} className="-mb-6" />
                {/* the mark, centred on its own; the ? hangs off its right edge without moving it */}
                <div className="relative mx-auto w-[360px] max-w-full">
                    <WordsEdgeLogo className="wordmark-shadow h-auto w-full text-accent" />
                    <button type="button" onClick={() => setHow((v) => !v)} aria-expanded={how} aria-label="How to play" className="absolute -right-8 -top-1 inline-flex h-7 w-7 items-center justify-center rounded-full border border-surfaceLight font-data text-[12px] text-textSecondary hover:border-accent hover:text-accent">?</button>
                </div>
                <h1 className="mt-6 font-heading text-3xl font-bold tracking-tight"><span className="outline-text">Type fast.</span> Think faster.</h1>
            </div>

            <div className="mt-10 flex flex-col gap-3">
                <Btn primary onClick={() => go('play')}><span className="inline-flex items-center justify-center gap-3"><PlayIcon />Play</span></Btn>
                {played && (
                    <Btn onClick={() => go('collection')}>
                        <span className="inline-flex items-center justify-center gap-3">
                            <CardIcon />
                            Your arcana
                            <span className="text-textSecondary">{have}/{ARCANA.length}</span>
                        </span>
                    </Btn>
                )}
            </div>

            {/* earned by playing: the best, and the board */}
            {played && <p className="mt-6 text-center font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">Best {h.best.toLocaleString('en-GB')}</p>}
            {played && hasCloud && <HomeBoard user={user} onMore={() => go('board')} onSignIn={() => go('account')} />}

            <div className="mt-8 flex flex-col items-center gap-3">
                {played && hasCloud && (
                    <button type="button" onClick={() => go('account')} className="font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">
                        {user ? `Signed in as ${nameOf(user)}` : 'Sign in for the board'}
                    </button>
                )}
                <button type="button" onClick={() => go('about')} className="font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">Free. No ads. About the game</button>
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
function Collection() {
    const owned = collection();
    const have = Object.keys(owned).length;
    const [stage, setStage] = useState(() => Math.max(0, ARCANA.findIndex((c) => owned[c.id])));
    return (
        <div className="pt-10">
            <h2 className="font-heading text-2xl font-bold tracking-tight">Your arcana</h2>
            <p className="mt-1 font-heading text-base text-textSecondary">
                {have ? 'Cards for how a run went. Rare ones need a particular kind of run.' : 'Nothing earned yet. Page through to see what is out there, and what it takes.'}
            </p>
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

function About() {
    return (
        <div className="pt-6 font-heading text-base leading-relaxed text-textPrimary">
            <h2 className="text-2xl font-bold tracking-tight">About</h2>
            <p className="mt-4">Words Edge is a word game. Each card gives you a category and a letter rule, and the card's value bleeds away while you think. Type a word that fits, bank the value, move on. Skip and it costs you. Run out and the run ends, and you unlock cards of the arcana for how it went.</p>
            <p className="mt-4">It is free, with no ads and no account. Your collection lives on this device.</p>
            <p className="mt-4">The dictionary is thin in places. When you know a word fits and the game disagrees, say so: <em>I don't care, I'm right</em> is a real button.</p>
            <p className="mt-4 text-textSecondary">Made by Slayer.studio.</p>
        </div>
    );
}
