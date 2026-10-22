import { audioGraph, soundOn } from './sfx';

/*
 * The room's music: "Occult Chant Ambience" by Alex_Jauk, from Pixabay
 * (Pixabay Content License - free to use in the game, no attribution owed;
 * it must not be redistributed on its own, and shipped inside the app it is
 * not). Fifty-five seconds, looped with a crossfade at the seam so the loop
 * never shows, low under the effects, lower still during a run or a duel.
 *
 * It shares the effects' context and master bus, so the Sound toggle and the
 * gesture unlock cover it too. Start it after the room's light has reached
 * the walls; it fades in over FADE_IN.
 */
const SRC = '/assets/audio/occult-chant.mp3';
// The file is normalised to -20 LUFS (peaks at -1.5 dB); through the 0.22
// master these levels put it around -34 dBFS, under the effects' peaks.
const LEVEL = 1.0;         // of the master bus
const DUCKED = 0.35;       // during a run or a duel
const CROSSFADE = 2.5;     // seconds of overlap at the loop seam
const FADE_IN = 3;         // seconds

let buffer = null;
let loading = null;
let bus = null;            // the music's own gain, into the master
let timer = 0;             // the scheduler
let playing = false;
let starting = false;
let level = LEVEL;

async function load(ctx) {
    if (buffer) return buffer;
    if (!loading) {
        loading = fetch(SRC).then((r) => r.arrayBuffer()).then((ab) => ctx.decodeAudioData(ab)).then((b) => { buffer = b; return b; }).catch(() => null);
    }
    return loading;
}

// One pass of the track, from `at`, into the bus with a fade at each end.
function pass(ctx, at) {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const g = ctx.createGain();
    const d = buffer.duration;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(1, at + CROSSFADE);
    g.gain.setValueAtTime(1, at + d - CROSSFADE);
    g.gain.linearRampToValueAtTime(0, at + d);
    src.connect(g); g.connect(bus);
    src.start(at); src.stop(at + d + 0.05);
    return at + d - CROSSFADE; // when the next pass should begin
}

function schedule(ctx, at) {
    const next = pass(ctx, at);
    // queue the next pass well before this one starts to fade: an unfocused
    // tab's timers can run late, and the seam must not wait on one
    const ms = Math.max(50, (next - ctx.currentTime - 10) * 1000);
    timer = setTimeout(() => { if (playing) schedule(ctx, next); }, ms);
}

/*
 * Start the chant. Only the gate calls this the first time (Enter, the button
 * or the key): that one press is the gesture browsers need, and it is the
 * moment the room is meant to begin, the same for every player.
 */
/* Fetch and decode the track now, without playing it, so Enter on the gate starts it at once. */
export function preloadMusic() { const g = audioGraph(); if (g) load(g.ctx); }

export async function startMusic() {
    if (!soundOn() || playing || starting) return;
    const g = audioGraph();
    if (!g) return;
    const { ctx, master } = g;
    starting = true;
    try {
        const b = await load(ctx);
        // resume is asynchronous: wait for it rather than bail while it is pending
        if (ctx.state !== 'running') { try { await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 400))]); } catch { /* locked until a gesture */ } }
        if (!b || playing || !soundOn() || ctx.state !== 'running') return;
        begin(ctx, master);
    } finally { starting = false; }
}

function begin(ctx, master) {
    if (!bus) { bus = ctx.createGain(); bus.connect(master); }
    bus.gain.cancelScheduledValues(ctx.currentTime);
    bus.gain.setValueAtTime(0, ctx.currentTime);
    bus.gain.linearRampToValueAtTime(level, ctx.currentTime + FADE_IN);
    playing = true;
    schedule(ctx, ctx.currentTime + 0.05);
}

export function stopMusic(fade = 1.2) {
    if (!playing) return;
    playing = false;
    clearTimeout(timer);
    const g = audioGraph();
    if (g && bus) {
        const t = g.ctx.currentTime;
        bus.gain.cancelScheduledValues(t);
        bus.gain.setValueAtTime(bus.gain.value, t);
        bus.gain.linearRampToValueAtTime(0, t + fade);
    }
    // the passes already started fade with the bus and stop on their own
}

// Lower under a run or a duel, back up on the home screen.
export function duckMusic(on) {
    level = on ? DUCKED : LEVEL;
    const g = audioGraph();
    if (!g || !bus || !playing) return;
    const t = g.ctx.currentTime;
    bus.gain.cancelScheduledValues(t);
    bus.gain.setValueAtTime(bus.gain.value, t);
    bus.gain.linearRampToValueAtTime(level, t + 1.5);
}

export const musicPlaying = () => playing;
