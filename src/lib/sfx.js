/*
 * The sounds. Small, low, and ominous: made here with the Web Audio API
 * rather than loaded, so there is nothing to license and nothing to fetch,
 * and each one can be tuned in one place. Sub-bass thuds, filtered noise,
 * bell partials slightly out of tune with each other, a glitch of square
 * waves - the digital occult, not a cartoon.
 *
 * Everything routes through one master gain at MASTER (quiet by design),
 * and the whole thing is off until the first gesture (browsers require it)
 * and off for good if the player mutes it (kept on this device).
 */
const MASTER = 0.22;
const KEY = 'we:sound';
let ctx = null;
let master = null;
let noiseBuf = null;

export const soundOn = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
export const setSoundOn = (on) => { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* the default stands */ } };

function graph() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = MASTER; master.connect(ctx.destination);
    // two seconds of white noise, reused by every hit and whisper
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
}
// Browsers keep the context suspended until a gesture; call this from one.
export function unlock() { const c = graph(); if (c && c.state === 'suspended') c.resume(); }
// The context and master bus, for the music to share (null if unsupported).
export function audioGraph() { const c = graph(); return c ? { ctx: c, master } : null; }

// ── building blocks ─────────────────────────────────────────────────────────
function env(c, t0, { a = 0.005, d = 0.2, peak = 1, to = master } = {}) {
    const g = c.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
    g.connect(to);
    return g;
}
function tone(c, t0, { type = 'sine', f = 110, to, sweep = null, detune = 0 }) {
    const o = c.createOscillator();
    o.type = type; o.frequency.setValueAtTime(f, t0); o.detune.value = detune;
    if (sweep) o.frequency.exponentialRampToValueAtTime(sweep.f, t0 + sweep.t);
    o.connect(to); return o;
}
function noise(c, t0, { to, filter = 'lowpass', f = 800, q = 0.7, sweep = null }) {
    const s = c.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const b = c.createBiquadFilter(); b.type = filter; b.frequency.setValueAtTime(f, t0); b.Q.value = q;
    if (sweep) b.frequency.exponentialRampToValueAtTime(sweep.f, t0 + sweep.t);
    s.connect(b); b.connect(to); return s;
}
const start = (nodes, t0, dur) => nodes.forEach((n) => { n.start(t0); n.stop(t0 + dur); });

