import React, { useCallback, useEffect, useRef, useState } from 'react';
import { drawCard, checkWord, hintFor, makeRng, WARMUP_CARDS, EARLY_CARDS, tickMsFor, drainFor, knownAnswers } from '../game/engine';
import { loadRhymes, rhymesReady, drawRhymeCard, checkRhyme, rhymeAnswers } from '../game/rhyme';
import { Rules } from './Rules';
import WordsEdgeLogo from './WordsEdgeLogo';
import { ARCANA, byId, dealArcana, history, recordRun, awardCard, collection, newArcana } from '../game/arcana';
import { ArcanaStage, ArcanaCollection, ShareArcana } from './ArcanaCard';
import { Back } from './Nav';
import { TopBand } from './Frame';
import Underline from './Underline';
import SubmitArrow from './SubmitArrow';
import { stand, STANDS_PER_RUN } from '../game/sage';
import { setIntensity, dipScore, holdScore } from '../lib/score';
import { play } from '../lib/sfx';
import { towerOn, builderLook, setBuilderLook, autoEnterOn } from '../lib/flags';
import TowerStage from '../tower/TowerStage';
import { useCountUp, Tally, calm } from '../tower/countUp';
import { seedFor, startDaily, finishDaily, TRAIL_CLEARED, TRAIL_SKIPPED } from '../game/daily';

// Words Edge — single player. The multiplayer duel and the Gemini adjudicator
// from the standalone build are both dropped: the site is a static SPA, so the
// dictionary is the only authority and the override button covers its gaps.
//
// `compact` trims the chrome for the idle modal. Same game either way.

const START_SCORE = 100;
const SKIP_PENALTY = 20;
const DEAF_MS = 700; // after a word that entered itself: how long the line ignores letters still arriving (no one reads a new card that fast)
// WARMUP_CARDS and tickMsFor come from the engine, so the ramp has one source
// of truth: the speed record ignores the warm-up, and the drain tightens with
// every card cleared.

// `notice` is the line explaining why the game turned up uninvited. It belongs
// to the intro screen only: once you press Start, why you got here is moot.
// `mode`: 'type' is the game - you type the word. 'fools' is Fool's mode,
// unlocked by The Fool's Cap: "Rhymes with". The card shows a word and you
// type one that rhymes with it (game/rhyme.js); extra rules arrive at the
// game's own thresholds. The hint spells part of a well-known rhyme for half
// the value. Fool's runs keep no score (no best, nothing to the board) and
// their only card reward is The Fool's Cap itself, earned again.
// `daily`: the day number of the Daily (game/daily.js) - the typing game, seeded
// from the day and dealt by deal rather than by cards cleared, so everyone gets
// the same cards in the same order whatever they skip. One attempt: the day is
// spent when the run ends, by zero, by Quit, by the way home or by closing the
// page. `onDaily(result)` hears what it came to.
const OPENERS_KEY = 'we:openers';
const OPENERS_KEPT = 60; // the early cards of the last five runs
function readOpeners() {
    try {
        const v = JSON.parse(localStorage.getItem(OPENERS_KEY) || '[]');
        return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
    } catch { return []; }
}

