import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createTowerScene, CELL, OMEN } from '../tower/towerScene';
import { LOOKS, paintThumb, BUILDER_W, BUILDER_H } from '../tower/builders';
import { drawCard, checkWord, makeRng, tickMsFor, knownAnswers, optionsFor } from '../game/engine';
import { loadLexicon } from '../game/lexicon';
import { byId as arcanaById } from '../game/arcana';
import { play, unlock, soundOn } from '../lib/sfx';
import { towerSound, setStrain } from '../tower/towerSfx';
import { useCountUp, Tally, calm } from '../tower/countUp';
import { startScore, stopScore, setIntensity, dipScore } from '../lib/score';

/*
 * The tower lab: a MOCK of the Tower of Babel scene (see towerScene.js), at
 * /tower.html on the dev server. A phone-sized frame with the run screen's own
 * markup, dealt from the real engine with the real drain, so the scene can be
 * judged beside real cards. Nothing is saved, no sound, no arcana, no board.
 *
 * The scene fills the screen. The card sits over it on a dark veil, so the
 * sky goes on faintly behind the words and there is no seam where the stage
 * begins; everything that happens is kept to the stage below the card. When
 * the run is lost the veil lifts, and the fall is seen on the whole screen.
 *
 * Sound: the game's own key, bell, glitch and deal (lib/sfx.js) and its score
 * (lib/score.js, driven as a run drives it), with the tower's stone, brick,
 * wind and thunder under them (towerSfx.js). Tension is built per card: a
 * winch that ticks faster as the value runs out and a held strain under it,
 * both let go the moment a word is laid. Browsers keep it all silent until
 * the first click or key.
 *
 * Fool's mode is here too, as the game has it: four options to pick from, a
 * wrong pick costs a skip and strikes that option, the hint strikes two. The
 * scene does not show the options: the hoist carries one plain block and the
 * right pick is cut into it. The builder is the Fool, the tower is a folly,
 * the eye is happy and dancing throughout, and at the end the Fool slips off,
 * the eye takes fright, and it zaps him a parachute.
 *
 * The line under the word is plain in both modes: the hoisted block is the
 * clock now, and one clock is enough.
 *
 * The demo is a staged run: a bot answers, and at set cards it stalls, skips,
 * takes a hint and stands by a word, so every state of the tower turns up in
 * about a minute. Type in the field and the bot steps aside.
 */
const START_SCORE = 100, SKIP_PENALTY = 20, STEP_MS = 33, RUSH = 20;
const BAND_H = 56, CARD_H = 350, CARD_H_TIGHT = 222, CARD_H_FOOL = 384; // px: the top band; the card, and the card with the keyboard up

function Rule({ label, value, accent = false, tight = false }) {
    return (
        <div className={`flex-1 px-3 text-center ${tight ? 'py-1' : 'py-3'}`}>
            <div className="font-data text-[11px] uppercase tracking-[0.18em] text-textSecondary">{label}</div>
            <div className={`mt-1 font-heading text-xl font-bold ${accent ? 'text-accent' : 'text-textPrimary'}`}>{value}</div>
        </div>
    );
}

const KEYS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
function FakeKeyboard() {
    return (
        <div aria-hidden="true" className="flex h-[342px] flex-col gap-2.5 bg-[#161617] px-1 pb-16 pt-3">
            {KEYS.map((row) => (
                <div key={row} className="flex justify-center gap-1.5">
                    {row.split('').map((k) => <span key={k} className="flex h-[42px] w-[32px] items-center justify-center rounded-[5px] bg-[#3a3a3c] font-heading text-[19px] text-white/80">{k}</span>)}
                </div>
            ))}
            <div className="flex justify-center gap-1.5">
                <span className="h-[42px] w-[88px] rounded-[5px] bg-[#2a2a2c]" /><span className="h-[42px] w-[176px] rounded-[5px] bg-[#3a3a3c]" /><span className="h-[42px] w-[88px] rounded-[5px] bg-[#2a2a2c]" />
            </div>
        </div>
    );
}

function Seg({ value, onChange, options }) {
    return (
        <div className="flex">
            {options.map(([v, label]) => (
                <button key={String(v)} type="button" onClick={() => onChange(v)} aria-pressed={value === v}
                    className={`-ml-px flex-1 border px-1 py-2.5 font-data text-[11px] uppercase tracking-[0.08em] transition-colors first:ml-0 ${value === v ? 'relative z-[1] border-accent text-textPrimary' : 'border-surfaceLight text-textSecondary hover:text-textPrimary'}`}>
                    {label}
                </button>
            ))}
        </div>
    );
}
const Label = ({ children }) => <div className="mb-2 mt-6 font-data text-[11px] uppercase tracking-[0.18em] text-textSecondary first:mt-0">{children}</div>;
const Btn = ({ children, ...p }) => <button type="button" {...p} className="border border-surfaceLight px-2 py-2.5 font-data text-[11px] uppercase tracking-[0.08em] text-textSecondary transition-colors hover:border-accent/50 hover:text-textPrimary disabled:opacity-30">{children}</button>;

