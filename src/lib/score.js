import { audioGraph, soundOn } from './sfx';

/*
 * The score for a run (and a duel): an occult soundtrack made in the browser
 * that grows with the player. Six layers share one bus; `setIntensity(x)`,
 * 0 to 1, brings them in one after another, and the tempo of the ritual rises
 * with it - a still room at the first card, a rite in full cry by the third
 * rule.
 *
 *   0  the drone     low detuned saws and a sub, a slow filter breathing (always)
 *   1  the heart     a double thump on every beat
 *   2  the bell      a far-off toll every two bars, walking a dark scale
 *   3  the drums     a ritual tom pattern on the eighths
 *   4  the choir     a diminished chord through vowel formants, swelling
 *   5  the tension   two high tones a semitone apart, trembling
 *
 * The title screen keeps its chant (music.js); the two never play together.
 * Both obey the Sound toggle through the shared master bus.
 */
const LEVEL = 0.9;
const THRESH = [0, 0.1, 0.28, 0.48, 0.66, 0.84];
const PEAK = [0.5, 0.85, 0.45, 0.6, 0.3, 0.16];
const BELL = [110, 116.54, 103.83, 98, 110, 130.81, 116.54, 82.41];

let run = null;      // the playing score: { ctx, bus, layers, nodes, timer, next, step }
let intensity = 0;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
function level(i, x) {
    if (x < THRESH[i]) return 0;
    return PEAK[i] * Math.min(1, (x - THRESH[i]) / 0.14 + 0.35);
}

function noiseBuffer(ctx) {
    const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
}

// a struck sound: one oscillator into an envelope, into a layer
function strike(ctx, to, t, { type = 'sine', f, sweep = null, a = 0.004, d = 0.4, peak = 1, detune = 0 }) {
    const o = ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune;
    if (sweep) o.frequency.exponentialRampToValueAtTime(sweep, t + d);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    o.connect(g); g.connect(to);
    o.start(t); o.stop(t + a + d + 0.05);
}

function build(ctx, master) {
    const bus = ctx.createGain();
    bus.gain.value = 0;
    bus.connect(master);
    const layers = THRESH.map(() => { const g = ctx.createGain(); g.gain.value = 0; g.connect(bus); return g; });
    const nodes = [];
    const keep = (n) => { nodes.push(n); return n; };

    // 0 - the drone
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; lp.Q.value = 3; lp.connect(layers[0]);
    for (const [type, f, det, g] of [['sawtooth', 55, -7, 0.18], ['sawtooth', 55, 6, 0.18], ['sine', 82.41, 0, 0.25], ['sine', 27.5, 0, 0.5]]) {
        const o = keep(ctx.createOscillator()); o.type = type; o.frequency.value = f; o.detune.value = det;
        const og = ctx.createGain(); og.gain.value = g; o.connect(og); og.connect(lp);
    }
    const breath = keep(ctx.createOscillator()); breath.frequency.value = 0.06;
    const depth = ctx.createGain(); depth.gain.value = 140; breath.connect(depth); depth.connect(lp.frequency);

    // 4 - the choir: A, C, Eb, A through two vowel formants, a slow swell
    const formA = ctx.createBiquadFilter(); formA.type = 'bandpass'; formA.frequency.value = 720; formA.Q.value = 7;
    const formB = ctx.createBiquadFilter(); formB.type = 'bandpass'; formB.frequency.value = 1150; formB.Q.value = 8;
    const swell = ctx.createGain(); swell.gain.value = 0.7;
    formA.connect(swell); formB.connect(swell); swell.connect(layers[4]);
    for (const f of [110, 130.81, 155.56, 220]) {
        for (const det of [-11, 9]) {
            const o = keep(ctx.createOscillator()); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
            const og = ctx.createGain(); og.gain.value = 0.07; o.connect(og); og.connect(formA); og.connect(formB);
        }
    }
    const swellLfo = keep(ctx.createOscillator()); swellLfo.frequency.value = 0.11;
    const swellDepth = ctx.createGain(); swellDepth.gain.value = 0.3; swellLfo.connect(swellDepth); swellDepth.connect(swell.gain);

    // 5 - the tension: a semitone apart, high, trembling
    const trem = ctx.createGain(); trem.gain.value = 0.5; trem.connect(layers[5]);
    for (const f of [880, 932.33]) { const o = keep(ctx.createOscillator()); o.frequency.value = f; o.connect(trem); }
    const tremLfo = keep(ctx.createOscillator()); tremLfo.frequency.value = 6.5;
    const tremDepth = ctx.createGain(); tremDepth.gain.value = 0.45; tremLfo.connect(tremDepth); tremDepth.connect(trem.gain);

    nodes.forEach((n) => n.start());
    return { ctx, bus, layers, nodes, noise: noiseBuffer(ctx), timer: 0, next: ctx.currentTime + 0.1, step: 0 };
}