export default function WordsEdge({ onExit = null, autoFocus = true, seed = null, onRun = null, mode = 'type', daily = null, onDaily = null }) {
    const compact = false; const notice = null;
    const fools = mode === 'fools';
    const isDaily = daily != null;
    const runSeed = isDaily ? seedFor(daily) : seed; // a seeded run: the Daily's, or one asked for
    // The tower (lib/flags.js): the Tower of Babel behind the run (src/tower). With it on, a run opens on a
    // countdown, plays in its own layout (the tower branch of the render) and ends on the scene, not on a cut.
    // With it off, nothing below changes: every call into `T` is a call on a ref that is never set.
    const [tower] = useState(towerOn);
    const [look, setLook] = useState(builderLook);  // what the builder wears: a card's look, or the plain mason
    const wear = (id) => { setBuilderLook(id); setLook(id || 'mason'); };
    const T = useRef(null);                       // the stage (TowerStage)
    const [count, setCount] = useState(0);        // the countdown before the first card: 3, 2, 1
    const [ending, setEnding] = useState(null);   // how the over screen arrives: 'falling', then 'score', then 'full'
    const [walked, setWalked] = useState(false);  // the run was walked away from, not lost
    const [stageTop, setStageTop] = useState(0);  // where the card ends, px from the top of the screen
    const [tight, setTight] = useState(false);    // a short screen (a phone with its keyboard up): the card closes up
    const blockRef = useRef(null), scoreEl = useRef(null);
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
    const [bookLost, setBookLost] = useState(false); // Fool's mode: the rhyme book could not be fetched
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

    const rng = useRef(makeRng(runSeed ?? undefined));
    const inputRef = useRef(null);
    const scoreRef = useRef(score);
    scoreRef.current = score;

    const recent = useRef([]);
    // the early prompt + letter pairs ("val|L") of the last few runs, so each run opens differently
    // (a seeded run is the same for everyone, so it neither reads nor writes them)
    const openers = useRef(runSeed == null ? readOpeners() : []);
    const used = useRef(new Set()); // every category dealt this run, so none repeats while fresh ones remain
    const deal = useCallback((clearedCount) => {
        // The Daily deals by deal, not by cards cleared, and takes nothing from the
        // score: the ninth card is everyone's ninth card, skips or no skips.
        const stage = isDaily ? run.current?.dealt ?? 0 : clearedCount;
        // Fool's mode deals rhymes (the book is in hand by now: start waits for it)
        const next = fools
            ? drawRhymeCard(rng.current, clearedCount, used.current)
            : drawCard(rng.current, stage, recent.current, { score: isDaily ? Infinity : scoreRef.current, used: used.current, openers: openers.current });
        if (!next) return;
        if (run.current) run.current.dealt = (run.current.dealt ?? 0) + 1;
        if (!fools && runSeed == null && clearedCount < EARLY_CARDS) {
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
            T.current?.deal(next.multiplier, true);
        } else T.current?.deal(next.multiplier);
        if (run.current) run.current.maxMultiplier = Math.max(run.current.maxMultiplier ?? 1, next.multiplier);
        recent.current = [...recent.current.slice(-5), next];
        setCard(next);
        play('deal');
        setValue(START_SCORE * next.multiplier);
        setEntry('');
        setMessage('');
        setSuggestion(null);
        setOverridable(false);
        setHint(null);
        setHintUsed(false);
        dealtAt.current = performance.now();
    }, [fools, runSeed, isDaily]);

    const start = useCallback(() => {
        // Fool's mode needs its rhyme book before the first card; it is fetched once and kept
        if (fools && !rhymesReady()) {
            setBookLost(false);
            loadRhymes().then((ok) => { if (ok) startRef.current?.(); else setBookLost(true); });
            return;
        }
        rng.current = makeRng(runSeed ?? undefined); recent.current = []; used.current = new Set();
        setScore(START_SCORE);
        setStands(0);
        setCleared(0);
        setArcana(null);
        setStage(0);
        run.current = {
            peak: START_SCORE, cleared: 0, hints: 0, skips: 0, overrides: 0, maxMultiplier: 1,
            fastestClear: null, solvedAtFloor: false, threeRuleClears: 0, outOnMultiplier: 0,
            dealt: 0, trail: '', // cards dealt, and the run as a line of glyphs (the Daily's share)
            before: history(),
        };
        if (isDaily) startDaily(daily); // the day is spent from here
        setPaused(false); holdScore(false);
        setPhase('playing');
        setEnding(null); setWalked(false);
        if (tower && T.current) { // the tower: the footing first, on a count of three, and then the first card
            setCard(null); setCount(3);
            T.current.begin({ fool: fools, onCount: setCount, onGo: () => { setCount(0); play('toll'); deal(0); } });
        } else deal(0);
    }, [deal, tower, fools, runSeed, isDaily, daily]);

    const startRef = useRef(null);
    startRef.current = start;

    // The Daily's result, as the run stands: what is kept when the day ends.
    const dailyNow = useCallback((walked) => ({ peak: run.current?.peak ?? scoreRef.current, cleared: run.current?.cleared ?? 0, trail: run.current?.trail ?? '', walked }), []);
    const finish = useCallback((walkedAway) => {
        const quitting = walkedAway === true;
        setPhase('over');
        setPaused(false); holdScore(false);
        if (isDaily) onDaily?.(finishDaily(daily, dailyNow(quitting)));
        if (tower && T.current) {
            // The tower: the over screen waits for the scene. A lost run ends on the tower - the omen and the
            // bolt, or the Fool's slip - then the score in the middle of the screen, then the cards. A run
            // walked away from has no ending to watch: straight to the score, the tower as it stands.
            setWalked(quitting);
            if (quitting) { T.current.rest(); setEnding('score'); if (fools) { dipScore(1.4); play('laugh'); } }
            else {
                setEnding('falling');
                dipScore(fools ? 1.4 : 3, fools ? 0.25 : 0.04); // for the bolt, the score all but stops
                T.current.lose({ fool: fools, onLanded: () => setEnding((e) => (e === 'falling' ? 'score' : e)) });
            }
        } else if (fools) { dipScore(1.4); play('laugh'); } // the fool has the last laugh
        // The board hears the run and says where the player now stands. The top of it, among others, is One
        // Above All: dealt late, once the answer is back, and only the first time.
        Promise.resolve(onRun?.({ peak: run.current?.peak ?? scoreRef.current, cleared: run.current?.cleared ?? 0 })).then((board) => {
            if (fools || !board || board.rank !== 1 || board.of < 2 || collection()['one-above-all']) return;
            const card = byId('one-above-all');
            setOwned(awardCard(card)); setFresh(newArcana());
            setArcana((a) => (a ? [...a, card] : [card]));
        }).catch(() => { /* the board is out of reach: no card from it this time */ });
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
    }, [fools, tower, isDaily, daily, onDaily, dailyNow]);

    // Leaving the page mid-Daily (closing it, a reload) ends the day with the peak so far: one attempt is one attempt.
    useEffect(() => {
        if (!isDaily || phase !== 'playing') return undefined;
        const onHide = () => { finishDaily(daily, dailyNow(true)); };
        window.addEventListener('pagehide', onHide);
        return () => window.removeEventListener('pagehide', onHide);
    }, [isDaily, daily, phase, dailyNow]);

    // Value drain. Restarts whenever the card changes; floors at one base tick's
    // worth so a card is never literally worthless. Once it is on the floor
    // the drain moves to the score itself: sit on a card and what you have
    // banked starts to go, until you answer, skip, or reach zero. The ticks
    // come faster the longer the card has been up (drainFor), so neither the
    // card nor a big bank buys a long think - and the number counts down
    // rather than jumping, since the hurry is in the ticks, not the step.
    const [bleeding, setBleeding] = useState(false);
    useEffect(() => { setBleeding(false); }, [card]);
    useEffect(() => {
        if (phase !== 'playing' || !card || paused) return undefined;
        const base = card.multiplier;
        const next = () => drainFor(base, cleared, (performance.now() - dealtAt.current) / 1000);
        let id;
        const tick = () => {
            const { ms, step } = next();
            setValue((v) => {
                if (v - step > base) return v - step;
                if (v > base) return base; // down to the floor; the bank starts going next tick
                setBleeding(true);
                setScore((s) => Math.max(0, s - step));
                return base;
            });
            id = setTimeout(tick, ms);
        };
        id = setTimeout(tick, next().ms);
        return () => clearTimeout(id);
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

    // The tower follows the run: what is left of the card, each brick the score loses, what is being typed, a pause.
    useEffect(() => { if (tower && card && phase === 'playing') T.current?.value(value / (START_SCORE * card.multiplier)); }, [tower, value, card, phase]);
    // (a brick for every base step the bank loses, however small the ticks that take it)
    const scoreWas = useRef(score), owed = useRef(0);
    useEffect(() => { owed.current = 0; }, [card]);
    useEffect(() => {
        if (tower && phase === 'playing' && bleeding && score < scoreWas.current) {
            owed.current += scoreWas.current - score;
            const per = card?.multiplier ?? 1;
            while (owed.current >= per) { owed.current -= per; T.current?.bleed(); }
        }
        scoreWas.current = score;
    }, [tower, score, bleeding, phase, card]);
    useEffect(() => { if (tower) T.current?.typing(phase === 'playing' && !paused ? entry : ''); }, [tower, entry, phase, paused]);
    useEffect(() => { if (tower) T.current?.pause(paused); }, [tower, paused]);
    // a short screen closes the card up, so the tower keeps a strip above the keyboard
    useEffect(() => {
        if (!tower) return undefined;
        const mq = window.matchMedia('(max-height: 560px)');
        const on = () => setTight(mq.matches);
        on(); mq.addEventListener('change', on);
        return () => mq.removeEventListener('change', on);
    }, [tower]);
    // where the card ends: the tower's works are kept below it. It may grow in a run (a hint), never jump back.
    useEffect(() => {
        const el = blockRef.current;
        if (!tower || phase !== 'playing' || !el) return undefined;
        const bottom = () => Math.round(el.getBoundingClientRect().bottom + window.scrollY);
        setStageTop(bottom());
        const ro = new ResizeObserver(() => setStageTop((was) => Math.max(was, bottom())));
        ro.observe(el);
        const onResize = () => setStageTop(bottom());
        window.addEventListener('resize', onResize);
        return () => { ro.disconnect(); window.removeEventListener('resize', onResize); };
    }, [tower, phase, tight]);
    // the ending can be cut short: a tap, Enter, Space or Escape (not straight away: a hand still typing must not skip it)
    useEffect(() => {
        if (ending !== 'falling') return undefined;
        const armed = performance.now() + 700;
        const cut = (e) => { if (performance.now() < armed || (e.type === 'keydown' && !['Enter', ' ', 'Escape'].includes(e.key))) return; T.current?.skipEnding(); };
        window.addEventListener('keydown', cut); window.addEventListener('pointerdown', cut);
        return () => { window.removeEventListener('keydown', cut); window.removeEventListener('pointerdown', cut); };
    }, [ending]);
    // the score in the tower's band: counted up, and it takes the hit when a word lands
    const shownScore = useCountUp(score);
    useEffect(() => {
        if (tower && cleared && !calm()) scoreEl.current?.animate([{ transform: 'scale(1.35)', color: '#D43C1D' }, { transform: 'scale(1)' }], { duration: 380, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' });
    }, [tower, cleared]);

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

    const advance = (gained, solved = false, word = entry) => {
        if (solved) play('right');
        // (the tower: the block comes down with the word cut into it; a word only stood by lands grey and crooked)
        T.current?.land({ word: String(word || '').trim(), fraction: gained / (START_SCORE * card.multiplier), tier: card.multiplier, crooked: !solved, gain: fools ? 0 : gained });
        const next = score + gained;
        setScore(next);
        const count = cleared + 1;
        setCleared(count);
        const r = run.current;
        if (r) {
            r.cleared = count;
            r.peak = Math.max(r.peak, next);
            r.trail += TRAIL_CLEARED;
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
        const verdict = fools ? checkRhyme(card, entry) : checkWord(card, entry);
        if (!verdict) return;
        if (verdict.ok) {
            setSuggestion(null);
            advance(value, true);
        } else {
            // a real word the book lacks may be stood by, a few times a run; a typo may not
            reject(verdict.message, verdict.overridable && stands < STANDS_PER_RUN, verdict.suggestion);
        }
    };

    // A right word enters itself: nothing to press. A setting, off unless the player turned it on (lib/flags).
    // Only a word that is right as it stands (exact): a near miss still has to be sent, by Return or the arrow.
    // A word can be right before the player has finished it (pea, on the way to peach; carrot, on the
    // way to carrots). It is taken where it stands, and for a beat after that the line is deaf: the rest
    // of the word is still coming off the player's fingers, and it is not the start of the next answer.
    const [autoEnter] = useState(autoEnterOn);
    const deafUntil = useRef(0);
    useEffect(() => {
        if (!autoEnter || phase !== 'playing' || paused || !card || !entry.trim()) return;
        const verdict = fools ? checkRhyme(card, entry) : checkWord(card, entry, { exact: true });
        if (verdict?.ok) { deafUntil.current = performance.now() + DEAF_MS; submit(); }
    }, [entry]); // eslint-disable-line react-hooks/exhaustive-deps
    const type = (text) => {
        if (text.length > entry.length && performance.now() < deafUntil.current) return;
        setEntry(text);
        if (text.length > entry.length) play('key');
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
        if (verdict?.ok) { setEntry(suggestion); advance(value, true, suggestion); }
    };

    // Skipping scales with the multiplier, so it bites in proportion to what a
    // card is worth at this point in the run: -20 at 1x, -100 at 5x, -500 at
    // 25x. A flat 20 was free money once the stakes went up.
    const skipCost = () => SKIP_PENALTY * (card?.multiplier ?? 1);
    const skip = () => {
        const penalty = skipCost();
        T.current?.skip();
        const next = score - penalty;
        if (run.current) { run.current.skips += 1; run.current.trail += TRAIL_SKIPPED; }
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
        finish(true);
    };
    // The way home in a Daily run is a way out of it: the run ends first, and the day is spent.
    const leave = isDaily && phase === 'playing' ? quit : onExit;

    const takeHint = () => {
        if (hintUsed || !card) return;
        setHintUsed(true);
        if (run.current) run.current.hints += 1;
        if (fools) {
            // part of a well-known rhyme, its first letter given if the card asks for one
            const first = card.constraints.find((c) => c.type === 'pos_start');
            setHint(hintFor(rhymeAnswers(card)[0] || card.target, first ? { letter: first.val, rule: { id: 'start' } } : null));
        } else {
            // the hint points at the most familiar answer the card allows, not the one it was built on
            setHint(hintFor(knownAnswers(card)[0] || card.target, card));
        }
        T.current?.hint(Math.max(1, Math.floor(value / 2)) / (START_SCORE * card.multiplier));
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

    if (phase === 'ready' && fools) {
        screen = (
            <div className="text-center" role="status">
                <p className="font-data text-[12px] uppercase tracking-[0.18em] text-textSecondary">{bookLost ? 'The rhyme book would not open' : 'Opening the rhyme book'}</p>
                {bookLost && (
                    <div className="mt-6 flex flex-wrap justify-center gap-3">
                        <button type="button" onClick={start} className="pixel-btn is-primary px-8 py-4 font-data text-[14px] uppercase tracking-[0.1em]">Try again</button>
                        {onExit && <button type="button" onClick={onExit} className="pixel-btn px-8 py-4 font-data text-[14px] uppercase tracking-[0.1em] text-textSecondary hover:text-textPrimary">Home</button>}
                    </div>
                )}
            </div>
        );
    } else if (phase === 'ready') {
        screen = (
            <div className="text-center">
                {notice && (
                    <p className="mx-auto mb-5 max-w-md font-heading text-base leading-snug text-textSecondary">
                        {notice}
                    </p>
                )}
                {/* Only in the modal. /play already carries the wordmark as its
                    page title, and twice on one screen reads as a mistake. */}
                {compact && <WordsEdgeLogo className="mx-auto block" width={200} />}
                <h2 className={`font-heading font-bold tracking-tight ${compact ? 'mt-6 text-3xl' : 'text-5xl'}`}>
                    <span className="outline-text">Type fast.</span> Think faster.
                </h2>
                <button onClick={start} className="pixel-btn is-primary mt-8 px-10 py-4 font-data text-[14px] uppercase tracking-[0.1em]">
                    Start
                </button>
            </div>
        );
    } else if (phase === 'over' && tower && ending === 'falling') {
        // The tower is having its ending and nothing is drawn over it. (A tap, Enter, Space or Escape cuts it short.)
        screen = <p className="sr-only" role="status">The run is over.</p>;
    } else if (phase === 'over' && tower && ending === 'score') {
        // The builder is down: the score, in the middle of the screen, over the scene. No box - a soft dark pool
        // behind the words, so the tower and the stars still show round it. One line and the number; the cards
        // are a step further on. (In Fool's mode the number is the storeys: the score isn't kept.)
        const peak = run.current?.peak ?? score;
        const says = (isDaily ? `Daily #${daily} · ` : '') + (fools ? (walked ? 'The folly stands at' : 'The folly stood at') : walked ? 'The tower stands at' : 'The tower stood at');
        screen = (
            <div className="pointer-events-none fixed inset-0 z-[4] flex items-center justify-center">
                <div className="glitch-in pointer-events-auto w-full max-w-[520px] px-8 py-16 text-center" style={{ background: 'radial-gradient(closest-side, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.86) 50%, rgba(0,0,0,0) 100%)' }}>
                    <p className="font-data text-[12px] uppercase tracking-[0.18em] text-textSecondary">{says}</p>
                    <div className="mt-3 font-heading text-7xl font-bold leading-none tracking-tight tabular-nums text-accent"><Tally to={fools ? cleared : peak} /></div>
                    <div className="mt-8 flex flex-wrap justify-center gap-3">
                        <button onClick={() => setEnding('full')} className="pixel-btn is-primary px-8 py-4 font-data text-[14px] uppercase tracking-[0.1em]">Your card</button>
                        {/* the Daily is one attempt: no Again */}
                        {!isDaily && <button onClick={start} className="pixel-btn px-8 py-4 font-data text-[14px] uppercase tracking-[0.1em] text-textSecondary hover:text-textPrimary">Again</button>}
                    </div>
                </div>
            </div>
        );
    } else if (phase === 'over') {
        const peak = run.current?.peak ?? score;
        // One line over the number: how many cards the run cleared (and which Daily it was). Nothing under it.
        const cards = cleared ? `${cleared} ${cleared === 1 ? 'card' : 'cards'}` : '';
        const over = isDaily ? `Daily #${daily}${cards && ` · ${cards}`}` : cards || 'Game over';
        // The row under the card: Again (a Daily is one attempt, so not there), Share for the card on the
        // stage when there is one to share, Home. Each takes a third of the row at most.
        const fit = 'min-w-0 max-w-[9rem] flex-1 px-2 py-4';
        const act = `pixel-btn ${fit} font-data text-[14px] uppercase tracking-[0.1em]`;
        const quiet = 'text-textSecondary hover:text-textPrimary';
        const actions = (shared) => (
            <div className="mx-auto mt-8 flex max-w-[380px] justify-center gap-3">
                {!isDaily && <button onClick={start} className={`${act} is-primary`}>Again</button>}
                {shared && <ShareArcana card={shared} primary={isDaily} className={fit} />}
                {onExit && <button onClick={onExit} className={`${act} ${quiet}`}>Home</button>}
            </div>
        );
        screen = (
            <div className="text-center">
                <p className="font-data text-[12px] uppercase tracking-[0.15em] text-textSecondary">{over}</p>
                <div className={`mt-4 font-heading font-bold text-accent ${compact ? 'text-5xl' : 'text-7xl'}`}>{peak.toLocaleString('en-GB')}</div>

                {/* The stage: the whole arcana, paged with the triangles, opening on the
                    first card this run unlocked, face down. Shared with Your Arcana (ArcanaStage). */}
                {arcana
                    ? <ArcanaStage owned={owned} stage={stage} setStage={setStage} unlocked={arcana} actions={actions} worn={look} onWear={tower ? wear : null} className="mt-8" />
                    : actions(null)}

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
    } else if (tower) {
        // ── The run, with the tower behind it. Its own layout, kept apart from the one below so that the game
        // with the flag off is untouched. What differs: the band is pause, score, value and no words; the card
        // starts under the band at a fixed minimum height, so the stage below it holds still; the line under
        // the word is plain (the hoisted block is the clock); and a run opens on the countdown.
        const btn = `flex-1 whitespace-nowrap pixel-btn px-1 font-data text-[11px] uppercase tracking-[0.06em] sm:text-[12px] sm:tracking-[0.15em] ${tight ? 'py-2' : 'py-3'}`;
        const line = <div aria-hidden="true" className={`h-[2px] w-full transition-colors duration-300 ${message && !overridable ? 'bg-accent/40' : 'bg-surfaceLight'}`} />;
        screen = (
        <div ref={blockRef} className={tight ? 'min-h-[13.5rem] pt-1' : 'min-h-[22rem] pt-6'}>
            <TopBand>
                <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center">
                    <div className="flex items-center">
                        {leave && <Back onClick={leave} className="-ml-[21px]" />}
                        <button
                            type="button"
                            onClick={paused ? resume : pause}
                            aria-label={paused ? 'Resume the run' : 'Pause the run'}
                            aria-pressed={paused}
                            title={paused ? 'Resume (Esc)' : 'Pause (Esc)'}
                            className="flex h-11 w-11 items-center justify-center text-textSecondary transition-colors hover:text-textPrimary"
                        >
                            {paused ? (
                                <svg viewBox="0 0 12 12" className="h-3.5 w-3.5" aria-hidden="true" shapeRendering="crispEdges"><path d="M3 1h2v1h2v2h2v4H7v2H5v1H3z" fill="currentColor" /></svg>
                            ) : (
                                <svg viewBox="0 0 12 12" className="h-3.5 w-3.5" aria-hidden="true" shapeRendering="crispEdges"><path d="M2 1h3v10H2zM7 1h3v10H7z" fill="currentColor" /></svg>
                            )}
                        </button>
                    </div>
                    <div ref={scoreEl} aria-label={fools ? "Score. Fool's mode: it isn't kept" : 'Score'} className={`font-heading text-2xl font-bold leading-none tabular-nums transition-colors duration-200 ${bleeding ? 'animate-pulse text-accent' : ''}`}>{shownScore.toLocaleString('en-GB')}</div>
                    <div className="flex items-baseline justify-end gap-2">
                        {card && card.multiplier > 1 && <span key={card.multiplier} className="glitch-in self-center bg-accent px-1.5 py-0.5 font-data text-[11px] font-bold text-white">{card.multiplier}×</span>}
                        <span aria-label="Value of this card" className="font-heading text-xl font-medium leading-none tabular-nums text-accent">{card ? value.toLocaleString('en-GB') : '–'}</span>
                    </div>
                </div>
            </TopBand>

            {paused ? (
                <div className={`flex flex-col items-center justify-center text-center ${tight ? 'min-h-[13rem]' : 'min-h-[20rem]'}`} role="dialog" aria-labelledby="paused-title">
                    <h2 id="paused-title" className="font-heading text-4xl font-bold tracking-tight">Paused</h2>
                    <button type="button" onClick={resume} autoFocus className={`pixel-btn is-primary w-full max-w-[18rem] px-6 font-data text-[14px] uppercase tracking-[0.12em] ${tight ? 'mt-4 py-3' : 'mt-8 py-5'}`}>Resume</button>
                    <button type="button" onClick={quit} className={`mt-3 w-full max-w-[18rem] pixel-btn px-6 font-data text-[12px] uppercase tracking-[0.15em] text-textSecondary hover:text-textPrimary ${tight ? 'py-2.5' : 'py-4'}`}>Quit</button>
                </div>
            ) : !card ? (
                /* the countdown: three stones of footing, in step with the scene. Just the number */
                <div className={`flex flex-col items-center justify-center text-center ${tight ? 'min-h-[12rem]' : 'min-h-[18rem]'}`} role="status" aria-live="polite">
                    <div key={count} className={`glitch-in font-heading font-bold leading-none tracking-tight ${tight ? 'text-7xl' : 'text-8xl'}`}>{count || ''}</div>
                    {isDaily && <p className="mt-5 font-data text-[11px] uppercase tracking-[0.18em] text-textSecondary">Daily #{daily}</p>}
                </div>
            ) : (<>
            <div className="text-center">
                {fools ? (
                    /* Fool's mode: the word to rhyme is the card */
                    <>
                    <div className="font-data text-[11px] uppercase tracking-[0.18em] text-textSecondary">Rhymes with</div>
                    <div key={card.word} className={`glitch-in font-heading font-bold capitalize tracking-tight ${tight ? 'text-3xl' : 'mt-1 text-5xl sm:text-6xl'}`}>{card.word}</div>
                    </>
                ) : (
                    <div className={`font-heading font-bold tracking-tight ${tight ? 'text-2xl' : 'text-3xl sm:text-4xl'}`}>{card.prompt.label}</div>
                )}
            </div>
            <div className={tight ? 'mt-1' : fools ? 'mt-3' : 'mt-5'}>
                <Rules card={card} tight={tight} extraOnly={fools} />
            </div>

                <div className={`${tight ? 'mt-1' : fools && !card.constraints.length ? 'mt-3' : 'mt-6'} ${shake ? 'animate-[shake_0.4s_ease]' : ''}`}>
                    <div className="relative">
                        <input
                            ref={inputRef}
                            value={entry}
                            onChange={(e) => type(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && submit()}
                            placeholder={fools ? 'Type a rhyme' : 'Type a word'}
                            autoComplete="off"
                            autoCorrect="off"
                            spellCheck="false"
                            enterKeyHint="go"
                            aria-label="Your answer"
                            className={`w-full bg-transparent px-11 text-center font-heading text-2xl outline-none placeholder:text-textSecondary/40 ${tight ? 'py-1.5' : 'py-3'}`}
                        />
                        <SubmitArrow show={!!entry.trim()} onSubmit={submit} />
                    </div>
                    {line}
                </div>

            {hint && (
                <div className={`glitch-in flex flex-col items-center gap-2 ${tight ? 'mt-2' : 'mt-4'}`} aria-label={`Hint: ${hint.map((part) => part.map((t) => (t.shown ? t.ch : 'blank')).join(' ')).join(', ')}`}>
                    <div className="flex flex-wrap justify-center gap-x-4 gap-y-2">
                        {hint.map((part, n) => (
                            <div key={n} className="flex gap-1">
                                {part.map((t, i) => (
                                    <span key={i} className={`flex h-9 w-7 items-center justify-center border font-data text-[15px] ${t.shown ? 'border-accent/60 text-accent' : 'border-surfaceLight text-transparent'}`}>{t.shown ? t.ch : '·'}</span>
                                ))}
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <div className={`flex gap-2 ${tight ? 'mt-2' : 'mt-4'}`}>
                <button onClick={skip} className={`${btn} text-textSecondary hover:text-textPrimary`}>Skip −{skipCost()}</button>
                <button onClick={takeHint} disabled={hintUsed} className={`${btn} text-accent disabled:cursor-not-allowed disabled:opacity-40`}>{hintUsed ? 'Revealed' : 'Hint −50%'}</button>
                <button onClick={quit} className={`${btn} text-textSecondary hover:text-textPrimary`}>Quit</button>
            </div>

            <div className={`text-center ${tight ? 'mt-1.5 min-h-[1.5rem]' : 'mt-4 min-h-[3.5rem]'}`}>
                {unlock && (
                    <p key={unlock.mult} className="glitch-in font-data text-[13px] uppercase tracking-[0.18em] text-accent">
                        Rule {unlock.rules} · {unlock.mult}× value
                    </p>
                )}
                {message && <p className="font-data text-[13px] uppercase tracking-[0.12em] text-accent">{message}</p>}
                <div className="mt-2 flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
                    {suggestion && (
                        <button type="button" onClick={takeSuggestion} className="border-b border-accent/60 font-data text-[12px] uppercase tracking-[0.15em] text-textPrimary transition-colors hover:border-accent hover:text-accent">
                            Did you mean {suggestion}?
                        </button>
                    )}
                    {overridable && (
                        <button type="button" onClick={override} className="border-b border-textSecondary/40 font-data text-[12px] uppercase tracking-[0.15em] text-textSecondary transition-colors hover:border-accent hover:text-textPrimary" title={`Half the value. ${STANDS_PER_RUN - stands} left this run.`}>
                            I don't care, I'm right <span className="text-textSecondary/50">· ½</span>
                        </button>
                    )}
                </div>
            </div>
            </>)}
        </div>
        );
    } else {
        screen = (
        <div>
            {/* The top band: the way home and the points, in the same spot every run */}
            <TopBand>
                {leave && <Back onClick={leave} className="-ml-[21px]" />}
                <div className="text-left">
                    <div className={`font-data text-[11px] uppercase tracking-[0.1em] ${bleeding ? 'text-accent' : 'text-textSecondary'}`}>
                        {bleeding ? 'Bleeding' : 'Points'}{fools && <span className="text-textSecondary/60"> · Fool's mode</span>}{isDaily && <span className="text-textSecondary/60"> · Daily #{daily}</span>}
                    </div>
                    <div className={`font-heading text-2xl font-bold leading-tight ${bleeding ? 'text-accent' : ''}`}>{score}</div>
                </div>
                <button
                    type="button"
                    onClick={paused ? resume : pause}
                    aria-label={paused ? 'Resume the run' : 'Pause the run'}
                    aria-pressed={paused}
                    title={paused ? 'Resume (Esc)' : 'Pause (Esc)'}
                    className="mx-auto flex h-11 w-11 items-center justify-center pixel-btn text-textSecondary hover:text-textPrimary"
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
                    <button type="button" onClick={resume} autoFocus className="pixel-btn is-primary mt-8 w-full max-w-[18rem] px-6 py-5 font-data text-[14px] uppercase tracking-[0.12em]">Resume</button>
                    <button type="button" onClick={quit} className="mt-3 w-full max-w-[18rem] pixel-btn px-6 py-4 font-data text-[12px] uppercase tracking-[0.15em] text-textSecondary hover:text-textPrimary">Quit</button>
                </div>
            ) : (<>
            {/* The card */}
            <div className="text-center">
                {fools ? (
                    /* Fool's mode: the word to rhyme is the card */
                    <>
                    <div className="font-data text-[11px] uppercase tracking-[0.18em] text-textSecondary">Rhymes with</div>
                    <div key={card.word} className="glitch-in mt-1 font-heading text-5xl font-bold capitalize tracking-tight sm:text-6xl">{card.word}</div>
                    </>
                ) : (
                    <div className="font-heading font-bold tracking-tight text-3xl sm:text-4xl">
                        {card.prompt.label}
                    </div>
                )}
            </div>

            <div className={fools ? 'mt-3' : 'mt-5'}>
                <Rules card={card} extraOnly={fools} />
            </div>

            {/* Entry: the line you write on is the clock - the card's value, red, draining to grey */}
            <div className={`mt-6 ${shake ? 'animate-[shake_0.4s_ease]' : ''}`}>
                <div className="relative">
                    <input
                        ref={inputRef}
                        value={entry}
                        onChange={(e) => type(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && submit()}
                        placeholder={fools ? 'Type a rhyme' : 'Type a word'}
                        autoComplete="off"
                        autoCorrect="off"
                        spellCheck="false"
                        enterKeyHint="go"
                        aria-label="Your answer"
                        className="w-full bg-transparent px-11 py-3 text-center font-heading text-2xl outline-none placeholder:text-textSecondary/40"
                    />
                    <SubmitArrow show={!!entry.trim()} onSubmit={submit} />
                </div>
                <Underline fraction={value / (START_SCORE * card.multiplier)} ms={tickMsFor(card.multiplier, cleared)} alarm={!!message && !overridable} />
            </div>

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
                </div>
            )}

            <div className="mt-4 flex gap-2">
                <button
                    onClick={skip}
                    className="flex-1 whitespace-nowrap pixel-btn px-1 py-3 font-data text-[11px] uppercase tracking-[0.06em] sm:text-[12px] sm:tracking-[0.15em] text-textSecondary hover:text-textPrimary"
                >
                    Skip −{skipCost()}
                </button>
                <button
                    onClick={takeHint}
                    disabled={hintUsed}
                    className="flex-1 whitespace-nowrap pixel-btn px-1 py-3 font-data text-[11px] uppercase tracking-[0.06em] sm:text-[12px] sm:tracking-[0.15em] text-accent disabled:cursor-not-allowed disabled:opacity-40"
                >
                    {hintUsed ? 'Revealed' : 'Hint −50%'}
                </button>
                <button
                    onClick={quit}
                    className="flex-1 whitespace-nowrap pixel-btn px-1 py-3 font-data text-[11px] uppercase tracking-[0.06em] sm:text-[12px] sm:tracking-[0.15em] text-textSecondary hover:text-textPrimary"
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
                        Rule {unlock.rules} · {unlock.mult}× value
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
        <div className={tower && phase === 'playing' ? 'we-tower-run' : 'flex flex-col justify-center'}>
            {tower && <TowerStage ref={T} look={look} stageTop={stageTop} lifted={phase !== 'playing'} dim={phase === 'over' && ending !== 'falling' && ending !== 'score'} />}
            {screen}
        </div>
    );
}
