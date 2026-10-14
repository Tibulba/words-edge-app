import React, { useEffect, useState } from 'react';
import WordsEdge from './components/WordsEdge';
import WordsEdgeLogo from './components/WordsEdgeLogo';
import { ArcanaCard, ArcanaCollection } from './components/ArcanaCard';
import { ARCANA, collection, history } from './game/arcana';
import { todaysDaily, streak } from './daily';
import Account, { useUser } from './screens/Account';
import Leaderboard from './screens/Leaderboard';
import { hasCloud, submitBest, nameOf, topScores } from './lib/supabase';

/*
 * Words Edge, the app. One column, phone first. Four places: home, a run
 * (free play or the daily), the collection, and about. No router: the
 * screen is state, and the browser's back button steps home.
 */
const Btn = ({ children, primary = false, ...p }) => (
    <button type="button" {...p} className={`monolithic-btn w-full px-6 py-5 font-data text-[14px] uppercase tracking-[0.12em] ${primary ? '!border-accent' : 'text-textPrimary'} ${p.className || ''}`}>{children}</button>
);
const Back = ({ onClick }) => (
    <button type="button" onClick={onClick} className="we-back font-data text-[12px] uppercase tracking-[0.15em] text-textSecondary hover:text-accent">← Home</button>
);

export default function App() {
    const [screen, setScreen] = useState('home'); // home | play | daily | collection | board | account | about
    const user = useUser();
    const [how, setHow] = useState(false); // the how-to-play, on the home screen
    // a finished run goes to the board when someone is signed in
    const onRun = (r) => { if (user) submitBest(user, r.peak, r.cleared); };
    const [daily, setDaily] = useState(() => todaysDaily());
    const go = (s) => { setScreen(s); if (s !== 'home') window.history.pushState({ s }, ''); };
    useEffect(() => {
        const onPop = () => setScreen('home');
        window.addEventListener('popstate', onPop); return () => window.removeEventListener('popstate', onPop);
    }, []);
    const home = () => { setDaily(todaysDaily()); setScreen('home'); };

    if (screen === 'play') return <div className="we-shell"><Back onClick={home} /><div className="we-body"><WordsEdge onExit={home} onRun={onRun} /></div></div>;
    if (screen === 'daily') {
        const d = daily;
        return <div className="we-shell"><Back onClick={home} /><div className="we-body"><WordsEdge seed={d.seed} daily={{ ...d, record: (r) => { d.record(r); } }} onExit={home} onRun={onRun} /></div></div>;
    }
    if (screen === 'collection') return <div className="we-shell"><Back onClick={home} /><div className="we-body"><Collection /></div></div>;
    if (screen === 'about') return <div className="we-shell"><Back onClick={home} /><div className="we-body"><About /></div></div>;
    if (screen === 'board') return <div className="we-shell"><Back onClick={home} /><div className="we-body"><Leaderboard user={user} onSignIn={() => go('account')} /></div></div>;
    if (screen === 'account') return <div className="we-shell"><Back onClick={home} /><div className="we-body"><Account user={user} /></div></div>;

    const h = history(); const have = Object.keys(collection()).length; const run = streak();
    const played = h.runs > 0; // the first run unlocks the rest of the home screen
    return (
        <div className="we-shell">
            <div className="we-body">
            <div className="text-center">
                {/* the mark, centred on its own; the ? hangs off its right edge without moving it */}
                <div className="relative mx-auto w-[320px] max-w-full">
                    <WordsEdgeLogo className="h-auto w-full text-accent" />
                    <button type="button" onClick={() => setHow((v) => !v)} aria-expanded={how} aria-label="How to play" className="absolute -right-9 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-full border border-surfaceLight font-data text-[12px] text-textSecondary hover:border-accent hover:text-accent">?</button>
                </div>
                <h1 className="mt-6 font-heading text-3xl font-bold tracking-tight"><span className="outline-text">Type fast.</span> Think faster.</h1>
                {how && (
                    <p className="mt-4 font-heading text-base leading-relaxed text-textSecondary">
                        You get a category and a letter. Type a word that fits both. The faster you answer, the more points you keep. Skip if you are stuck; it costs a little. When your points run out, the game ends and you draw a card.
                    </p>
                )}
            </div>

            <div className="mt-10 flex flex-col gap-3">
                <Btn primary onClick={() => go('play')}>Play</Btn>
                {played && (daily.played ? (
                    <div className="border border-surfaceLight px-5 py-4 text-left">
                        <div className="font-data text-[11px] uppercase tracking-[0.12em] text-textSecondary">Daily #{daily.number} · played</div>
                        <div className="mt-1 font-heading text-lg">{daily.played.peak.toLocaleString('en-GB')} peak · {daily.played.cleared} cards. Back tomorrow.</div>
                    </div>
                ) : (
                    <Btn onClick={() => go('daily')}>Daily #{daily.number}</Btn>
                ))}
                {played && <Btn onClick={() => go('collection')}>Your arcana</Btn>}
            </div>

            {/* earned by playing: the numbers, and the board */}
            {played && (
                <div className="mt-8 grid grid-cols-3 gap-2 text-center font-data text-[11px] uppercase tracking-[0.12em] text-textSecondary">
                    <div className="border border-surfaceLight py-3"><div className="font-heading text-xl font-bold text-textPrimary">{h.best.toLocaleString('en-GB')}</div>Best</div>
                    <div className="border border-surfaceLight py-3"><div className="font-heading text-xl font-bold text-textPrimary">{run}</div>Day streak</div>
                    <div className="border border-surfaceLight py-3"><div className="font-heading text-xl font-bold text-textPrimary">{have}<span className="text-textSecondary">/{ARCANA.length}</span></div>Arcana</div>
                </div>
            )}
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
        </div>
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

function Collection() {
    const owned = collection();
    const first = ARCANA.find((c) => owned[c.id]) || null;
    const [current, setCurrent] = useState(first);
    return (
        <div className="pt-10">
            <h2 className="font-heading text-2xl font-bold tracking-tight">Your arcana</h2>
            <p className="mt-1 font-heading text-base text-textSecondary">One card per run, by how it went. Rare ones need a particular kind of run.</p>
            {current ? (
                <div className="mt-6">
                    <div key={current.id} className="glitch-in mx-auto w-[min(300px,80vw)]"><ArcanaCard card={current} /></div>
                    <p className="mt-4 text-center font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">{current.earn}{owned[current.id] > 1 ? ` · drawn ${owned[current.id]} times` : ''}</p>
                </div>
            ) : (
                <p className="mt-10 text-center font-heading text-lg text-textSecondary">Nothing yet. Finish a run and draw your first card.</p>
            )}
            <ArcanaCollection owned={owned} current={current} onSelect={setCurrent} className="mt-8" />
        </div>
    );
}

function About() {
    return (
        <div className="pt-6 font-heading text-base leading-relaxed text-textPrimary">
            <h2 className="text-2xl font-bold tracking-tight">About</h2>
            <p className="mt-4">Words Edge is a word game. Each card gives you a category and a letter rule, and the card's value bleeds away while you think. Type a word that fits, bank the value, move on. Skip and it costs you. Run out and the run ends, and you draw one card of the arcana for how it went.</p>
            <p className="mt-4">It is free, with no ads and no account. Your collection lives on this device.</p>
            <p className="mt-4">The dictionary is thin in places. When you know a word fits and the game disagrees, say so: <em>I don't care, I'm right</em> is a real button.</p>
            <p className="mt-4 text-textSecondary">Made by Slayer.studio.</p>
        </div>
    );
}