// one eighth note of the ritual
function eighth(s, t) {
    const { ctx, layers } = s;
    const x = intensity;
    const step = s.step % 16;
    // 1 - the heart: lub-dub on each beat
    if (x >= THRESH[1] && step % 2 === 0) {
        strike(ctx, layers[1], t, { f: 58, sweep: 34, d: 0.22, peak: 0.9 });
        strike(ctx, layers[1], t + 0.17, { f: 52, sweep: 32, d: 0.2, peak: 0.55 });
    }
    // 2 - the bell: every two bars, a dark walk
    if (x >= THRESH[2] && step === 0) {
        const f = BELL[(s.step / 16 | 0) % BELL.length];
        for (const [r, det, pk, d] of [[0.5, 0, 0.5, 3], [1, 4, 0.35, 2.4], [1.2, -11, 0.2, 1.8], [1.5, 7, 0.12, 1.4], [2, -16, 0.07, 1], [2.67, 13, 0.035, 0.6]]) {
            strike(ctx, layers[2], t, { f: f * r, detune: det, d, peak: pk });
        }
    }
    // 3 - the drums: a tom pattern, busier as it climbs; a rim tick on the offbeats
    if (x >= THRESH[3]) {
        const pattern = x > 0.75 ? [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 1] : [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0];
        if (pattern[step]) strike(ctx, layers[3], t, { f: step % 4 === 0 ? 92 : 118, sweep: step % 4 === 0 ? 50 : 70, d: 0.28, peak: step % 4 === 0 ? 0.9 : 0.55 });
        if (step % 2 === 1) {
            const n = ctx.createBufferSource(); n.buffer = s.noise;
            const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 4;
            const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.18 * x, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
            n.connect(bp); bp.connect(g); g.connect(layers[3]); n.start(t); n.stop(t + 0.07);
        }
    }
    s.step += 1;
}

// ── Fool's mode: a silly little danse macabre, the same all the way through ──
// A crooked waltz in A harmonic minor: oom-pah-pah from a tuba, a kazoo on the
// tune, a woodblock on the downbeat, and the jester's cap shaken in the rests.
// Eight bars of 3/4, looped; it does not follow the run.
const FOOL_BPM = 150;
const n = (m) => 440 * Math.pow(2, (m - 69) / 12);
// [midi, eighths] per note; 0 is a rest. Six eighths a bar.
const FOOL_TUNE = [
    [69, 2], [72, 1], [76, 1], [74, 1], [72, 1],
    [71, 2], [68, 2], [64, 2],
    [69, 2], [72, 1], [76, 1], [81, 1], [80, 1],
    [81, 4], [0, 2],
    [77, 2], [76, 1], [74, 1], [72, 1], [71, 1],
    [72, 2], [69, 2], [64, 2],
    [65, 1], [68, 1], [71, 1], [74, 1], [72, 1], [71, 1],
    [69, 4], [0, 2],
];
// the chord under each bar: root for the oom, a triad for the pah-pah
const FOOL_BASS = [[45, [57, 60, 64]], [40, [56, 59, 64]], [45, [57, 60, 64]], [45, [57, 60, 64]], [38, [57, 62, 65]], [45, [57, 60, 64]], [40, [56, 59, 62]], [45, [57, 60, 64]]];
// when each tune note starts, in eighths from the top of the loop
const FOOL_STARTS = (() => { let at = 0; return FOOL_TUNE.map(([m, d]) => { const s = { at, m, d }; at += d; return s; }); })();
const FOOL_LOOP = 48; // eighths