function Thumb({ look, active, onPick }) {
    const ref = useRef(null);
    useEffect(() => { if (ref.current) paintThumb(ref.current, look.id); }, [look.id]);
    const card = look.card ? arcanaById(look.card) : null;
    return (
        <button type="button" onClick={() => onPick(look.id)} aria-pressed={active} title={card ? card.name : look.name}
            className={`flex items-end justify-center border px-0.5 pb-1 pt-0.5 transition-colors ${active ? 'border-accent' : 'border-surfaceLight hover:border-accent/50'}`}>
            <canvas ref={ref} aria-hidden="true" style={{ width: BUILDER_W * 2, height: BUILDER_H * 2, imageRendering: 'pixelated' }} />
        </button>
    );
}

export default function TowerLab() {
    const canvasRef = useRef(null), boxRef = useRef(null), sceneRef = useRef(null);
    const G = useRef(null);
    const [view, setView] = useState(null);
    const [entry, setEntryState] = useState('');
    const [auto, setAuto] = useState(true);
    const [speed, setSpeed] = useState(2);
    const [look, setLook] = useState('mason');
    const [veil, setVeil] = useState(84);  // how dark the veil over the card is, %
    const [sound, setSound] = useState(soundOn);
    const [music, setMusic] = useState(true); // the game's own score, under the run
    const [keyboard, setKeyboard] = useState(false);
    const [fool, setFool] = useState(false);  // Fool's mode: pick from four, nothing counts
    const live = useRef({ auto: true, speed: 2, entry: '', sound: true, music: true, lastBrick: 0, lastTick: 0, level: -1, fool: false });
    live.current.fool = fool; live.current.auto = auto; live.current.speed = speed; live.current.sound = sound; live.current.music = music;

    // The run, outside React: the engine's cards, the game's drain, a bot. It
    // reads `live` for the controls and pushes what the screen shows through sync().
    const lab = useMemo(() => {
        const scene = () => sceneRef.current;
        const game = (name) => { if (live.current.sound) play(name); };                 // the game's own sounds
        const tower = (name, opts) => { if (live.current.sound) towerSound(name, opts); }; // the tower's
        const score = (on) => { live.current.level = -1; if (on && live.current.sound && live.current.music) startScore(live.current.fool ? 'fools' : 'rite'); else stopScore(on ? 0.4 : 0.5); };
        // the score follows the run as it does in the game: cards cleared, the multiplier's tier, a lift while bleeding
        const follow = (g) => {
            const m = g.card?.multiplier ?? 1, x = Math.max(g.cleared / 22, m >= 25 ? 0.84 : m >= 5 ? 0.5 : 0) + (g.bleeding ? 0.08 : 0);
            if (x !== live.current.level) { live.current.level = x; setIntensity(x); }
        };
        // per card: the winch ticks faster as the value runs out, the strain comes up under it; bleeding, the strain howls
        const tension = (g, realMs) => {
            if (!live.current.sound) return;
            const f = g.value / (START_SCORE * g.card.multiplier);
            const ease = g.fool ? 0.45 : 1; // nothing is at stake for a fool: the strain is only hinted at
            if (g.bleeding) { g.bleedFor += realMs; setStrain(Math.min(1, 0.7 + g.bleedFor / 9000) * ease); return; }
            setStrain(Math.max(0, (0.62 - f) / 0.62) * 0.6 * ease);
            const now = performance.now();
            if (now - live.current.lastTick > 150 + 800 * f) { live.current.lastTick = now; towerSound('ratchet', { f }); }
        };
        const release = () => setStrain(0, { fast: true });
        const setEntry = (s) => { if (s.length > live.current.entry.length) game('key'); live.current.entry = s; setEntryState(s); scene()?.setTyping(s); };
        const sync = () => { const g = G.current; setView({ fool: g.fool, options: g.options, struck: g.struck, phase: g.phase, count: g.count, landed: g.landed, score: g.score, peak: g.peak, cleared: g.cleared, card: g.card, value: g.value, bleeding: g.bleeding, unlock: g.unlock, message: g.message, overridable: g.overridable, hintUsed: g.hintUsed }); };

        function plan(g) {
            const m = g.card.multiplier;
            const think = (m >= 25 ? 2600 : m >= 5 ? 2000 : 1300) + Math.random() * (m >= 25 ? 3200 : m >= 5 ? 2800 : 2400);
            let kind = 'answer';
            const beat = (name, at) => { if (kind === 'answer' && g.cleared === at && !g.beats.has(name)) { g.beats.add(name); kind = name.replace(/\d$/, ''); } };
            if (g.fool) { beat('wrong', 3); beat('skip', 5); beat('hint', 9); beat('stall2', 14); }
            else { beat('stall1', 3); beat('skip', 5); beat('hint', 9); beat('stand', 11); beat('stall2', 14); }
            if (g.cleared >= 19) kind = 'die';
            return { kind, answer: String(g.fool ? g.card.target : knownAnswers(g.card)[0] || g.card.target || 'word'), at: g.clock + think, typed: 0, nextKey: 0, hinted: false, rushed: false, bleedAt: null };
        }
        function deal() {
            const g = G.current;
            const card = drawCard(g.rng, g.cleared, g.recent, { score: g.score, used: g.used, openers: [] });
            g.used.add(card.prompt.val + (card.hard ? ':hard' : ''));
            g.unlock = g.recent.length && card.multiplier > g.maxMult ? { rules: card.constraints.length + 1, mult: card.multiplier } : null;
            g.maxMult = Math.max(g.maxMult, card.multiplier);
            g.recent = [...g.recent.slice(-5), card];
            Object.assign(g, { card, value: START_SCORE * card.multiplier, bleeding: false, bleedFor: 0, tickAcc: 0, rush: false, message: '', overridable: false, hintUsed: false });
            release();
            if (g.fool) { g.options = optionsFor(card, g.rng); g.struck = []; }
            scene().deal(card.multiplier);
            setEntry('');
            if (g.recent.length > 1) game('deal');
            if (g.unlock) tower('wind', { delay: 0.3 });
            g.bot = plan(g);
            follow(g);
            sync();
        }
        // A run opens on a countdown: three stones of footing, then the first card.
        function start({ countdown = true } = {}) {
            clearTimeout(G.current?.again);
            const g = { fool: live.current.fool, options: [], struck: [], phase: countdown ? 'intro' : 'playing', count: 3, landed: false, rng: makeRng(), recent: [], used: new Set(), beats: new Set(), score: START_SCORE, peak: START_SCORE, cleared: 0, maxMult: 1, clock: 0, card: null, value: 0 };
            G.current = g;
            scene().setFool(g.fool);
            scene().reset();
            setEntry('');
            release();
            if (!countdown) { score(true); return deal(); }
            score(g.fool);
            scene().intro({ onBeat: (n) => { if (G.current !== g) return; if (n > 0) { g.count = n; tower('stone', { delay: 0.17, step: 3 - n }); sync(); } else { g.phase = 'playing'; game('toll'); score(true); deal(); } } });
            sync();
        }
        function over() {
            const g = G.current;
            if (g.phase !== 'playing') return;
            g.phase = 'over'; g.landed = false; g.score = 0; g.bot = null;
            release();
            if (g.fool) { // no omen, no thunder: he slips, and his tune plays on under it
                scene().slip();
                dipScore(1.4);
                tower('slip');
            } else {
                scene().strike();
                score(false);                            // everything stops...
                tower('omen', { dur: OMEN });            // ...something comes up from under the floor...
                tower('thunder', { delay: OMEN });       // ...and it strikes
            }
            setEntry('');
            sync();
        }
        function answer(word, half = false) {
            const g = G.current;
            if (g.phase !== 'playing') return;
            const m = g.card.multiplier, gained = half ? Math.max(m, Math.floor(g.value / 2)) : g.value;
            scene().land({ word, fraction: gained / (START_SCORE * m), tier: m, crooked: half, gain: g.fool ? 0 : gained });
            if (!half) game('right');
            tower('land', { delay: 0.13 });
            g.score += gained; g.peak = Math.max(g.peak, g.score); g.cleared += 1;
            deal();
        }
        function skip() {
            const g = G.current;
            if (g.phase !== 'playing') return;
            const penalty = SKIP_PENALTY * g.card.multiplier;
            scene().skip();
            tower('bite');
            if (g.score - penalty <= 0) return over();
            g.score -= penalty;
            deal();
            g.message = `Skipped (−${penalty})`;
            sync();
        }
        function hint() {
            const g = G.current;
            if (g.phase !== 'playing' || g.hintUsed) return;
            g.hintUsed = true;
            g.value = Math.max(1, Math.floor(g.value / 2));
            if (g.fool) g.struck = [...g.struck, ...g.options.filter((o) => !o.ok && !g.struck.includes(o.word)).slice(0, 2).map((o) => o.word)]; // strike two of the wrong ones
            scene().hint(g.value / (START_SCORE * g.card.multiplier));
            tower('chip');
            sync();
        }
        // Fool's mode: pick one of the four
        function pick(i) {
            const g = G.current, o = g.options?.[i];
            if (g.phase !== 'playing' || !g.fool || !o || g.struck.includes(o.word)) return;
            if (o.ok) return answer(o.word);
            const penalty = SKIP_PENALTY * g.card.multiplier;
            scene().skip();              // it costs what a skip costs, and the wall shows it
            game('wrong'); tower('bite');
            if (g.score - penalty <= 0) return over();
            g.score -= penalty; g.struck = [...g.struck, o.word]; g.message = `Not that one (−${penalty})`;
            sync();
        }
        const right = (g) => g.options.findIndex((o) => o.ok);
        const wrong = (g) => g.options.findIndex((o) => !o.ok && !g.struck.includes(o.word));
        function submit() {
            const g = G.current, raw = live.current.entry;
            if (g.phase !== 'playing' || !raw.trim()) return;
            const verdict = checkWord(g.card, raw);
            if (!verdict) return;
            if (verdict.ok) return answer(raw.trim());
            g.message = verdict.message; g.overridable = !!verdict.overridable;
            game('wrong');
            sync();
        }
        function crumble() { // a lab control: run the card's value out now, so the bleed starts
            const g = G.current;
            if (g.phase !== 'playing') return;
            g.rush = true;
            if (g.bot && g.bot.kind !== 'stall' && g.bot.kind !== 'die') g.bot.kind = 'idle';
        }
        function jump(target) { // a fresh run, laid instantly up to a rule threshold
            start({ countdown: false });
            const g = G.current;
            g.beats = new Set(['stall1', 'skip', 'hint', 'stand', 'stall2']);
            while (g.cleared < target) {
                const m = g.card.multiplier, f = 0.5 + Math.random() * 0.45;
                scene().land({ word: g.bot.answer, fraction: f, tier: m, instant: true });
                g.score += Math.round(START_SCORE * m * f); g.peak = g.score; g.cleared += 1;
                if (g.cleared < target) {
                    const card = drawCard(g.rng, g.cleared, g.recent, { score: g.score, used: g.used, openers: [] });
                    g.used.add(card.prompt.val); g.recent = [...g.recent.slice(-5), card]; g.card = card; g.bot = plan(g);
                }
            }
            scene().snap();
            deal();
        }

        function drainTick(g) {
            const step = g.card.multiplier;
            if (g.value > step) { g.value -= step; scene().setValue(g.value / (START_SCORE * step)); return; }
            g.value = step; g.rush = false; g.bleeding = true;
            g.score = Math.max(0, g.score - step);
            scene().bleedTick();
            const now = performance.now();
            if (now - live.current.lastBrick > 120) { live.current.lastBrick = now; tower('brick'); } // however fast the lab runs, a brick at a time
            if (g.score <= 0) over();
        }
        function bot(g) {
            const b = g.bot, now = g.clock;
            if (!b) return;
            const type = () => {
                if (now < b.at) return;
                if (!b.nextKey) b.nextKey = now;
                let typed = false;
                while (b.typed < b.answer.length && now >= b.nextKey) { b.typed += 1; b.nextKey += 60 + Math.random() * 70; typed = true; }
                if (typed) setEntry(b.answer.slice(0, b.typed));
                if (b.typed >= b.answer.length && now >= b.nextKey + 160) answer(b.answer, b.kind === 'stand');
            };
            const stall = () => {
                if (!b.rushed && now >= b.at) { b.rushed = true; g.rush = true; }
                if (g.bleeding && b.bleedAt == null) b.bleedAt = now;
            };
            if (g.fool) { // the Fool's bot picks; once, on purpose, it picks wrong first
                const choose = () => { if (now >= b.at) pick(right(g)); };
                if (b.kind === 'skip') { if (now >= b.at) skip(); }
                else if (b.kind === 'wrong') { if (!b.missed) { if (now >= b.at) { b.missed = true; b.at = now + 1500; pick(wrong(g)); } } else choose(); }
                else if (b.kind === 'hint') { if (!b.hinted && now >= b.at - 1300) { b.hinted = true; hint(); } choose(); }
                else if (b.kind === 'stall') { stall(); if (b.bleedAt != null && now >= b.bleedAt + 3400) { b.kind = 'answer'; b.at = now; } }
                else if (b.kind === 'die') { stall(); if (b.bleedAt != null && now >= b.bleedAt + 4600) over(); }
                else if (b.kind !== 'idle') choose();
                return;
            }
            if (b.kind === 'skip') { if (now >= b.at) skip(); }
            else if (b.kind === 'hint') { if (!b.hinted && now >= b.at - 1300) { b.hinted = true; hint(); } type(); }
            else if (b.kind === 'stall') { stall(); if (b.bleedAt != null && now >= b.bleedAt + 3400) { b.kind = 'answer'; b.at = now; } }
            else if (b.kind === 'die') { stall(); if (b.bleedAt != null && now >= b.bleedAt + 4600) over(); } // the demo's ending is staged
            else if (b.kind !== 'idle') type();
        }
        function step(ms) {
            const g = G.current;
            if (!g || g.phase !== 'playing' || document.hidden) return;
            g.clock += ms; g.tickAcc += ms;
            const mark = () => g.value + g.score * 1e7 + (g.bleeding ? 0.5 : 0);
            const before = mark();
            const tickMs = tickMsFor(g.card.multiplier, g.cleared) / (g.rush ? RUSH : 1);
            let guard = 0;
            while (g.tickAcc >= tickMs && g.phase === 'playing' && guard++ < 40) { g.tickAcc -= tickMs; drainTick(g); }
            if (g.phase === 'playing') { tension(g, STEP_MS); follow(g); }
            if (g.phase === 'playing' && live.current.auto) bot(g);
            if (G.current === g && g.phase === 'playing' && before !== mark()) sync();
        }
        const playing = () => G.current?.phase === 'playing';
        return {
            start, answer, skip, hint, submit, crumble, jump, over, step, setEntry, sync, tower, score, release, pick, game,
            land: () => { if (!playing()) return; const g = G.current; if (g.fool) pick(right(g)); else answer(g.bot?.answer || String(knownAnswers(g.card)[0] || 'word')); },
            stand: () => { if (!playing()) return; const g = G.current; if (g.fool) pick(wrong(g)); else answer(live.current.entry.trim() || g.bot?.answer || 'word', true); },
        };
    }, []);

    useEffect(() => {
        if (import.meta.env.DEV) window.__towerLab = lab; // for poking at the mock from the console
        const scene = createTowerScene(canvasRef.current, {
            onZap: () => lab.tower('zap'),
            onFall: (dur, floating) => { if (!floating) { lab.tower('fall', { dur }); return lab.tower('rip', { dur }); } lab.tower('chute'); lab.tower('whistle', { dur }); },
            onOver: () => { const g = G.current; g.landed = true; if (g.fool) lab.game('laugh'); else lab.tower('ground'); lab.sync(); g.again = setTimeout(() => { if (live.current.auto && G.current === g) lab.start(); }, 6500); },
        });
        sceneRef.current = scene;
        // the browser keeps sound asleep until a gesture: the first click or key wakes it
        const wake = () => unlock();
        window.addEventListener('pointerdown', wake); window.addEventListener('keydown', wake);
        loadLexicon();
        const ro = new ResizeObserver(() => scene.resize());
        ro.observe(boxRef.current);
        lab.start();
        const id = setInterval(() => lab.step(STEP_MS * live.current.speed), STEP_MS);
        return () => { clearInterval(id); ro.disconnect(); clearTimeout(G.current?.again); window.removeEventListener('pointerdown', wake); window.removeEventListener('keydown', wake); stopScore(0); setStrain(0, { fast: true }); scene.destroy(); };
    }, [lab]);
    useEffect(() => { sceneRef.current?.setBuilder(look); }, [look]);
    // the works stay below the card: tell the scene where the card ends
    useEffect(() => { sceneRef.current?.setStageTop(Math.round((BAND_H + (fool ? CARD_H_FOOL : keyboard ? CARD_H_TIGHT : CARD_H)) / CELL)); }, [keyboard, fool]);

    const takeOver = () => { if (auto) { setAuto(false); setSpeed(1); lab.setEntry(''); } };
    const v = view;
    const playing = v?.phase === 'playing' && v.card;
    const tight = keyboard && !fool; // the keyboard is up: the card closes up so the stage keeps a strip (Fool's mode has no keyboard)
    const cardH = fool ? CARD_H_FOOL : tight ? CARD_H_TIGHT : CARD_H;
    const foolish = !!v?.fool;
    const shownScore = useCountUp(v?.score ?? START_SCORE);
    const scoreRef = useRef(null);
    useEffect(() => { // a word laid: the score takes the hit too
        if (v?.cleared && !calm()) scoreRef.current?.animate([{ transform: 'scale(1.35)', color: '#D43C1D' }, { transform: 'scale(1)' }], { duration: 380, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' });
    }, [v?.cleared]);
    const lost = v?.phase === 'over';
    const worn = LOOKS.find((l) => l.id === look);
    const wornCard = worn?.card ? arcanaById(worn.card) : null;

    return (
        <div className="min-h-dvh bg-background text-textPrimary min-[740px]:flex min-[740px]:items-start min-[740px]:justify-center min-[740px]:gap-8 min-[740px]:px-4 min-[740px]:py-6 lg:gap-12">
            {/* The phone */}
            <div className="mx-auto w-full max-w-[430px] shrink-0 min-[740px]:mx-0 min-[740px]:box-content min-[740px]:w-[375px] min-[740px]:border min-[740px]:border-surfaceLight">
                <div className="relative flex flex-col overflow-hidden" style={{ height: tight ? 470 : 'min(812px, 100dvh)' }}>
                    {/* the scene: the whole screen, behind everything */}
                    <div ref={boxRef} className="absolute inset-0 overflow-hidden">
                        <canvas ref={canvasRef} aria-hidden="true" className="absolute left-0 top-0" style={{ imageRendering: 'pixelated' }} />
                    </div>
                    {/* the veil: the card's ground. Dark over the band and the card, melting into the stage below; gone when the run is lost */}
                    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-[1] transition-opacity duration-700"
                        style={{ height: BAND_H + cardH + 44, opacity: lost ? 0 : 1, background: `linear-gradient(to bottom, rgba(0,0,0,${veil / 100}) 0, rgba(0,0,0,${veil / 100}) calc(100% - 76px), rgba(0,0,0,0) 100%)` }} />

                    {/* the top band, pared back to three things and no labels: pause on the left, the score in the middle, the card's value (red, draining) on the right */}
                    <div className={`relative z-[2] grid shrink-0 grid-cols-[1fr_auto_1fr] items-center px-5 pt-1 transition-opacity duration-500 ${lost ? 'opacity-0' : ''}`} style={{ height: BAND_H }}>
                        <div className="-ml-3 flex h-9 w-9 items-center justify-center text-textSecondary">
                            <svg viewBox="0 0 12 12" className="h-3 w-3" aria-hidden="true" shapeRendering="crispEdges"><path d="M2 1h3v10H2zM7 1h3v10H7z" fill="currentColor" /></svg>
                        </div>
                        <div ref={scoreRef} aria-label={foolish ? 'Folly' : 'Cubits'} className={`font-heading text-xl font-bold leading-none tabular-nums transition-colors duration-200 ${v?.bleeding ? 'animate-pulse text-accent' : ''}`}>{shownScore.toLocaleString('en-GB')}</div>
                        <div className="flex items-baseline justify-end gap-1.5">
                            {playing && v.card.multiplier > 1 && <span key={v.card.multiplier} className="glitch-in self-center bg-accent px-1 py-px font-data text-[10px] font-bold text-white">{v.card.multiplier}×</span>}
                            <span aria-label="Value of this card" className="font-heading text-lg font-medium leading-none tabular-nums text-accent">{playing ? v.value.toLocaleString('en-GB') : '–'}</span>
                        </div>
                    </div>

                    {/* the card: a fixed height, so the stage under it never jumps */}
                    <div className={`relative z-[2] shrink-0 px-5 ${tight ? 'pt-1' : foolish ? 'pt-3' : 'pt-6'}`} style={{ height: cardH }}>
                        {playing ? (
                            <div>
                                <div className="text-center"><div className={`font-heading font-bold tracking-tight ${tight ? 'text-2xl' : 'text-3xl'}`}>{v.card.prompt.label}</div></div>
                                <div className={`flex gap-2 ${tight ? 'mt-1' : foolish ? 'mt-3' : 'mt-5'}`}>
                                    <Rule label={v.card.rule.label} value={v.card.letter} accent tight={tight} />
                                    {v.card.constraints.map((c) => <Rule key={`${c.header}-${c.val}`} label={c.header} value={c.val} tight={tight} />)}
                                </div>
                                {foolish ? (
                                    /* Fool's mode: the four options, as the game lays them out; each is a block on the hoist below */
                                    <div className="mt-3">
                                        <div aria-hidden="true" className={`h-[2px] w-full transition-colors duration-300 ${v.message && !v.message.startsWith('Skipped') ? 'bg-accent/40' : 'bg-surfaceLight'}`} />
                                        <div className="mt-3 grid grid-cols-2 gap-2">
                                            {v.options.map((o, i) => {
                                                const out = v.struck.includes(o.word);
                                                return <button key={o.word} type="button" onClick={() => { takeOver(); lab.pick(i); }} disabled={out} className={`monolithic-btn px-3 py-3 font-heading text-lg capitalize ${out ? 'line-through opacity-30' : ''}`}>{o.word}</button>;
                                            })}
                                        </div>
                                    </div>
                                ) : (
                                    <div className={tight ? 'mt-1' : 'mt-6'}>
                                        <input
                                            value={entry}
                                            onFocus={takeOver}
                                            onChange={(e) => { takeOver(); lab.setEntry(e.target.value); }}
                                            onKeyDown={(e) => e.key === 'Enter' && lab.submit()}
                                            placeholder="Type a word"
                                            autoComplete="off" autoCorrect="off" spellCheck="false" aria-label="Your answer"
                                            className={`w-full bg-transparent text-center font-heading text-2xl outline-none placeholder:text-textSecondary/40 ${tight ? 'py-1.5' : 'py-3'}`}
                                        />
                                        {/* plain: the hoisted block is the clock. It still goes red for a beat on a refused word */}
                                        <div aria-hidden="true" className={`h-[2px] w-full transition-colors duration-300 ${v.message && !v.overridable && !v.message.startsWith('Skipped') ? 'bg-accent/40' : 'bg-surfaceLight'}`} />
                                    </div>
                                )}
                                <div className={`flex gap-2 ${tight ? 'mt-2' : 'mt-4'}`}>
                                    <button type="button" onClick={lab.skip} className={`flex-1 whitespace-nowrap border border-surfaceLight px-1 font-data text-[11px] uppercase tracking-[0.06em] text-textSecondary transition-colors hover:border-accent/50 hover:text-textPrimary ${tight ? 'py-2' : 'py-3'}`}>Skip −{SKIP_PENALTY * v.card.multiplier}</button>
                                    <button type="button" onClick={lab.hint} disabled={v.hintUsed} className={`flex-1 whitespace-nowrap border border-surfaceLight px-1 font-data text-[11px] uppercase tracking-[0.06em] text-accent transition-colors hover:border-accent/50 disabled:cursor-not-allowed disabled:opacity-40 ${tight ? 'py-2' : 'py-3'}`}>{foolish ? (v.hintUsed ? 'Struck' : 'Strike 2 −50%') : v.hintUsed ? 'Revealed' : 'Hint −50%'}</button>
                                    <button type="button" onClick={lab.over} className={`flex-1 whitespace-nowrap border border-surfaceLight px-1 font-data text-[11px] uppercase tracking-[0.06em] text-textSecondary transition-colors hover:border-accent/50 hover:text-textPrimary ${tight ? 'py-2' : 'py-3'}`}>Quit</button>
                                </div>
                                <div className={`text-center ${tight ? 'mt-1.5 min-h-[1.5rem]' : 'mt-4 min-h-[2.5rem]'}`}>
                                    {v.unlock && !v.message && <p key={v.unlock.mult} className="glitch-in font-data text-[13px] uppercase tracking-[0.18em] text-accent">Rule {v.unlock.rules} unlocked · {v.unlock.mult}× value</p>}
                                    {v.message && <p className="font-data text-[13px] uppercase tracking-[0.12em] text-accent">{v.message}</p>}
                                    {v.overridable && <button type="button" onClick={lab.stand} className="mt-1 border-b border-textSecondary/40 font-data text-[12px] uppercase tracking-[0.15em] text-textSecondary transition-colors hover:border-accent hover:text-textPrimary">I don't care, I'm right <span className="text-textSecondary/50">· ½</span></button>}
                                </div>
                            </div>
                        ) : v?.phase === 'intro' && (
                            /* the countdown: three stones of footing, in step with the scene */
                            <div className="flex h-full flex-col items-center justify-center text-center" role="status" aria-live="polite">
                                <p className="font-data text-[12px] uppercase tracking-[0.18em] text-textSecondary">Lay the footing</p>
                                <div key={v.count} className={`glitch-in mt-2 font-heading font-bold leading-none tracking-tight ${tight ? 'text-7xl' : 'text-8xl'}`}>{v.count}</div>
                            </div>
                        )}
                    </div>

                    {/* lost: the result in the middle of the screen, over the scene, once the builder has landed.
                        No box: a soft dark pool behind the words, so the tower and the stars still show round it */}
                    {lost && v.landed && (
                        <div className="pointer-events-none absolute inset-0 z-[2] flex items-center justify-center">
                            <div className="glitch-in pointer-events-auto w-full px-8 py-16 text-center" style={{ background: 'radial-gradient(closest-side, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.86) 50%, rgba(0,0,0,0) 100%)' }}>
                                <p className="font-data text-[12px] uppercase tracking-[0.18em] text-textSecondary">{foolish ? 'The folly stood at' : 'The tower stood at'}</p>
                                <div className="mt-3 font-heading text-7xl font-bold leading-none tracking-tight tabular-nums text-accent"><Tally to={foolish ? v.cleared : v.peak} /></div>
                                <p className="mt-3 font-data text-[12px] uppercase tracking-[0.18em] text-textSecondary">{foolish ? 'storeys · no score is kept' : v.cleared ? `cubits · ${v.cleared} ${v.cleared === 1 ? 'word' : 'words'} laid` : 'cubits · not a word laid'}</p>
                                <button type="button" onClick={() => lab.start()} className="monolithic-btn is-primary mt-8 px-10 py-4 font-data text-[14px] uppercase tracking-[0.1em]">Build again</button>
                            </div>
                        </div>
                    )}
                </div>
                {keyboard && <FakeKeyboard />}
            </div>

            {/* The lab's controls */}
            <div className="mx-auto w-full max-w-[430px] px-5 py-8 min-[740px]:mx-0 min-[740px]:w-[280px] min-[740px]:p-0 lg:w-[320px]">
                <h1 className="font-heading text-2xl font-bold tracking-tight">Tower lab</h1>
                <p className="mt-2 font-heading text-sm leading-snug text-textSecondary">A mock of the Babel scene for a run. Real cards and the real drain; nothing is saved. Type in the field to play it yourself.</p>

                <div className="mt-6">
                    <Label>Mode</Label>
                    <Seg value={fool} onChange={(f) => { if (f === fool) return; setFool(f); live.current.fool = f; if (f) setKeyboard(false); lab.start(); }} options={[[false, 'The run'], [true, "Fool's mode"]]} />

                    <Label>Run</Label>
                    <Seg value={auto} onChange={(a) => { setAuto(a); if (a) setSpeed(2); }} options={[[true, 'Demo plays'], [false, 'I play']]} />
                    <div className="mt-2"><Seg value={speed} onChange={setSpeed} options={[[1, '1× time'], [2, '2×'], [4, '4×']]} /></div>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                        <Btn onClick={() => lab.start()}>Restart</Btn>
                        <Btn onClick={() => lab.jump(8)}>To 5×</Btn>
                        <Btn onClick={() => lab.jump(16)}>To 25×</Btn>
                    </div>

                    <Label>Make it happen</Label>
                    <div className="grid grid-cols-3 gap-2">
                        <Btn onClick={lab.land} disabled={!playing}>{fool ? 'Right pick' : 'Word'}</Btn>
                        <Btn onClick={lab.skip} disabled={!playing}>Skip</Btn>
                        <Btn onClick={lab.hint} disabled={!playing || v.hintUsed}>{fool ? 'Strike 2' : 'Hint'}</Btn>
                        <Btn onClick={lab.stand} disabled={!playing}>{fool ? 'Wrong pick' : "I'm right"}</Btn>
                        <Btn onClick={lab.crumble} disabled={!playing}>Crumble</Btn>
                        <Btn onClick={lab.over} disabled={!playing}>{fool ? 'Slip' : 'Lightning'}</Btn>
                    </div>

                    <Label>The builder · worn from a card</Label>
                    <div className={`grid grid-cols-8 gap-1 ${fool ? 'pointer-events-none opacity-30' : ''}`}>
                        {LOOKS.map((l) => <Thumb key={l.id} look={l} active={look === l.id} onPick={setLook} />)}
                    </div>
                    <p className="mt-2 font-heading text-sm leading-snug text-textSecondary">
                        {fool ? <><span className="text-textPrimary">The Fool.</span> In Fool's mode the builder is always the Fool, whatever is worn elsewhere.</>
                        : wornCard
                            ? <><span className="text-textPrimary">{wornCard.numeral} · {wornCard.name}.</span> Unlocked by the card: {wornCard.earn.toLowerCase()}.</>
                            : <><span className="text-textPrimary">The Mason.</span> The default, before any card is worn.</>}
                    </p>

                    <Label>Sound</Label>
                    <Seg value={sound} onChange={(on) => { setSound(on); live.current.sound = on; if (on) unlock(); else lab.release(); lab.score(on && G.current?.phase === 'playing'); }} options={[[true, 'On'], [false, 'Off']]} />
                    <div className="mt-2"><Seg value={music} onChange={(on) => { setMusic(on); live.current.music = on; lab.score(on && G.current?.phase === 'playing'); }} options={[[true, "With the game's score"], [false, 'Effects only']]} /></div>
                    <p className="mt-2 font-heading text-sm leading-snug text-textSecondary">It wakes on your first click. The score is the game's own; the winch, the strain and the thunder are the tower's.</p>

                    <Label>Veil over the card · {veil}%</Label>
                    <input type="range" min="50" max="100" step="2" value={veil} onChange={(e) => setVeil(Number(e.target.value))} className="w-full accent-[#D43C1D]" aria-label="Veil over the card" />

                    <Label>Phone keyboard</Label>
                    <div className={fool ? 'pointer-events-none opacity-30' : ''}><Seg value={keyboard && !fool} onChange={setKeyboard} options={[[false, 'Down'], [true, 'Up']]} /></div>
                    {fool && <p className="mt-2 font-heading text-sm leading-snug text-textSecondary">Fool's mode has no typing, so the keyboard never comes up.</p>}

                    <Label>Reading the scene</Label>
                    <ul className="space-y-1.5 font-heading text-sm leading-snug text-textSecondary">
                        <li><span className="text-textPrimary">Three stones:</span> the countdown before the first card.</li>
                        <li><span className="text-textPrimary">Block on the hoist:</span> the card's value, thinning as it drains. What you type is chalked on it.</li>
                        <li><span className="text-textPrimary">Block lands:</span> a word laid, cut into its storey.</li>
                        <li><span className="text-accent">Red bricks falling:</span> the score bleeding.</li>
                        <li><span className="text-textPrimary">A bite in the wall:</span> a skip. <span className="text-textPrimary">A grey storey:</span> "I'm right".</li>
                        <li><span className="text-textPrimary">Cloud, then stars:</span> the second rule, then the third.</li>
                        <li><span className="text-textPrimary">Fool's mode:</span> one plain block; the right pick is cut into it. A wrong pick bites the wall. The eye smiles and dances, and the Fool leaves by parachute.</li>
                        <li><span className="text-textPrimary">Lightning:</span> the run is lost. The veil lifts, the bolt splits the tower, and the crack runs down it ahead of the fall.</li>
                    </ul>
                </div>
            </div>
        </div>
    );
}
