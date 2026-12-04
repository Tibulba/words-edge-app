import { audioGraph, soundOn } from './sfx';
import { asset } from './base';

/*
 * The room's music: "Occult Chant Ambience" by Alex_Jauk, from Pixabay
 * (Pixabay Content License - free to use in the game, no attribution owed;
 * it must not be redistributed on its own, and shipped inside the app it is
 * not). Fifty-five seconds, looped with a crossfade at the seam so the loop
 * never shows, low under the effects, lower still during a run or a duel.
 *
 * It shares the effects' context and master bus, so the Sound toggle and the
 * gesture unlock cover it too. Start it after the room's light has reached
 * the walls; it eases in over FADE_IN.
 */
const SRC = asset('/assets/audio/occult-chant.mp3');
// The file is normalised to -20 LUFS (peaks at -1.5 dB); through the 0.22
// master these levels put it around -34 dBFS, under the effects' peaks.
const LEVEL = 1.0;         // of the master bus
const DUCKED = 0.35;       // during a run or a duel
const CROSSFADE = 2.5;     // seconds of overlap at the loop seam
const FADE_IN = 9;         // seconds: the room comes up slowly, out of silence

let buffer = null;
let loading = null;
// Each start gets its own bus and its own passes, and a stop tears them down
// once faded. (Sharing one bus let a stopped pass, still running silent under
// it, come back up with the next start: two chants out of step.)
let live = null;           // { bus, sources, timer }
let starting = false;
let want = false;          // the page asked for the chant last; a stop clears it
let level = LEVEL;

async function load(ctx) {
    if (buffer) return buffer;
    if (!loading) {
        loading = fetch(SRC).then((r) => r.arrayBuffer()).then((ab) => ctx.decodeAudioData(ab)).then((b) => { buffer = b; return b; }).catch(() => null);
    }
    return loading;
}

// One pass of the track, from `at`, into the bus with a fade at each end.
function pass(ctx, s, at) {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const g = ctx.createGain();
    const d = buffer.duration;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(1, at + CROSSFADE);
    g.gain.setValueAtTime(1, at + d - CROSSFADE);
    g.gain.linearRampToValueAtTime(0, at + d);
    src.connect(g); g.connect(s.bus);
    src.start(at); src.stop(at + d + 0.05);
    s.sources.push(src);
    src.onended = () => { s.sources = s.sources.filter((x) => x !== src); };
    return at + d - CROSSFADE; // when the next pass should begin
}

function schedule(ctx, s, at) {
    const next = pass(ctx, s, at);
    // queue the next pass well before this one starts to fade: an unfocused
    // tab's timers can run late, and the seam must not wait on one
    const ms = Math.max(50, (next - ctx.currentTime - 10) * 1000);
    s.timer = setTimeout(() => { if (live === s) schedule(ctx, s, next); }, ms);
}

// An ease-in: silence, a slow swell, then settling on the level (smootherstep,
// so the first seconds are a breath rather than a step). Drawn as short linear
// ramps, not a value curve: a stop or a duck mid-swell must be able to cancel it.
function easeIn(param, ctx, to, seconds) {
    const t0 = ctx.currentTime, n = 24;
    param.setValueAtTime(0, t0);
    for (let i = 1; i <= n; i++) { const x = i / n; param.linearRampToValueAtTime(to * x * x * x * (x * (6 * x - 15) + 10), t0 + x * seconds); }
}

/*
 * Start the chant. Only the gate calls this the first time (Enter, the button
 * or the key): that one press is the gesture browsers need, and it is the
 * moment the room is meant to begin, the same for every player.
 */
/* Fetch and decode the track now, without playing it, so Enter on the gate starts it at once. */
export function preloadMusic() { const g = audioGraph(); if (g) load(g.ctx); }

export async function startMusic() {
    want = true;
    if (!soundOn() || live || starting) return;
    const g = audioGraph();
    if (!g) return;
    const { ctx, master } = g;
    starting = true;
    try {
        const b = await load(ctx);
        // resume is asynchronous: wait for it rather than bail while it is pending
        if (ctx.state !== 'running') { try { await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 400))]); } catch { /* locked until a gesture */ } }
        // a stop while this was loading wins: the player has already moved on
        if (!b || live || !want || !soundOn() || ctx.state !== 'running') return;
        begin(ctx, master);
    } finally { starting = false; }
}

function begin(ctx, master) {
    const bus = ctx.createGain();
    bus.gain.value = 0;
    bus.connect(master);
    live = { bus, sources: [], timer: 0 };
    easeIn(bus.gain, ctx, level, FADE_IN);
    schedule(ctx, live, ctx.currentTime + 0.05);
}

export function stopMusic(fade = 1.2) {
    want = false;
    const s = live;
    if (!s) return;
    live = null;
    clearTimeout(s.timer);
    const g = audioGraph();
    if (!g) return;
    const t = g.ctx.currentTime;
    s.bus.gain.cancelScheduledValues(t);
    s.bus.gain.setValueAtTime(s.bus.gain.value, t);
    s.bus.gain.linearRampToValueAtTime(0, t + fade);
    setTimeout(() => { s.sources.forEach((x) => { try { x.stop(); } catch { /* already */ } }); s.bus.disconnect(); }, (fade + 0.2) * 1000);
}

// Lower under a run or a duel, back up on the home screen.
export function duckMusic(on) {
    level = on ? DUCKED : LEVEL;
    const g = audioGraph();
    if (!g || !live) return;
    const t = g.ctx.currentTime;
    live.bus.gain.cancelScheduledValues(t);
    live.bus.gain.setValueAtTime(live.bus.gain.value, t);
    live.bus.gain.linearRampToValueAtTime(level, t + 1.5);
}

export const musicPlaying = () => !!live;