// The tune never changes, so it is rendered once, offline, into a buffer and
// looped by the audio thread itself: nothing on the page (a re-render, the
// crystal ball, a busy moment) can make it stumble. The bars that ring past
// the end of the loop are folded back onto its start, so the seam is seamless.
let foolBuffer = null;
async function renderFools(sampleRate) {
    if (foolBuffer) return foolBuffer;
    const dt = 60 / FOOL_BPM / 2;
    const loop = FOOL_LOOP * dt, tail = 1;
    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const oc = new OC(2, Math.ceil((loop + tail) * sampleRate), sampleRate);
    const bus = oc.createGain(); bus.gain.value = 1; bus.connect(oc.destination);
    const s = { ctx: oc, bus, step: 0 };
    for (let i = 0; i < FOOL_LOOP; i++) foolEighth(s, 0.001 + i * dt);
    const out = await oc.startRendering();
    const len = Math.round(loop * sampleRate);
    const buf = new AudioBuffer({ numberOfChannels: 2, length: len, sampleRate });
    for (let ch = 0; ch < 2; ch++) {
        const src = out.getChannelData(ch), dst = buf.getChannelData(ch);
        dst.set(src.subarray(0, len));
        for (let i = len; i < src.length; i++) dst[i - len] += src[i]; // the tail, folded onto the start
    }
    foolBuffer = buf;
    return buf;
}

async function buildFools(ctx, master) {
    const buf = await renderFools(ctx.sampleRate);
    const bus = ctx.createGain(); bus.gain.value = 0; bus.connect(master);
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.connect(bus);
    src.start(ctx.currentTime + 0.05);
    return { mode: 'fools', ctx, bus, layers: [], nodes: [src], timer: 0 };
}

function kazoo(ctx, to, t, f, dur) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.32, t + 0.02);
    g.gain.setValueAtTime(0.32, t + Math.max(0.03, dur - 0.05)); g.gain.linearRampToValueAtTime(0, t + dur);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 2.2;
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 6.5;
    const depth = ctx.createGain(); depth.gain.value = f * 0.022;
    lfo.connect(depth); depth.connect(o.frequency);
    o.connect(bp); bp.connect(g); g.connect(to);
    o.start(t); lfo.start(t); o.stop(t + dur + 0.02); lfo.stop(t + dur + 0.02);
}

function foolEighth(s, t) {
    const { ctx, bus } = s;
    const step = s.step % FOOL_LOOP;
    const bar = step / 6 | 0, inBar = step % 6;
    // the tune
    const note = FOOL_STARTS.find((x) => x.at === step);
    if (note && note.m) kazoo(ctx, bus, t, n(note.m), note.d * (60 / FOOL_BPM / 2) * 0.92);
    // oom-pah-pah
    const [root, triad] = FOOL_BASS[bar];
    if (inBar === 0) {
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 3; lp.connect(bus);
        strike(ctx, lp, t, { type: 'sawtooth', f: n(root), d: 0.32, peak: 0.55 });
        strike(ctx, bus, t, { f: 1250, sweep: 900, d: 0.05, peak: 0.12 }); // the woodblock
    } else if (inBar === 2 || inBar === 4) {
        for (const m of triad) strike(ctx, bus, t, { type: 'triangle', f: n(m), d: 0.14, peak: 0.07 });
    }
    // the cap, shaken in the rests
    if (note && !note.m) {
        for (let i = 0; i < 6; i++) strike(ctx, bus, t + i * 0.045, { f: [2349, 2794, 2637, 3136, 2489, 2960][i], d: 0.14, peak: 0.05 });
    }
    s.step += 1;
}

// The rite is scheduled a second and more ahead of the audio clock, so the page
// can be busy for most of a second without the music noticing. If it falls
// behind anyway (a hidden tab, a long stall), it skips the beats it missed
// rather than firing them all at once - a late burst is what sounds like choking.
const LOOKAHEAD = 1.2;
function tick() {
    const s = run;
    if (!s || s.mode !== 'rite') return;
    const bpm = 56 + 44 * intensity;            // the rite quickens
    const dt = 60 / bpm / 2;                    // an eighth
    const now = s.ctx.currentTime;
    if (s.next < now) { const missed = Math.ceil((now - s.next) / dt); s.next += missed * dt; s.step += missed; }
    while (s.next < now + LOOKAHEAD) { eighth(s, s.next); s.next += dt; }
}