// ── the sounds ──────────────────────────────────────────────────────────────
const SFX = {
    // a card arrives: a low swell of air, rising, like something drawn in
    deal(c, t) {
        const g = env(c, t, { a: 0.18, d: 0.5, peak: 0.5 });
        start([noise(c, t, { to: g, f: 220, q: 1.2, sweep: { f: 900, t: 0.6 } })], t, 0.8);
        const g2 = env(c, t, { a: 0.1, d: 0.6, peak: 0.35 });
        start([tone(c, t, { f: 55, to: g2, sweep: { f: 62, t: 0.6 } })], t, 0.8);
    },
    // a key: a dull tick in the dark
    key(c, t) {
        const g = env(c, t, { a: 0.002, d: 0.04, peak: 0.35 });
        start([noise(c, t, { to: g, filter: 'bandpass', f: 1800, q: 6 })], t, 0.06);
        const g2 = env(c, t, { a: 0.002, d: 0.05, peak: 0.25 });
        start([tone(c, t, { type: 'triangle', f: 320, to: g2, sweep: { f: 180, t: 0.05 } })], t, 0.07);
    },
    // a word accepted: a bell, its partials a little out of tune, dying slowly
    right(c, t) {
        for (const [f, det, peak, d] of [[196, 0, 0.45, 1.2], [392, 9, 0.22, 0.9], [587, -14, 0.14, 0.7], [1047, 21, 0.06, 0.5]]) {
            const g = env(c, t, { a: 0.004, d, peak });
            start([tone(c, t, { f, detune: det, to: g })], t, d + 0.1);
        }
    },
    // a word refused: a glitch - two square waves grinding, then cut
    wrong(c, t) {
        const g = env(c, t, { a: 0.003, d: 0.16, peak: 0.3 });
        start([tone(c, t, { type: 'square', f: 92, to: g, sweep: { f: 70, t: 0.16 } }), tone(c, t, { type: 'square', f: 97, detune: 30, to: g })], t, 0.2);
        const g2 = env(c, t, { a: 0.002, d: 0.08, peak: 0.2 });
        start([noise(c, t, { to: g2, filter: 'highpass', f: 2500 })], t, 0.1);
    },
    // a shot lands on nothing: a soft thud, far away
    miss(c, t) {
        const g = env(c, t, { a: 0.004, d: 0.25, peak: 0.45 });
        start([tone(c, t, { f: 70, to: g, sweep: { f: 40, t: 0.25 } })], t, 0.35);
        const g2 = env(c, t, { a: 0.002, d: 0.06, peak: 0.15 });
        start([noise(c, t, { to: g2, f: 500 })], t, 0.08);
    },
    // a shield breaks: a crack, then the weight of it
    hit(c, t) {
        const g = env(c, t, { a: 0.001, d: 0.12, peak: 0.6 });
        start([noise(c, t, { to: g, filter: 'bandpass', f: 1400, q: 1.5, sweep: { f: 300, t: 0.12 } })], t, 0.15);
        const g2 = env(c, t, { a: 0.006, d: 0.6, peak: 0.6 });
        start([tone(c, t, { f: 58, to: g2, sweep: { f: 32, t: 0.6 } })], t, 0.7);
        const g3 = env(c, t + 0.03, { a: 0.004, d: 0.4, peak: 0.12 });
        start([tone(c, t + 0.03, { type: 'sawtooth', f: 116, detune: -25, to: g3 })], t + 0.03, 0.45);
    },
    // the kill: the floor goes, then a shimmer drawn backwards into silence
    kill(c, t) {
        const g = env(c, t, { a: 0.01, d: 1.4, peak: 0.8 });
        start([tone(c, t, { f: 48, to: g, sweep: { f: 24, t: 1.4 } })], t, 1.5);
        const g2 = env(c, t, { a: 0.002, d: 0.3, peak: 0.5 });
        start([noise(c, t, { to: g2, f: 2200, sweep: { f: 120, t: 0.3 } })], t, 0.35);
        for (const [f, det, delay] of [[262, 0, 0.25], [311, 12, 0.32], [392, -9, 0.4], [466, 18, 0.5]]) {
            const g3 = env(c, t + delay, { a: 0.5, d: 0.9, peak: 0.1 });
            start([tone(c, t + delay, { f, detune: det, to: g3 })], t + delay, 1.5);
        }
    },
    // the other player did something: a breath of noise, like a whisper
    whisper(c, t) {
        const g = env(c, t, { a: 0.06, d: 0.35, peak: 0.6 });
        start([noise(c, t, { to: g, filter: 'bandpass', f: 1200, q: 2, sweep: { f: 2600, t: 0.35 } })], t, 0.45);
    },
    // a run or a duel begins: one toll of a great bell, far below, dying slowly.
    // Bell partials are not harmonic: hum, prime, tierce, quint, nominal.
    toll(c, t) {
        for (const [ratio, det, peak, d] of [[0.5, 0, 0.55, 2.6], [1, 4, 0.4, 2.2], [1.2, -11, 0.22, 1.6], [1.5, 7, 0.14, 1.3], [2, -16, 0.08, 0.9], [2.67, 13, 0.04, 0.5]]) {
            const g = env(c, t, { a: 0.003, d, peak });
            start([tone(c, t, { f: 65 * ratio, detune: det, to: g })], t, d + 0.1);
        }
        // the clapper: a short knock of noise at the strike
        const g2 = env(c, t, { a: 0.001, d: 0.05, peak: 0.3 });
        start([noise(c, t, { to: g2, filter: 'bandpass', f: 900, q: 1.5 })], t, 0.07);
    },
    // the Fool: a quick shake of the jester's cap and a boing; his tune is the background (score.js)
    jingle(c, t) {
        for (let i = 0; i < 5; i++) {
            const at = t + i * 0.035;
            const f = [2794, 2349, 3136, 2637, 3322][i];
            const g = env(c, at, { a: 0.002, d: 0.1, peak: 0.12 });
            start([tone(c, at, { f, detune: (i * 17) % 30 - 15, to: g }), tone(c, at, { f: f * 1.51, to: g })], at, 0.13);
        }
        const at = t + 0.16;
        const g = env(c, at, { a: 0.004, d: 0.18, peak: 0.3 });
        start([tone(c, at, { f: 200, to: g, sweep: { f: 760, t: 0.08 } })], at, 0.22);
    },
    // the arcana: a card drawn through the air, a woosh that rises and is gone
    woosh(c, t) {
        const g = env(c, t, { a: 0.12, d: 0.4, peak: 0.55 });
        const n = noise(c, t, { to: g, filter: 'bandpass', f: 260, q: 1.1, sweep: { f: 2400, t: 0.22 } });
        start([n], t, 0.6);
        const g2 = env(c, t + 0.2, { a: 0.02, d: 0.35, peak: 0.35 });
        start([noise(c, t + 0.2, { to: g2, filter: 'bandpass', f: 2000, q: 1.4, sweep: { f: 320, t: 0.35 } })], t + 0.2, 0.45);
        const g3 = env(c, t, { a: 0.08, d: 0.45, peak: 0.2 });
        start([tone(c, t, { f: 82, to: g3, sweep: { f: 49, t: 0.5 } })], t, 0.6);
    },
    // the end of a Fool's run: a cartoon laugh at the player's expense - a
    // breathy "hee-hee-hee", tumbling into "ha-ha-ha", a wobbling "haaaw" and a snort
    laugh(c, t0) {
        const t = t0 + 0.25; // after the last card's buzz
        // a voiced syllable: a buzzing saw shaped by two vowel formants, with an "h" of breath before it
        const syllable = (at, f, dur, [f1, f2], { vib = 0, fall = 0.82, peak = 1.5 } = {}) => {
            const h = env(c, at, { a: 0.006, d: 0.035, peak: 0.12 * peak });
            start([noise(c, at, { to: h, filter: 'bandpass', f: 1700, q: 0.9 })], at, 0.06);
            const v = at + 0.025;
            const g = env(c, v, { a: 0.012, d: dur, peak: 0.9 * peak });
            const o = c.createOscillator(); o.type = 'sawtooth';
            o.frequency.setValueAtTime(f * 1.06, v); o.frequency.exponentialRampToValueAtTime(f * fall, v + dur);
            const nodes = [o];
            if (vib) {
                const lfo = c.createOscillator(); lfo.frequency.value = vib;
                const depth = c.createGain(); depth.gain.value = f * 0.07;
                lfo.connect(depth); depth.connect(o.frequency); nodes.push(lfo);
            }
            for (const [ff, q, gain] of [[f1, 5, 1], [f2, 7, 0.6]]) {
                const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = ff; bp.Q.value = q;
                const lv = c.createGain(); lv.gain.value = gain;
                o.connect(bp); bp.connect(lv); lv.connect(g);
            }
            start(nodes, v, dur + 0.06);
        };
        const EE = [320, 2300], AH = [820, 1250], AW = [620, 950];
        const beats = [[0, 640, EE], [0.12, 660, EE], [0.24, 620, EE], [0.4, 520, AH], [0.52, 480, AH], [0.64, 440, AH], [0.76, 400, AH]];
        for (const [dt, f, vowel] of beats) syllable(t + dt, f, 0.075, vowel);
        syllable(t + 0.92, 380, 0.5, AW, { vib: 8, fall: 0.48, peak: 1.7 }); // the "haaaw", wobbling down
        // the snort: a short, rattling honk through the nose
        const sn = t + 1.5;
        const g = env(c, sn, { a: 0.01, d: 0.16, peak: 0.8 });
        const rattle = c.createGain(); rattle.gain.value = 0; rattle.connect(g);
        const am = c.createOscillator(); am.type = 'square'; am.frequency.value = 34;
        const amDepth = c.createGain(); amDepth.gain.value = 0.5; am.connect(amDepth); amDepth.connect(rattle.gain);
        const bias = c.createConstantSource ? c.createConstantSource() : null;
        if (bias) { bias.offset.value = 0.5; bias.connect(rattle.gain); }
        const nz = noise(c, sn, { to: rattle, filter: 'bandpass', f: 380, q: 3.5, sweep: { f: 260, t: 0.18 } });
        start([nz, am, ...(bias ? [bias] : [])], sn, 0.22);
    },
    // the match is on: a low bell struck twice
    begin(c, t) {
        for (const dt of [0, 0.42]) {
            for (const [f, det, peak, d] of [[98, 0, 0.5, 1.1], [147, -8, 0.2, 0.8], [294, 11, 0.08, 0.6]]) {
                const g = env(c, t + dt, { a: 0.004, d, peak });
                start([tone(c, t + dt, { f, detune: det, to: g })], t + dt, d + 0.1);
            }
        }
    },
};

// Play one by name. Silent if sound is off, unsupported, or not yet unlocked.
export function play(name) {
    if (!soundOn()) return;
    const c = graph();
    if (!c || c.state !== 'running' || !SFX[name]) return;
    SFX[name](c, c.currentTime + 0.001);
}

// For checking: render one sound offline and report its peak and length.
export async function renderPeak(name, seconds = 2) {
    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OC || !SFX[name]) return null;
    const oc = new OC(1, 44100 * seconds, 44100);
    const saveCtx = ctx, saveMaster = master, saveNoise = noiseBuf;
    ctx = oc; master = oc.createGain(); master.gain.value = MASTER; master.connect(oc.destination);
    noiseBuf = oc.createBuffer(1, 44100 * 2, 44100); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    SFX[name](oc, 0.01);
    const buf = await oc.startRendering();
    ctx = saveCtx; master = saveMaster; noiseBuf = saveNoise;
    const ch = buf.getChannelData(0); let peak = 0, last = 0;
    for (let i = 0; i < ch.length; i++) { const v = Math.abs(ch[i]); if (v > peak) peak = v; if (v > 0.003) last = i; }
    return { name, peak: +peak.toFixed(3), lengthMs: Math.round((last / 44100) * 1000) };
}
