/*
 * The tower's own sounds: stone, brick, wind, thunder. Made the way the
 * game's are (lib/sfx.js): Web Audio, nothing loaded, through the same quiet
 * master bus, in the same low register, and silenced by the same mute.
 *
 * Kept slight on purpose: the tower is felt under the game's own bell and
 * glitch, not heard over them. What builds is the tension: a winch that ticks
 * faster as a card's value runs out, and a held, grinding note under it (the
 * strain) that comes up as the block gets low and howls while the tower
 * bleeds. A word laid lets all of it go at once.
 */
import { audioGraph, soundOn } from '../lib/sfx';

let noiseBuf = null;
function kit() {
    if (!soundOn()) return null;                      // the player's mute covers the tower too
    const g = audioGraph();
    if (!g || g.ctx.state !== 'running') return null; // silent until the first gesture wakes the context
    if (!noiseBuf || noiseBuf.sampleRate !== g.ctx.sampleRate) {
        noiseBuf = g.ctx.createBuffer(1, g.ctx.sampleRate * 2, g.ctx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return g;
}
function env(c, to, t, { a = 0.005, d = 0.2, peak = 1 }) {
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    g.connect(to);
    return g;
}
function tone(c, to, t, dur, { type = 'sine', f = 110, sweep = null }) {
    const o = c.createOscillator();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (sweep) o.frequency.exponentialRampToValueAtTime(sweep, t + dur);
    o.connect(to); o.start(t); o.stop(t + dur + 0.05);
}
function noise(c, to, t, dur, { filter = 'lowpass', f = 800, q = 0.7, sweep = null }) {
    const s = c.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const b = c.createBiquadFilter(); b.type = filter; b.frequency.setValueAtTime(f, t); b.Q.value = q;
    if (sweep) b.frequency.exponentialRampToValueAtTime(sweep, t + dur);
    s.connect(b); b.connect(to); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}

const SFX = {
    // a footing stone set down: the countdown. `step` 0, 1, 2 - each a little higher, a little nearer
    stone(c, m, t, { step = 0 }) {
        tone(c, env(c, m, t, { a: 0.004, d: 0.3, peak: 0.6 }), t, 0.32, { f: 62 + step * 9, sweep: 34 + step * 4 });
        noise(c, env(c, m, t, { a: 0.002, d: 0.06, peak: 0.22 }), t, 0.08, { filter: 'bandpass', f: 380 + step * 60, q: 1.2 });
    },
    // a block lowered onto the wall: weight, and a breath of grit
    land(c, m, t) {
        tone(c, env(c, m, t, { a: 0.004, d: 0.3, peak: 0.5 }), t, 0.32, { f: 66, sweep: 36 });
        noise(c, env(c, m, t, { a: 0.003, d: 0.12, peak: 0.16 }), t, 0.15, { f: 700, sweep: 180 });
    },
    // one brick leaving the top: a dry tick, never the same twice
    brick(c, m, t) {
        noise(c, env(c, m, t, { a: 0.001, d: 0.04, peak: 0.6 }), t, 0.06, { filter: 'bandpass', f: 600 + Math.random() * 900, q: 3 });
        tone(c, env(c, m, t, { a: 0.001, d: 0.05, peak: 0.14 }), t, 0.06, { type: 'triangle', f: 200 + Math.random() * 80, sweep: 120 });
    },
    // a skip: a crack through the wall, and what falls after
    bite(c, m, t) {
        noise(c, env(c, m, t, { a: 0.001, d: 0.16, peak: 0.34 }), t, 0.2, { filter: 'bandpass', f: 1300, q: 1.4, sweep: 260 });
        tone(c, env(c, m, t, { a: 0.005, d: 0.4, peak: 0.3 }), t, 0.42, { f: 60, sweep: 34 });
    },
    // a hint: half the hoisted block breaks away
    chip(c, m, t) {
        noise(c, env(c, m, t, { a: 0.001, d: 0.12, peak: 0.9 }), t, 0.15, { filter: 'bandpass', f: 1600, q: 1.5, sweep: 500 });
    },
    // a new rule: the tower climbs through cloud - air, rising and gone
    wind(c, m, t) {
        noise(c, env(c, m, t, { a: 1.1, d: 1.9, peak: 0.75 }), t, 3.1, { filter: 'bandpass', f: 240, q: 0.9, sweep: 1100 });
    },
    // the winch's pawl: one tick. `f` is what is left of the card (1 to 0): the less, the higher and harder
    ratchet(c, m, t, { f = 1 }) {
        const up = 1 + (1 - f) * 0.7;
        noise(c, env(c, m, t, { a: 0.001, d: 0.02, peak: 0.25 + (1 - f) * 0.3 }), t, 0.03, { filter: 'bandpass', f: 2200 * up, q: 7 });
        tone(c, env(c, m, t, { a: 0.001, d: 0.03, peak: 0.07 + (1 - f) * 0.09 }), t, 0.04, { type: 'square', f: 420 * up, sweep: 300 * up });
    },
    // the run is lost and the eye has not struck yet: everything else has stopped. A weight coming up
    // from under the floor, a thin whine a semitone wide over it, air drawn in. Cut dead at `dur`.
    omen(c, m, t, { dur = 1.4 }) {
        const swell = (peak, shape = 1.6) => {
            const g = c.createGain();
            g.gain.setValueAtTime(0.0001, t);
            g.gain.setValueCurveAtTime(Float32Array.from({ length: 32 }, (_, i) => peak * (i / 31) ** shape), t, dur);
            g.gain.setValueAtTime(0, t + dur + 0.005); // (a hair after the curve: on the curve's last sample Chrome calls it an overlap and throws)
            g.connect(m);
            return g;
        };
        tone(c, swell(0.75), t, dur, { f: 31, sweep: 58 });
        tone(c, swell(0.3), t, dur, { type: 'sawtooth', f: 46.2, sweep: 87 });
        const whine = swell(0.07, 2.4);
        tone(c, whine, t, dur, { f: 1244, sweep: 1480 }); tone(c, whine, t, dur, { f: 1318, sweep: 1568 });
        noise(c, swell(0.3, 2.2), t, dur, { filter: 'bandpass', f: 180, q: 1.2, sweep: 2600 });
    },
    // the eye strikes: the sky splits, the weight of it lands, and it goes on rolling a long way off
    thunder(c, m, t) {
        noise(c, env(c, m, t, { a: 0.001, d: 0.1, peak: 0.8 }), t, 0.14, { filter: 'highpass', f: 1500 });            // the crack
        noise(c, env(c, m, t, { a: 0.002, d: 0.32, peak: 0.7 }), t, 0.36, { filter: 'bandpass', f: 3800, q: 0.8, sweep: 300 }); // the tear
        tone(c, env(c, m, t, { a: 0.004, d: 2.6, peak: 0.8 }), t, 2.7, { f: 44, sweep: 21 });                        // the boom
        tone(c, env(c, m, t + 0.02, { a: 0.01, d: 1.2, peak: 0.3 }), t + 0.02, 1.3, { type: 'sawtooth', f: 62, sweep: 30 });
        // the roll: low noise through a slow tremor, then once more, further off
        for (const [at, peak, len] of [[0.05, 0.9, 3.2], [1.25, 0.4, 2.6]]) {
            const g = env(c, m, t + at, { a: 0.05, d: len, peak });
            const trem = c.createGain(); trem.gain.value = 0.7; trem.connect(g);
            const lfo = c.createOscillator(); lfo.frequency.setValueAtTime(7, t + at); lfo.frequency.exponentialRampToValueAtTime(2.5, t + at + len);
            const depth = c.createGain(); depth.gain.value = 0.3; lfo.connect(depth); depth.connect(trem.gain);
            lfo.start(t + at); lfo.stop(t + at + len + 0.1);
            noise(c, trem, t + at, len + 0.05, { f: 170, q: 0.6, sweep: 55 });
        }
    },
    // the tower splitting on the way down: stone letting go, joint after joint, over a long low groan
    rip(c, m, t, { dur = 2 }) {
        for (let i = 0, n = Math.round(dur * 11); i < n; i++) {
            const at = t + (i + Math.random() * 0.8) * (dur / n);
            noise(c, env(c, m, at, { a: 0.001, d: 0.05 + Math.random() * 0.06, peak: 0.3 + Math.random() * 0.35 }), at, 0.14, { filter: 'bandpass', f: 500 + Math.random() * 1500, q: 3 });
            if (i % 3 === 0) tone(c, env(c, m, at, { a: 0.003, d: 0.22, peak: 0.28 }), at, 0.24, { f: 70 + Math.random() * 20, sweep: 38 });
        }
        const g = c.createGain();
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.3, t + 0.2); g.gain.linearRampToValueAtTime(0, t + dur);
        g.connect(m);
        tone(c, g, t, dur, { type: 'sawtooth', f: 52, sweep: 36 });
    },
    // the fall: air tearing past, louder and higher until the ground
    fall(c, m, t, { dur = 2 }) {
        const g = c.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.6, t + dur);
        g.gain.linearRampToValueAtTime(0, t + dur + 0.06);
        g.connect(m);
        noise(c, g, t, dur + 0.06, { filter: 'bandpass', f: 320, q: 1.1, sweep: 2100 });
    },
    // the Fool loses his footing: a quick "whoop", up and over
    slip(c, m, t) {
        const g = env(c, m, t, { a: 0.01, d: 0.32, peak: 0.3 });
        const o = c.createOscillator(); o.type = 'triangle';
        o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(1500, t + 0.16); o.frequency.exponentialRampToValueAtTime(520, t + 0.36);
        o.connect(g); o.start(t); o.stop(t + 0.4);
    },
    // the eye's bolt, in Fool's mode: not thunder - a bright crackle and a little ring, like a wish being granted
    zap(c, m, t) {
        noise(c, env(c, m, t, { a: 0.001, d: 0.09, peak: 0.45 }), t, 0.12, { filter: 'highpass', f: 3200 });
        tone(c, env(c, m, t, { a: 0.002, d: 0.12, peak: 0.16 }), t, 0.14, { type: 'square', f: 900, sweep: 3400 });
        for (const [f, at, peak] of [[2093, 0.12, 0.2], [2637, 0.17, 0.16], [3136, 0.22, 0.12]]) tone(c, env(c, m, t + at, { a: 0.003, d: 0.4, peak }), t + at, 0.45, { f });
    },
    // the parachute opens: a soft whump of cloth catching air
    chute(c, m, t) {
        noise(c, env(c, m, t, { a: 0.01, d: 0.22, peak: 0.5 }), t, 0.26, { f: 900, q: 0.7, sweep: 220 });
        tone(c, env(c, m, t, { a: 0.006, d: 0.18, peak: 0.25 }), t, 0.2, { f: 120, sweep: 70 });
    },
    // the Fool, floating down: a slide whistle, all the way to the ground
    whistle(c, m, t, { dur = 3 }) {
        const g = c.createGain();
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.08);
        g.gain.setValueAtTime(0.16, t + dur - 0.15); g.gain.linearRampToValueAtTime(0, t + dur);
        g.connect(m);
        const o = c.createOscillator(); o.frequency.setValueAtTime(1040, t); o.frequency.exponentialRampToValueAtTime(240, t + dur);
        const lfo = c.createOscillator(); lfo.frequency.value = 6;
        const depth = c.createGain(); depth.gain.value = 14; lfo.connect(depth); depth.connect(o.frequency);
        o.connect(g);
        o.start(t); o.stop(t + dur + 0.05); lfo.start(t); lfo.stop(t + dur + 0.05);
    },
    // the ground, in a run: not stone - something soft hitting it hard. The thud with the whole fall in it, a wet
    // burst that shuts down fast, a squelch under that with a slide in it, and the drops landing after, one by one
    splat(c, m, t) {
        tone(c, env(c, m, t, { a: 0.003, d: 0.45, peak: 0.9 }), t, 0.48, { f: 74, sweep: 24 });                                           // the thud
        noise(c, env(c, m, t, { a: 0.002, d: 0.2, peak: 0.7 }), t, 0.24, { f: 2600, q: 0.8, sweep: 150 });                                 // the burst
        noise(c, env(c, m, t + 0.01, { a: 0.004, d: 0.18, peak: 0.55 }), t + 0.01, 0.22, { filter: 'bandpass', f: 760, q: 1.8, sweep: 160 }); // the squelch
        tone(c, env(c, m, t + 0.005, { a: 0.004, d: 0.15, peak: 0.28 }), t + 0.005, 0.17, { type: 'triangle', f: 440, sweep: 55 });         // the give: a slide down
        for (let i = 0; i < 7; i++) { // the drops
            const at = t + 0.12 + Math.random() * 0.45, f = 900 + Math.random() * 1600;
            noise(c, env(c, m, at, { a: 0.001, d: 0.03 + Math.random() * 0.03, peak: 0.18 + Math.random() * 0.2 }), at, 0.07, { filter: 'bandpass', f, q: 4, sweep: f * 0.5 });
        }
    },

    // ── The finishers (finishers.js): what the look's own things sound like, coming down after him ──
    // cloth landing: a cap, a hat, the towel. `f` is how heavy: lower is thicker
    cloth(c, m, t, { f = 700, peak = 0.35 }) {
        noise(c, env(c, m, t, { a: 0.006, d: 0.12, peak }), t, 0.15, { f, q: 0.8, sweep: f * 0.4 });
    },
    // paper: a crown, a page, the hyphen - a dry crackle
    paper(c, m, t, { peak = 0.3 }) {
        noise(c, env(c, m, t, { a: 0.002, d: 0.1, peak }), t, 0.13, { filter: 'bandpass', f: 2600, q: 1.5, sweep: 1400 });
        for (let i = 0; i < 3; i++) { const at = t + 0.03 + Math.random() * 0.12; noise(c, env(c, m, at, { a: 0.001, d: 0.02, peak: peak * 0.6 }), at, 0.03, { filter: 'bandpass', f: 3200 + Math.random() * 1500, q: 4 }); }
    },
    // wood: a hollow knock - a hat's brim, a staff, a wheel's rim
    wood(c, m, t, { f = 300, peak = 0.4 }) {
        tone(c, env(c, m, t, { a: 0.001, d: 0.09, peak }), t, 0.1, { type: 'triangle', f, sweep: f * 0.6 });
        noise(c, env(c, m, t, { a: 0.001, d: 0.025, peak: peak * 0.7 }), t, 0.04, { filter: 'bandpass', f: 1800, q: 2 });
    },
    // metal: a ring with a bit of clang in it - the hammer, the asterisk
    metal(c, m, t, { f = 1500, peak = 0.35 }) {
        for (const [k, p, d] of [[1, 1, 0.5], [1.48, 0.6, 0.35], [2.73, 0.4, 0.25]]) tone(c, env(c, m, t, { a: 0.001, d, peak: peak * p }), t, d + 0.02, { f: f * k });
        noise(c, env(c, m, t, { a: 0.001, d: 0.02, peak: peak * 0.8 }), t, 0.03, { filter: 'highpass', f: 2500 });
    },
    // the bells on the Fool's cap: three, very small, never quite together
    jingle(c, m, t, { peak = 0.5 }) {
        for (let i = 0; i < 3; i++) {
            const at = t + i * 0.035, f = 3000 + Math.random() * 1800;
            tone(c, env(c, m, at, { a: 0.001, d: 0.22 + Math.random() * 0.15, peak: peak * (0.5 + Math.random() * 0.4) }), at, 0.4, { f });
            tone(c, env(c, m, at, { a: 0.001, d: 0.12, peak: peak * 0.25 }), at, 0.2, { f: f * 2.4 });
        }
    },
    // a fist on the ground, a foot in the air
    thump(c, m, t, { peak = 0.6 }) {
        tone(c, env(c, m, t, { a: 0.003, d: 0.2, peak }), t, 0.22, { f: 90, sweep: 38 });
        noise(c, env(c, m, t, { a: 0.002, d: 0.06, peak: peak * 0.4 }), t, 0.08, { f: 500, sweep: 150 });
    },
    // the scythe into the ground: the bite, and the shaft quivering after
    thunk(c, m, t) {
        tone(c, env(c, m, t, { a: 0.002, d: 0.18, peak: 0.6 }), t, 0.2, { f: 150, sweep: 55 });
        noise(c, env(c, m, t, { a: 0.001, d: 0.05, peak: 0.4 }), t, 0.07, { f: 900, sweep: 200 });
        const g = env(c, m, t + 0.02, { a: 0.004, d: 0.45, peak: 0.22 });
        const o = c.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(190, t);
        const lfo = c.createOscillator(); lfo.frequency.setValueAtTime(22, t); lfo.frequency.exponentialRampToValueAtTime(9, t + 0.5);
        const depth = c.createGain(); depth.gain.setValueAtTime(30, t); depth.gain.exponentialRampToValueAtTime(2, t + 0.5);
        lfo.connect(depth); depth.connect(o.frequency); o.connect(g);
        o.start(t); o.stop(t + 0.55); lfo.start(t); lfo.stop(t + 0.55);
    },
    // the wheel rolling off and slowing: ticks that space out
    rattle(c, m, t, { dur = 1.4 }) {
        let at = t, gap = 0.05;
        while (at < t + dur) { noise(c, env(c, m, at, { a: 0.001, d: 0.02, peak: 0.3 }), at, 0.03, { filter: 'bandpass', f: 900 + Math.random() * 700, q: 3 }); at += gap; gap *= 1.09; }
    },
    // the wheel over on its side: a few knocks, quick then done
    clatter(c, m, t) {
        for (let i = 0; i < 4; i++) SFX.wood(c, m, t + i * (0.05 + i * 0.03), { f: 260 + Math.random() * 120, peak: 0.4 - i * 0.07 });
    },
    // a devil catching fire: the whoosh as it takes, a low roar that holds and dies, crackling all through. `big` is the ruler's
    fire(c, m, t, { big = false }) {
        const dur = big ? 4 : 2.6, peak = big ? 0.5 : 0.3;
        noise(c, env(c, m, t, { a: 0.1, d: 0.35, peak: peak * 1.1 }), t, 0.5, { filter: 'bandpass', f: 500, q: 0.8, sweep: 2600 }); // it takes
        const g = c.createGain();
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.3); g.gain.setValueAtTime(peak, t + dur * 0.5); g.gain.linearRampToValueAtTime(0, t + dur);
        g.connect(m);
        noise(c, g, t, dur, { f: big ? 1100 : 800, q: 0.6, sweep: 260 }); // the roar
        for (let i = 0, n = big ? 26 : 13; i < n; i++) { const at = t + 0.1 + Math.random() * (dur - 0.4); noise(c, env(c, m, at, { a: 0.001, d: 0.012 + Math.random() * 0.02, peak: 0.2 + Math.random() * 0.2 }), at, 0.04, { filter: 'bandpass', f: 1800 + Math.random() * 3200, q: 5 }); }
    },
    // the speech bubble going
    pop(c, m, t) {
        tone(c, env(c, m, t, { a: 0.001, d: 0.07, peak: 0.5 }), t, 0.08, { f: 700, sweep: 180 });
        noise(c, env(c, m, t, { a: 0.001, d: 0.02, peak: 0.4 }), t, 0.03, { filter: 'highpass', f: 2000 });
    },
};

