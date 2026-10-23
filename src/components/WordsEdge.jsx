import React, { useCallback, useEffect, useRef, useState } from 'react';
import { drawCard, checkWord, hintFor, makeRng, WARMUP_CARDS, EARLY_CARDS, tickMsFor, optionsFor, knownAnswers } from '../game/engine';
import WordsEdgeLogo from './WordsEdgeLogo';
import { ARCANA, dealArcana, history, recordRun, collection, newArcana } from '../game/arcana';
import { ArcanaStage, ArcanaCollection } from './ArcanaCard';
import { Back } from './Nav';
import { TopBand } from './Frame';
import Underline from './Underline';
import { stand, STANDS_PER_RUN } from '../game/sage';
import { setIntensity, dipScore, holdScore } from '../lib/score';
import { play } from '../lib/sfx';

// Words Edge — single player. The multiplayer duel and the Gemini adjudicator
// from the standalone build are both dropped: the site is a static SPA, so the
// dictionary is the only authority and the override button covers its gaps.
//
// `compact` trims the chrome for the idle modal. Same game either way.

const START_SCORE = 100;
const SKIP_PENALTY = 20;
// WARMUP_CARDS and tickMsFor come from the engine, so the ramp has one source
// of truth: the speed record ignores the warm-up, and the drain tightens with
// every card cleared.

function Rule({ label, value, accent = false }) {
    return (
        <div className="flex-1 px-3 py-3 text-center">
            <div className="font-data text-[11px] uppercase tracking-[0.18em] text-textSecondary">{label}</div>
            <div className={`mt-1 font-heading text-xl font-bold ${accent ? 'text-accent' : 'text-textPrimary'}`}>
                {value}
            </div>
        </div>
    );
}

// `notice` is the line explaining why the game turned up uninvited. It belongs
// to the intro screen only: once you press Start, why you got here is moot.
// `mode`: 'type' is the game - you type the word. 'fools' is Fool's mode,
// unlocked by The Fool's Cap: the answer is among four options and you pick
// it. A wrong pick costs what a skip costs and strikes that option; the card
// stays, still bleeding. Hint strikes two wrong options for half the value.
// Fool's runs keep no score (no best, nothing to the board) and their only card
// reward is The Fool's Cap itself, earned again.
const OPENERS_KEY = 'we:openers';
const OPENERS_KEPT = 60; // the early cards of the last five runs
function readOpeners() {
    try {
        const v = JSON.parse(localStorage.getItem(OPENERS_KEY) || '[]');
        return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
    } catch { return []; }
}