/* Start the score (after the gate; silent if sound is off or locked). `mode` is 'rite' (a run, a duel) or 'fools'. */
let starting = false;
let held = false;   // a paused run: the score waits, low
const HELD = 0.3;
const topFor = (mode) => (mode === 'fools' ? 0.85 : LEVEL) * (held ? HELD : 1);
let want = null; // the score the page asked for last; a stop clears it
export async function startScore(mode = 'rite') {
    if (run && run.mode !== mode) stopScore(0.8);
    want = mode;
    if (run || starting || !soundOn()) return;
    const g = audioGraph();
    if (!g) return;
    starting = true;
    let built = null;
    try {
        // resume is asynchronous: wait for it rather than bail while it is pending
        if (g.ctx.state !== 'running') { try { await Promise.race([g.ctx.resume(), new Promise((r) => setTimeout(r, 400))]); } catch { /* locked until a gesture */ } }
        if (g.ctx.state === 'running' && soundOn() && want === mode && !run) {
            built = mode === 'fools' ? await buildFools(g.ctx, g.master) : { mode: 'rite', ...build(g.ctx, g.master) };
        }
    } finally { starting = false; }
    // The page may have moved on while this was starting (home, or the other
    // mode): never start a score nobody asked for, start the one they did.
    if (built && (run || want !== mode || !soundOn())) { teardown(built, 0); built = null; }
    if (!built) { if (want && want !== mode && !run) startScore(want); return; }
    run = built;
    const now = g.ctx.currentTime;
    run.bus.gain.setValueAtTime(0, now);
    run.bus.gain.linearRampToValueAtTime(topFor(mode), now + (mode === 'fools' ? 1.2 : 2.5));
    run.layers.forEach((l, i) => l.gain.setValueAtTime(level(i, intensity), now));
    if (run.mode === 'rite') { run.timer = setInterval(tick, 100); tick(); }
}

function teardown(s, after) {
    setTimeout(() => { s.nodes.forEach((n) => { try { n.stop(); } catch { /* already */ } }); s.bus.disconnect(); }, after * 1000);
}

/* Fade the score out and tear it down. */
export function stopScore(fade = 1.5) {
    want = null;
    const s = run;
    if (!s) return;
    run = null;
    clearInterval(s.timer);
    const t = s.ctx.currentTime;
    s.bus.gain.cancelScheduledValues(t);
    s.bus.gain.setValueAtTime(s.bus.gain.value, t);
    s.bus.gain.linearRampToValueAtTime(0, t + fade);
    teardown(s, fade + 0.2);
}

/* Dip the score for a moment, so a sound on top of it (the fool's laugh) is heard. */
export function dipScore(seconds = 2.2, to = 0.25) {
    const s = run;
    if (!s) return;
    const t = s.ctx.currentTime, top = topFor(s.mode);
    s.bus.gain.cancelScheduledValues(t);
    s.bus.gain.setValueAtTime(s.bus.gain.value, t);
    s.bus.gain.linearRampToValueAtTime(top * to, t + 0.15);
    s.bus.gain.setValueAtTime(top * to, t + seconds);
    s.bus.gain.linearRampToValueAtTime(top, t + seconds + 1.2);
}

/* Hold the score low while a run is paused (and let it back up). */
export function holdScore(on) {
    if (held === on) return;
    held = on;
    const s = run;
    if (!s) return;
    const t = s.ctx.currentTime;
    s.bus.gain.cancelScheduledValues(t);
    s.bus.gain.setValueAtTime(s.bus.gain.value, t);
    s.bus.gain.linearRampToValueAtTime(topFor(s.mode), t + (on ? 0.4 : 1.2));
}

/* How far the player has come, 0 to 1: the layers follow over a second or two. */
export function setIntensity(x) {
    intensity = clamp01(x);
    if (!run) return;
    const t = run.ctx.currentTime;
    run.layers.forEach((l, i) => l.gain.setTargetAtTime(level(i, intensity), t, 1.2));
}

export const scorePlaying = () => !!run;
export const scoreIntensity = () => intensity;