/* Play one by name, `delay` seconds from now. Silent until the audio context has been woken by a gesture. */
export function towerSound(name, { delay = 0, ...opts } = {}) {
    const k = kit();
    if (!k || !SFX[name]) return;
    SFX[name](k.ctx, k.master, k.ctx.currentTime + 0.001 + delay, opts);
}

/*
 * The strain: one held voice, always there and usually silent. Two saws a
 * semitone apart through a low filter, trembling. setStrain(0..1) opens it:
 * louder, brighter, higher, and the tremor quicker. `fast` is for letting go
 * (a word laid, a run ended): it drops at once rather than easing.
 */
let strain = null;
export function setStrain(x, { fast = false } = {}) {
    const k = kit();
    if (!k) return;
    const c = k.ctx;
    if (!strain || strain.ctx !== c) {
        const out = c.createGain(); out.gain.value = 0; out.connect(k.master);
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 200; lp.Q.value = 3; lp.connect(out);
        const trem = c.createGain(); trem.gain.value = 0.8; trem.connect(lp);
        const o1 = c.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 55; o1.connect(trem);
        const o2 = c.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = 58.27; o2.connect(trem);
        const lfo = c.createOscillator(); lfo.frequency.value = 2;
        const depth = c.createGain(); depth.gain.value = 0; lfo.connect(depth); depth.connect(trem.gain);
        o1.start(); o2.start(); lfo.start();
        strain = { ctx: c, out, lp, o1, o2, lfo, depth };
    }
    const v = Math.max(0, Math.min(1, x)), t = c.currentTime, tc = fast ? 0.04 : 0.3;
    strain.out.gain.setTargetAtTime(v * v * 0.32, t, tc);
    strain.lp.frequency.setTargetAtTime(170 + v * 1500, t, tc);
    strain.o1.frequency.setTargetAtTime(55 * (1 + v * 0.5), t, 0.5);
    strain.o2.frequency.setTargetAtTime(58.27 * (1 + v * 0.5), t, 0.5);
    strain.lfo.frequency.setTargetAtTime(2 + v * 10, t, tc);
    strain.depth.gain.setTargetAtTime(v * 0.2, t, tc);
}