export default function WordsEdge({ onExit = null, autoFocus = true, seed = null, onRun = null, mode = 'type' }) {
    const compact = false; const notice = null;
    const fools = mode === 'fools';
    const [phase, setPhase] = useState('ready'); // ready | playing | over
    // A paused run: the clock stops and the card is covered, so a pause is a
    // break, not free thinking time. Switching away (another tab, a locked
    // phone) pauses it too.
    const [paused, setPaused] = useState(false);
    const pausedAt = useRef(0);
    const [score, setScore] = useState(START_SCORE);
    const [cleared, setCleared] = useState(0);
    const [card, setCard] = useState(null);
    const [value, setValue] = useState(START_SCORE);
    // Set by deal() when a card crosses a rule threshold; shown for a beat.
    const [unlock, setUnlock] = useState(null);
    useEffect(() => {
        if (!unlock) return undefined;
        const id = setTimeout(() => setUnlock(null), 1400);
        return () => clearTimeout(id);
    }, [unlock]);
    const [entry, setEntry] = useState('');
    const [message, setMessage] = useState('');
    const [overridable, setOverridable] = useState(false);
    const [suggestion, setSuggestion] = useState(null); // "did you mean ...?"
    const [stands, setStands] = useState(0);            // times this run has stood by a word
    const [hint, setHint] = useState(null);
    const [hintUsed, setHintUsed] = useState(false);
    const [shake, setShake] = useState(false);
    const [options, setOptions] = useState([]); // Fool's mode: the four words on offer
    const [struck, setStruck] = useState([]);   // ... and the ones already shown wrong
    // The card the run earned (see game/arcana) and what this browser holds.
    const [arcana, setArcana] = useState(null); // the cards this run earned, in order
    const [stage, setStage] = useState(0);      // which card of the whole deck is on the stage
    const [owned, setOwned] = useState({});
    const [fresh, setFresh] = useState([]); // cards new to the collection, shining in the row
    // A card picked from the collection to look at in the dealt card's place
    // (null: the dealt card).
    // Everything the arcana triggers read, gathered as the run goes.
    const run = useRef(null);
    const dealtAt = useRef(0);

    const rng = useRef(makeRng(seed ?? undefined));
    const inputRef = useRef(null);
    const scoreRef = useRef(score);
    scoreRef.current = score;

    const recent = useRef([]);
    // the early prompt + letter pairs ("val|L") of the last few runs, so each run opens differently
    // (a seeded run is the same for everyone, so it neither reads nor writes them)
    const openers = useRef(seed == null ? readOpeners() : []);
    const used = useRef(new Set()); // every category dealt this run, so none repeats while fresh ones remain
    const deal = useCallback((clearedCount) => {
        const next = drawCard(rng.current, clearedCount, recent.current, { score: scoreRef.current, used: used.current, openers: openers.current });
        if (seed == null && clearedCount < EARLY_CARDS) {
            openers.current = [...openers.current, `${next.prompt.val}|${next.letter}`].slice(-OPENERS_KEPT);
            try { localStorage.setItem(OPENERS_KEY, JSON.stringify(openers.current)); } catch { /* private mode: this run only */ }
        }
        used.current.add(next.prompt.val + (next.hard ? ':hard' : ''));
        // Crossing a rule threshold is the moment the run pays out: mark it so
        // the screen can make a beat of it, and record the high-water multiplier
        // for the arcana.
        const last = recent.current[recent.current.length - 1];
        // (against the run's best so far: a gentle knowledge card in between must not replay the beat)
        if (last && next.multiplier > (run.current?.maxMultiplier ?? 1)) {
            setUnlock({ rules: next.constraints.length + 1, mult: next.multiplier });
        }
        if (run.current) run.current.maxMultiplier = Math.max(run.current.maxMultiplier ?? 1, next.multiplier);
        recent.current = [...recent.current.slice(-5), next];
        setCard(next);
        play('deal');
        if (fools) { setOptions(optionsFor(next, rng.current)); setStruck([]); }
        setValue(START_SCORE * next.multiplier);
        setEntry('');
        setMessage('');
        setSuggestion(null);
        setOverridable(false);
        setHint(null);
        setHintUsed(false);
        dealtAt.current = performance.now();
    }, [fools, seed]);

    const start = useCallback(() => {
        rng.current = makeRng(seed ?? undefined); recent.current = []; used.current = new Set();
        setScore(START_SCORE);
        setStands(0);
        setCleared(0);
        setArcana(null);
        setStage(0);
        run.current = {
            peak: START_SCORE, cleared: 0, hints: 0, skips: 0, overrides: 0, maxMultiplier: 1,
            fastestClear: null, solvedAtFloor: false, threeRuleClears: 0, outOnMultiplier: 0,
            before: history(),
        };
        setPaused(false); holdScore(false);
        setPhase('playing');
        deal(0);
    }, [deal]);

    const finish = useCallback(() => {
        setPhase('over');
        setPaused(false); holdScore(false);
        if (fools) { dipScore(2.4); play('laugh'); } // the fool has the last laugh
        onRun?.({ peak: run.current?.peak ?? scoreRef.current, cleared: run.current?.cleared ?? 0 });
        setCard(null);
        const stats = run.current;
        if (stats) {
            // Bled out on a card rather than skipped off one: same thing to
            // the triggers.
            if (!stats.outOnMultiplier && cardRef.current) stats.outOnMultiplier = cardRef.current.multiplier;
            // Fool's mode has one reward only: the cap that opened it, earned again.
            const dealt = fools ? [ARCANA.find((c) => c.id === 'fools-cap')] : dealArcana(stats, stats.before);
            setOwned(recordRun(stats, dealt, { keepScore: !fools }));
            setFresh(newArcana());
            setArcana(dealt);
            // open the stage on the first card this run unlocked
            setStage(Math.max(0, ARCANA.findIndex((c) => c.id === dealt[0].id)));
        }
    }, [fools]);

    // Value drain. Restarts whenever the card changes; floors at one tick's
    // worth so a card is never literally worthless. Once it is on the floor
    // the drain moves to the score itself: sit on a card and what you have
    // banked starts to go, until you answer, skip, or reach zero.
    const [bleeding, setBleeding] = useState(false);
    useEffect(() => { setBleeding(false); }, [card]);
    useEffect(() => {
        if (phase !== 'playing' || !card || paused) return undefined;
        const step = card.multiplier;
        const id = setInterval(() => {
            setValue((v) => {
                if (v > step) return v - step;
                setBleeding(true);
                setScore((s) => Math.max(0, s - step));
                return step;
            });
        }, tickMsFor(card.multiplier, cleared));
        return () => clearInterval(id);
    }, [phase, card, cleared, paused]);

    const pause = useCallback(() => {
        if (phase !== 'playing' || paused) return;
        pausedAt.current = performance.now();
        setPaused(true);
        holdScore(true);
        play('toll');
    }, [phase, paused]);
    const resume = useCallback(() => {
        if (!paused) return;
        // the time away does not count against the card's clear time
        dealtAt.current += performance.now() - pausedAt.current;
        setPaused(false);
        holdScore(false);
    }, [paused]);
    // away from the game (another tab, another app, a locked phone): pause
    useEffect(() => {
        if (phase !== 'playing') return undefined;
        const onVis = () => { if (document.hidden) pause(); };
        document.addEventListener('visibilitychange', onVis);
        return () => document.removeEventListener('visibilitychange', onVis);
    }, [phase, pause]);
    // Escape pauses and resumes
    useEffect(() => {
        if (phase !== 'playing') return undefined;
        const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); if (paused) resume(); else pause(); } };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [phase, paused, pause, resume]);
    // leaving the screen mid-pause must not leave the score held down
    useEffect(() => () => holdScore(false), []);

    // The score grows with the run: cards cleared, the multiplier tier, and a lift while bleeding.
    useEffect(() => {
        if (phase !== 'playing') { setIntensity(phase === 'over' ? 0.12 : 0); return; }
        const m = card?.multiplier ?? 1;
        const floor = m >= 25 ? 0.84 : m >= 5 ? 0.5 : 0;
        setIntensity(Math.max(cleared / 22, floor) + (bleeding ? 0.08 : 0));
    }, [phase, cleared, card, bleeding]);

    // The card on the table when the run ends, for the arcana triggers.
    const cardRef = useRef(null);
    cardRef.current = card;

    useEffect(() => {
        if (phase === 'playing' && !paused && autoFocus) inputRef.current?.focus();
    }, [phase, card, autoFocus, paused]);

    const reject = (text, canOverride, suggest = null) => {
        play('wrong');
        setMessage(text);
        setOverridable(canOverride);
        setSuggestion(suggest);
        setShake(true);
        setTimeout(() => setShake(false), 500);
    };

    const advance = (gained, solved = false) => {
        if (solved) play('right');
        const next = score + gained;
        setScore(next);
        const count = cleared + 1;
        setCleared(count);
        const r = run.current;
        if (r) {
            r.cleared = count;
            r.peak = Math.max(r.peak, next);
            if (solved) {
                if (card.constraints.length >= 2) r.threeRuleClears += 1;
                if (value <= card.multiplier) r.solvedAtFloor = true;
                if (cleared >= WARMUP_CARDS) {
                    const secs = (performance.now() - dealtAt.current) / 1000;
                    r.fastestClear = r.fastestClear == null ? secs : Math.min(r.fastestClear, secs);
                }
            }
        }
        deal(count);
    };

    const submit = () => {
        if (!card || !entry.trim()) return;
        const verdict = checkWord(card, entry);
        if (!verdict) return;
        if (verdict.ok) {
            setSuggestion(null);
            advance(value, true);
        } else {
            // a real word the book lacks may be stood by, a few times a run; a typo may not
            reject(verdict.message, verdict.overridable && stands < STANDS_PER_RUN, verdict.suggestion);
        }
    };

    // "I don't care, I'm right" - the book is thin, not the player wrong. Half
    // the card's value, up to STANDS_PER_RUN times a run, and S.A.G.E. keeps the
    // word: for this device from now on, and as one voice in the cloud.
    const override = () => {
        if (run.current) run.current.overrides += 1;
        stand(card.prompt.val, card.prompt.label, entry);
        setStands((n) => n + 1);
        setSuggestion(null);
        advance(Math.max(card.multiplier, Math.floor(value / 2)));
    };

    // "Did you mean ...?" - one tap takes the near miss as the answer, at full value
    const takeSuggestion = () => {
        if (!suggestion) return;
        const verdict = checkWord(card, suggestion);
        setSuggestion(null);
        if (verdict?.ok) { setEntry(suggestion); advance(value, true); }
    };

    // Skipping scales with the multiplier, so it bites in proportion to what a
    // card is worth at this point in the run: -20 at 1x, -100 at 5x, -500 at
    // 25x. A flat 20 was free money once the stakes went up.
    const skipCost = () => SKIP_PENALTY * (card?.multiplier ?? 1);
    const skip = () => {
        const penalty = skipCost();
        const next = score - penalty;
        if (run.current) run.current.skips += 1;
        if (next <= 0) {
            if (run.current) run.current.outOnMultiplier = card.multiplier;
            setScore(0);
            finish();
            return;
        }
        setScore(next);
        const count = cleared;
        deal(count);
        setMessage(`Skipped (−${penalty})`);
    };

    // Walk away from the run: it ends like any other (the peak stands, a card
    // is dealt), quitting on the card in hand.
    const quit = () => {
        if (run.current && card) run.current.outOnMultiplier = card.multiplier;
        finish();
    };

    const takeHint = () => {
        if (hintUsed || !card) return;
        setHintUsed(true);
        if (run.current) run.current.hints += 1;
        if (fools) {
            // strike two of the wrong ones
            const wrong = options.filter((o) => !o.ok && !struck.includes(o.word)).map((o) => o.word);
            setStruck((s0) => [...s0, ...wrong.slice(0, 2)]);
        } else {
            // the hint points at the most familiar answer the card allows, not the one it was built on
            setHint(hintFor(knownAnswers(card)[0] || card.target, card));
        }
        setValue((v) => Math.max(1, Math.floor(v / 2)));
    };

    // Fool's mode: pick one of the four.
    const pickOption = (opt) => {
        if (!card || phase !== 'playing' || struck.includes(opt.word)) return;
        if (opt.ok) { advance(value, true); return; }
        const penalty = skipCost();
        const next = score - penalty;
        if (run.current) run.current.wrongPicks = (run.current.wrongPicks || 0) + 1;
        if (next <= 0) {
            if (run.current) run.current.outOnMultiplier = card.multiplier;
            setScore(0);
            finish();
            return;
        }
        setScore(next);
        setStruck((s0) => [...s0, opt.word]);
        reject(`Not that one (−${penalty})`, false);
    };
    // 1-4 on the keyboard pick the options
    useEffect(() => {
        if (!fools || phase !== 'playing' || paused) return undefined;
        const onKey = (e) => { const k = Number(e.key); if (k >= 1 && k <= options.length) pickOption(options[k - 1]); };
        window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
    });

    useEffect(() => {
        if (phase === 'playing' && score <= 0) finish();
    }, [score, phase, finish]);

    useEffect(() => { setOwned(collection()); }, []);
    // the app's home screen is the ready screen: a run starts the moment this mounts
    useEffect(() => { start(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

    // ── Screens ─────────────────────────────────────────────────────────────
    //
    // Every phase renders into one shell of a fixed minimum height. The three
    // screens are wildly different lengths (192px, 443px, 483px measured), so
    // without this the panel lurches the moment you press Start, and again the
    // first time a hint appears. Content is centred in the shell, so the short
    // screens sit in the middle of the same box rather than pinning to the top.

    let screen;

    if (phase === 'ready') {
        screen = (
            <div className="text-center">
                {notice && (
                    <p className="mx-auto mb-5 max-w-md font-heading text-base leading-snug text-textSecondary">
                        {notice}
                    </p>
                )}
                {/* Only in the modal. /play already carries the wordmark as its
                    page title, and twice on one screen reads as a mistake. */}
                {compact && <WordsEdgeLogo className="mx-auto h-auto w-[200px] max-w-full text-accent" />}
                <h2 className={`font-heading font-bold tracking-tight ${compact ? 'mt-6 text-3xl' : 'text-5xl'}`}>
                    <span className="outline-text">Type fast.</span> Think faster.
                </h2>
                <button onClick={start} className="monolithic-btn is-primary mt-8 px-10 py-4 font-data text-[14px] uppercase tracking-[0.1em]">
                    Start
                </button>
            </div>
        );
    } else if (phase === 'over') {
        const peak = run.current?.peak ?? score;
        screen = (
            <div className="text-center">
                <p className="font-data text-[12px] uppercase tracking-[0.15em] text-textSecondary">Game over</p>
                <div className={`mt-4 font-heading font-bold text-accent ${compact ? 'text-5xl' : 'text-7xl'}`}>{peak.toLocaleString('en-GB')}</div>
                <p className="mt-2 font-data text-[12px] uppercase tracking-[0.1em] text-textSecondary">
                    Peak · {cleared} {cleared === 1 ? 'card' : 'cards'} cleared{fools ? " · Fool's mode, the score isn't kept" : ''}
                </p>

                {/* The stage: the whole arcana, paged with the triangles, opening on the
                    first card this run unlocked; the run's unlocks are marked, and Share is
                    offered for cards you own. Shared with Your Arcana (ArcanaStage). */}
                {arcana && <ArcanaStage owned={owned} stage={stage} setStage={setStage} unlocked={arcana} share className="mt-8" />}

                <div className="mt-8 flex flex-wrap justify-center gap-3">
                    <button onClick={start} className="monolithic-btn is-primary px-8 py-4 font-data text-[14px] uppercase tracking-[0.1em]">
                        Again
                    </button>
                    {onExit && (
                        <button
                            onClick={onExit}
                            className="border border-surfaceLight px-8 py-4 font-data text-[14px] uppercase tracking-[0.1em] text-textSecondary transition-colors hover:border-accent/50 hover:text-textPrimary"
                        >
                            Home
                        </button>
                    )}
                </div>

                {/* The grid is a jump index into the stage: any slot, earned or not. */}
                <ArcanaCollection
                    owned={owned}
                    current={ARCANA[stage]}
                    onSelect={(c) => setStage(Math.max(0, ARCANA.findIndex((a) => a.id === c.id)))}
                    browseLocked
                    fresh={fresh}
                    className="mt-10 text-left"
                />
            </div>
        );
    } else {
        screen = (
        <div>
            {/* The top band: the way home and the points, in the same spot every run */}
            <TopBand>
                {onExit && <Back onClick={onExit} className="-ml-[21px]" />}
                <div className="text-left">
                    <div className={`font-data text-[11px] uppercase tracking-[0.1em] ${bleeding ? 'text-accent' : 'text-textSecondary'}`}>
                        {bleeding ? 'Bleeding' : 'Points'}{fools && <span className="text-textSecondary/60"> · Fool's mode</span>}
                    </div>
                    <div className={`font-heading text-2xl font-bold leading-tight ${bleeding ? 'text-accent' : ''}`}>{score}</div>
                </div>
                <button
                    type="button"
                    onClick={paused ? resume : pause}
                    aria-label={paused ? 'Resume the run' : 'Pause the run'}
                    aria-pressed={paused}
                    title={paused ? 'Resume (Esc)' : 'Pause (Esc)'}
                    className="mx-auto flex h-11 w-11 items-center justify-center border border-surfaceLight text-textSecondary transition-colors hover:border-accent/50 hover:text-textPrimary"
                >
                    {paused ? (
                        <svg viewBox="0 0 12 12" className="h-3.5 w-3.5" aria-hidden="true" shapeRendering="crispEdges"><path d="M3 1h2v1h2v2h2v4H7v2H5v1H3z" fill="currentColor" /></svg>
                    ) : (
                        <svg viewBox="0 0 12 12" className="h-3.5 w-3.5" aria-hidden="true" shapeRendering="crispEdges"><path d="M2 1h3v10H2zM7 1h3v10H7z" fill="currentColor" /></svg>
                    )}
                </button>
                <div className="text-right">
                    <div className="flex items-center justify-end gap-2">
                        {card.multiplier > 1 && (
                            // keyed on the multiplier so a new tier remounts it and it glitches in
                            <span key={card.multiplier} className="glitch-in bg-accent px-1.5 py-0.5 font-data text-[11px] font-bold text-white">
                                {card.multiplier}×
                            </span>
                        )}
                        <span className="font-data text-[11px] uppercase tracking-[0.1em] text-textSecondary">Value</span>
                    </div>
                    <div className="font-heading text-2xl font-bold leading-tight text-accent">{value}</div>
                </div>
            </TopBand>

            {paused ? (
                <div className="flex min-h-[22rem] flex-col items-center justify-center text-center" role="dialog" aria-labelledby="paused-title">
                    <h2 id="paused-title" className="font-heading text-4xl font-bold tracking-tight">Paused</h2>
                    <p className="mt-3 max-w-[18rem] font-heading text-base text-textSecondary">The clock is stopped. The card stays hidden until you come back.</p>
                    <button type="button" onClick={resume} autoFocus className="monolithic-btn is-primary mt-8 w-full max-w-[18rem] px-6 py-5 font-data text-[14px] uppercase tracking-[0.12em]">Resume</button>
                    <button type="button" onClick={quit} className="mt-3 w-full max-w-[18rem] border border-surfaceLight px-6 py-4 font-data text-[12px] uppercase tracking-[0.15em] text-textSecondary transition-colors hover:border-accent/50 hover:text-textPrimary">Quit the run</button>
                </div>
            ) : (<>
            {/* The card */}
            <div className="text-center">
                <div className="font-heading font-bold tracking-tight text-3xl sm:text-4xl">
                    {card.prompt.label}
                </div>
            </div>

            <div className="mt-5 flex gap-2">
                <Rule label={card.rule.label} value={card.letter} accent />
                {card.constraints.map((c) => (
                    <Rule key={`${c.header}-${c.val}`} label={c.header} value={c.val} />
                ))}
            </div>

            {/* Entry: the four options in Fool's mode, the input otherwise */}
            {fools ? (
                <>
                <Underline className="mt-6" fraction={value / (START_SCORE * card.multiplier)} ms={tickMsFor(card.multiplier, cleared)} alarm={!!message && !overridable} />
                <div className={`mt-3 grid grid-cols-2 gap-2 ${shake ? 'animate-[shake_0.4s_ease]' : ''}`}>
                    {options.map((o) => {
                        const out = struck.includes(o.word);
                        return (
                            <button
                                key={o.word}
                                type="button"
                                onClick={() => pickOption(o)}
                                disabled={out}
                                className={`monolithic-btn px-3 py-4 font-heading text-lg capitalize ${out ? 'line-through opacity-30' : ''}`}
                            >
                                {o.word}
                            </button>
                        );
                    })}
                </div>
                </>
            ) : (
            /* the line you write on is the clock: the card's value, red, draining to grey */
            <div className={`mt-6 ${shake ? 'animate-[shake_0.4s_ease]' : ''}`}>
                <input
                    ref={inputRef}
                    value={entry}
                    onChange={(e) => { setEntry(e.target.value); if (e.target.value.length > entry.length) play('key'); }}
                    onKeyDown={(e) => e.key === 'Enter' && submit()}
                    placeholder="Type a word"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck="false"
                    aria-label="Your answer"
                    className="w-full bg-transparent py-3 text-center font-heading text-2xl outline-none placeholder:text-textSecondary/40"
                />
                <Underline fraction={value / (START_SCORE * card.multiplier)} ms={tickMsFor(card.multiplier, cleared)} alarm={!!message && !overridable} />
            </div>
            )}

            {hint && (
                // the answer as tiles: its length at a glance, a few letters in place
                <div className="glitch-in mt-4 flex flex-col items-center gap-2" aria-label={`Hint: ${hint.map((part) => part.map((t) => (t.shown ? t.ch : 'blank')).join(' ')).join(', ')}`}>
                    <div className="flex flex-wrap justify-center gap-x-4 gap-y-2">
                        {hint.map((part, n) => (
                            <div key={n} className="flex gap-1">
                                {part.map((t, i) => (
                                    <span key={i} className={`flex h-9 w-7 items-center justify-center border font-data text-[15px] ${t.shown ? 'border-accent/60 text-accent' : 'border-surfaceLight text-transparent'}`}>{t.shown ? t.ch : '·'}</span>
                                ))}
                            </div>
                        ))}
                    </div>
                    <span className="font-data text-[10px] uppercase tracking-[0.2em] text-textSecondary">{hint.reduce((n, part) => n + part.length, 0)} letters</span>
                </div>
            )}

            <div className="mt-4 flex gap-2">
                <button
                    onClick={skip}
                    className="flex-1 whitespace-nowrap border border-surfaceLight px-1 py-3 font-data text-[11px] uppercase tracking-[0.06em] sm:text-[12px] sm:tracking-[0.15em] text-textSecondary transition-colors hover:border-accent/50 hover:text-textPrimary"
                >
                    Skip −{skipCost()}
                </button>
                <button
                    onClick={takeHint}
                    disabled={hintUsed}
                    className="flex-1 whitespace-nowrap border border-surfaceLight px-1 py-3 font-data text-[11px] uppercase tracking-[0.06em] sm:text-[12px] sm:tracking-[0.15em] text-accent transition-colors hover:border-accent/50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                    {hintUsed ? (fools ? 'Struck' : 'Revealed') : (fools ? 'Strike 2 −50%' : 'Hint −50%')}
                </button>
                <button
                    onClick={quit}
                    className="flex-1 whitespace-nowrap border border-surfaceLight px-1 py-3 font-data text-[11px] uppercase tracking-[0.06em] sm:text-[12px] sm:tracking-[0.15em] text-textSecondary transition-colors hover:border-accent/50 hover:text-textPrimary"
                >
                    Quit
                </button>
            </div>

            {/* Verdict */}
            <div className="mt-4 min-h-[3.5rem] text-center">
                {/* The payoff beat: a rule threshold was just crossed. Lands in the
                    verdict zone so it can't move the layout, and glitches in. */}
                {unlock && (
                    <p key={unlock.mult} className="glitch-in font-data text-[13px] uppercase tracking-[0.18em] text-accent">
                        Rule {unlock.rules} unlocked · {unlock.mult}× value
                    </p>
                )}
                {message && <p className="font-data text-[13px] uppercase tracking-[0.12em] text-accent">{message}</p>}
                <div className="mt-2 flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
                    {suggestion && (
                        <button
                            type="button"
                            onClick={takeSuggestion}
                            className="border-b border-accent/60 font-data text-[12px] uppercase tracking-[0.15em] text-textPrimary transition-colors hover:border-accent hover:text-accent"
                        >
                            Did you mean {suggestion}?
                        </button>
                    )}
                    {overridable && (
                        <button
                            type="button"
                            onClick={override}
                            className="border-b border-textSecondary/40 font-data text-[12px] uppercase tracking-[0.15em] text-textSecondary transition-colors hover:border-accent hover:text-textPrimary"
                            title={`Half the value. ${STANDS_PER_RUN - stands} left this run.`}
                        >
                            I don't care, I'm right <span className="text-textSecondary/50">· ½</span>
                        </button>
                    )}
                </div>
            </div>
            </>)}
        </div>
        );
    }

    return (
        <div className="flex flex-col justify-center">
            {screen}
        </div>
    );
}
