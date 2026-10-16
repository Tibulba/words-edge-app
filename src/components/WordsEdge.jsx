import React, { useCallback, useEffect, useRef, useState } from 'react';
import { drawCard, checkWord, hintFor, makeRng, WARMUP_CARDS, tickMsFor } from '../game/engine';
import WordsEdgeLogo from './WordsEdgeLogo';
import { dealArcana, history, recordRun, collection } from '../game/arcana';
import { ArcanaCard, ShareArcana, ArcanaCollection } from './ArcanaCard';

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
export default function WordsEdge({ onExit = null, autoFocus = true, seed = null, onRun = null }) {
    const compact = false; const notice = null;
    const [phase, setPhase] = useState('ready'); // ready | playing | over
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
    const [hint, setHint] = useState('');
    const [hintUsed, setHintUsed] = useState(false);
    const [shake, setShake] = useState(false);
    // The card the run earned (see game/arcana) and what this browser holds.
    const [arcana, setArcana] = useState(null); // the cards this run earned, in order
    const [arcIdx, setArcIdx] = useState(0);    // which of them is showing
    const [owned, setOwned] = useState({});
    // A card picked from the collection to look at in the dealt card's place
    // (null: the dealt card).
    const [browsing, setBrowsing] = useState(null);
    // Everything the arcana triggers read, gathered as the run goes.
    const run = useRef(null);
    const dealtAt = useRef(0);

    const rng = useRef(makeRng(seed ?? undefined));
    const inputRef = useRef(null);
    const scoreRef = useRef(score);
    scoreRef.current = score;

    const recent = useRef([]);
    const deal = useCallback((clearedCount) => {
        const next = drawCard(rng.current, clearedCount, recent.current);
        // Crossing a rule threshold is the moment the run pays out: mark it so
        // the screen can make a beat of it, and record the high-water multiplier
        // for the arcana.
        const last = recent.current[recent.current.length - 1];
        if (last && next.constraints.length > last.constraints.length) {
            setUnlock({ rules: next.constraints.length + 1, mult: next.multiplier });
        }
        if (run.current) run.current.maxMultiplier = Math.max(run.current.maxMultiplier ?? 1, next.multiplier);
        recent.current = [...recent.current.slice(-5), next];
        setCard(next);
        setValue(START_SCORE * next.multiplier);
        setEntry('');
        setMessage('');
        setOverridable(false);
        setHint('');
        setHintUsed(false);
        dealtAt.current = performance.now();
    }, []);

    const start = useCallback(() => {
        rng.current = makeRng(seed ?? undefined); recent.current = [];
        setScore(START_SCORE);
        setCleared(0);
        setArcana(null);
        setArcIdx(0);
        setBrowsing(null);
        run.current = {
            peak: START_SCORE, cleared: 0, hints: 0, skips: 0, overrides: 0, maxMultiplier: 1,
            fastestClear: null, solvedAtFloor: false, threeRuleClears: 0, outOnMultiplier: 0,
            before: history(),
        };
        setPhase('playing');
        deal(0);
    }, [deal]);

    const finish = useCallback(() => {
        setPhase('over');
        onRun?.({ peak: run.current?.peak ?? scoreRef.current, cleared: run.current?.cleared ?? 0 });
        setCard(null);
        const stats = run.current;
        if (stats) {
            // Bled out on a card rather than skipped off one: same thing to
            // the triggers.
            if (!stats.outOnMultiplier && cardRef.current) stats.outOnMultiplier = cardRef.current.multiplier;
            const dealt = dealArcana(stats, stats.before);
            setOwned(recordRun(stats, dealt));
            setArcana(dealt);
            setArcIdx(0);
        }
    }, []);

    // Value drain. Restarts whenever the card changes; floors at one tick's
    // worth so a card is never literally worthless. Once it is on the floor
    // the drain moves to the score itself: sit on a card and what you have
    // banked starts to go, until you answer, skip, or reach zero.
    const [bleeding, setBleeding] = useState(false);
    useEffect(() => {
        if (phase !== 'playing' || !card) return undefined;
        const step = card.multiplier;
        setBleeding(false);
        const id = setInterval(() => {
            setValue((v) => {
                if (v > step) return v - step;
                setBleeding(true);
                setScore((s) => Math.max(0, s - step));
                return step;
            });
        }, tickMsFor(card.multiplier, cleared));
        return () => clearInterval(id);
    }, [phase, card, cleared]);

    // The card on the table when the run ends, for the arcana triggers.
    const cardRef = useRef(null);
    cardRef.current = card;

    useEffect(() => {
        if (phase === 'playing' && autoFocus) inputRef.current?.focus();
    }, [phase, card, autoFocus]);

    const reject = (text, canOverride) => {
        setMessage(text);
        setOverridable(canOverride);
        setShake(true);
        setTimeout(() => setShake(false), 500);
    };

    const advance = (gained, solved = false) => {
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
            advance(value, true);
        } else {
            reject(verdict.message, verdict.overridable);
        }
    };

    // "I'm right" — the dictionary is thin, not the player wrong. Worth a
    // token 10 points so it's never the profitable move.
    const override = () => {
        if (run.current) run.current.overrides += 1;
        advance(10 * card.multiplier);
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
        setHint(hintFor(card.target));
        setValue((v) => Math.max(1, Math.floor(v / 2)));
    };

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
                {compact && <WordsEdgeLogo className="mx-auto h-auto w-[300px] max-w-full text-accent" />}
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
                    Peak · {cleared} {cleared === 1 ? 'card' : 'cards'} cleared
                </p>

                {/* The run's cards: every trigger the run hit draws one (game/arcana),
                    paged with the arrows. A card picked from the collection below
                    takes the stage instead. */}
                {arcana && (() => {
                    const shown = browsing || arcana[arcIdx];
                    const many = arcana.length > 1;
                    const step = (d) => { setBrowsing(null); setArcIdx((i) => (i + d + arcana.length) % arcana.length); };
                    return (
                        <div className="mt-8">
                            <p className="font-data text-[12px] uppercase tracking-[0.15em] text-textSecondary">
                                {browsing ? 'From your arcana' : many ? `You drew ${arcana.length} cards` : 'You drew'}
                            </p>
                            <div className="mx-auto mt-4 flex w-[min(360px,92vw)] items-center justify-center gap-3">
                                {many && (
                                    <button type="button" onClick={() => step(-1)} aria-label="Previous card"
                                        className="shrink-0 font-heading text-2xl text-textSecondary hover:text-accent">←</button>
                                )}
                                <div key={shown.id} className="glitch-in w-[min(300px,80vw)]">
                                    <ArcanaCard card={shown} />
                                </div>
                                {many && (
                                    <button type="button" onClick={() => step(1)} aria-label="Next card"
                                        className="shrink-0 font-heading text-2xl text-textSecondary hover:text-accent">→</button>
                                )}
                            </div>
                            {many && !browsing && (
                                <p className="mt-3 font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">
                                    {arcIdx + 1} / {arcana.length}
                                </p>
                            )}
                            {(browsing || many) && (
                                <p className="mt-3 font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">
                                    {shown.earn}{owned[shown.id] > 1 ? ` · drawn ${owned[shown.id]} times` : ''}
                                </p>
                            )}
                        </div>
                    );
                })()}

                <div className="mt-8 flex flex-wrap justify-center gap-3">
                    {arcana && <ShareArcana card={browsing || arcana[arcIdx]} />}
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

                <ArcanaCollection
                    owned={owned}
                    current={browsing || (arcana && arcana[arcIdx])}
                    onSelect={(c) => {
                        // one of this run's cards: page to it; anything else: browse it
                        const i = arcana ? arcana.findIndex((a) => a.id === c.id) : -1;
                        if (i >= 0) { setArcIdx(i); setBrowsing(null); } else setBrowsing(c);
                    }}
                    className="mt-10 text-left"
                />
            </div>
        );
    } else {
        screen = (
        <div>
            {/* Score / value */}
            <div className="flex items-end justify-between border-b border-surfaceLight pb-3">
                <div className="text-left">
                    <div className={`font-data text-[11px] uppercase tracking-[0.1em] ${bleeding ? 'text-accent' : 'text-textSecondary'}`}>
                        {bleeding ? 'Bleeding' : 'Points'}
                    </div>
                    <div className={`font-heading text-2xl font-bold ${bleeding ? 'text-accent' : ''}`}>{score}</div>
                </div>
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
                    <div className="font-heading text-2xl font-bold text-accent">{value}</div>
                </div>
            </div>

            {/* The card */}
            <div className="mt-6 text-center">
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

            {/* Entry */}
            <input
                ref={inputRef}
                value={entry}
                onChange={(e) => setEntry(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && submit()}
                placeholder="Type a word"
                autoComplete="off"
                autoCorrect="off"
                spellCheck="false"
                aria-label="Your answer"
                className={`mt-6 w-full border-b-2 bg-transparent py-3 text-center font-heading text-2xl outline-none transition-colors placeholder:text-textSecondary/40 ${
                    message && !overridable ? 'border-accent' : 'border-surfaceLight focus:border-accent/60'
                } ${shake ? 'animate-[shake_0.4s_ease]' : ''}`}
            />

            {hint && (
                <div className="mt-3 text-center font-data text-lg tracking-[0.18em] text-accent">{hint}</div>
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
                    {hintUsed ? 'Revealed' : 'Hint −50%'}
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
                {overridable && (
                    <button
                        onClick={override}
                        className="mt-2 border-b border-textSecondary/40 font-data text-[12px] uppercase tracking-[0.15em] text-textSecondary transition-colors hover:border-accent hover:text-textPrimary"
                    >
                        I don't care, I'm right
                    </button>
                )}
            </div>
        </div>
        );
    }

    return (
        <div className="flex flex-col justify-center">
            {screen}
        </div>
    );
}
