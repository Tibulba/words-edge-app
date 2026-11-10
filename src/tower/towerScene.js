/*
 * The Tower of Babel, as the scene of a run. Mounted behind a run and Fool's
 * mode by TowerStage.jsx when the tower flag is on (lib/flags.js), and by the
 * tower lab (tower.html), where every state of it can be called up.
 *
 * One tiny canvas in the gate eye's grain (3 CSS px to a cell; 2 on a phone,
 * see cellFor), drawn about thirty times a second. The camera is locked to the top of the tower, so the
 * player only ever sees the last few storeys and height shows through what
 * drifts past: the ground, birds, a bank of cloud, stars, the eye coming near.
 *
 *   three stones, then a gantry  the countdown before the first card
 *   the block on the hoist       the card's value: it thins and comes down as it drains;
 *                                what is being typed shows on it
 *   a block landing              a card cleared; the word is cut into the storey
 *   bricks leaving the top       the score bleeding, one tick at a time
 *   a bite out of the wall       a skip
 *   a grey, crooked storey       "I'm right"
 *   cloud, then stars            the second rule (5x), the third (25x)
 *   the omen, then lightning     the score at zero: the scene darkens round the eye, it opens
 *                                wide and slit, and after a held breath it strikes. The bolt
 *                                splits the tower: a dark crack opens at the top and runs down
 *                                through every storey, just ahead of the builder, as the
 *                                camera follows the fall. What is left standing is in two
 *   the ground                   the second stroke throws the builder off, and the fall is
 *                                quick. They do not get up: the figure is flattened, a burst of
 *                                red lands as a stain round it, loose stone comes down after,
 *                                and the sky flashes red once. The eye shuts on it.
 *
 * Fool's mode (setFool) is the same works played for laughs. The hoist carries
 * one plain block, as in a run, and the right pick is cut into it as it is
 * laid; a wrong pick knocks a bite out of the wall (it costs a skip), the hint
 * breaks half the block away. The builder is the Fool. The tower is a folly:
 * motley brick, each storey a little off the one below. The eye is happy the
 * whole time - a smiling lid, and it dances to the Fool's tune. And nothing
 * is struck down at the end (slip): the Fool slips off his plank and drops.
 * The eye stops dancing at once - wide, the smile gone, its gaze on him all
 * the way, sweating - and it throws a bolt after him. A kind one: it leaves
 * a parachute over his head. He floats down; the eye, relieved, dances on.
 *
 * The canvas fills the screen, but everything that happens - the gantry, the
 * hoist, the eye, the builder - is kept to a stage below the card
 * (setStageTop: where the card ends). Above that line there is only sky:
 * stars, birds, a passing bank of cloud. The lab lays a dark veil over that
 * sky, under the card's words, and lifts it when the run is lost, so the fall
 * is seen on the whole screen. The stage lays itself out for the height it
 * has: a full diorama on a tall screen, a strip above the phone's keyboard.
 *
 * The picture is not a gauge. A storey is a few cells whatever the multiplier,
 * so a 25x card does not whip the camera; the number in the top band tells the
 * truth, the tower tells the story.
 */
import { drawText, textWidth } from './pixelFont';
import { drawBuilder, drawCrushed, BUILDER_W } from './builders';
import { makeFinisher, shedOf } from './finishers';
import { COL, MATS, hash, wall } from '../lib/brickwork';

/*
 * A cell on the screen, in CSS px. 3 is the gate eye's grain. A phone gets 2: the works are the same number
 * of cells whatever the screen, so at 3 they left a phone with its keyboard up a strip some fifty cells
 * tall - a gantry jammed under the card, the eye squeezed against the edge. At 2 the same strip is half as
 * tall again in cells and the tower two thirds as wide, with room beside it. Whole numbers only: the ground
 * and the cloud are dithered cell by cell, and a cell that is not a whole number of screen pixels bands.
 */
export const CELL = 3;
const PHONE_W = 520; // the app's column: anything this narrow is a phone
export const cellFor = (width) => (width <= PHONE_W ? 2 : CELL);
export const OMEN = 1.4;   // seconds between a run being lost and the bolt: the held breath
const matOf = (tier, crooked) => (crooked ? MATS.ash : tier >= 25 ? MATS.glass : tier >= 5 ? MATS.stone : MATS.mud);

const BLOCK_MIN = 7;      // the thinnest storey that still takes a word
const DROP = 0.13;        // seconds a released block takes to land
const GROUND_SKY = 30;    // rows of the ground strip above the ground line
const SLIP = 0.55;         // seconds the Fool spends losing his footing
const DROP_T = 0.62;       // seconds he falls, in plain sight, before the parachute
const ZAP = 0.2;           // the last of those: the eye's bolt on its way to him
const HOLD = 0.3;          // seconds between the bolt and the builder going over: the second stroke takes him
const SPLAT = 0.55;        // seconds the ground has to itself, after a run's builder hits it, before the game is told
const STONE_FALL = 0.17;  // seconds a footing stone falls, in the countdown

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (t) => 1 - (1 - t) ** 3;
const tierIndex = (tier) => (tier >= 25 ? 2 : tier >= 5 ? 1 : 0);

const smooth = (t) => t * t * (3 - 2 * t);
function noise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const u = smooth(x - xi), v = smooth(y - yi);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y) => 0.62 * noise(x, y) + 0.38 * noise(x * 2.1 + 7.3, y * 2.1 + 3.1);
function mulberry(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function line(x0, y0, x1, y1, plot) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    for (let n = 0; n < 2000; n++) {
        plot(x0, y0);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 > -dy) { err -= dy; x0 += sx; }
        if (e2 < dx) { err += dx; y0 += sy; }
    }
}

// onFall(dur, floating): the builder is away, for `dur` seconds. onGround: a run's builder has hit the ground.
// onZap: the eye's bolt, in Fool's mode. onOver: the ending has played out (a run's, a beat after the ground).
// onRelic(name, opts): a finisher's sound (finishers.js) - what the look's own things sound like, coming down after him.
export function createTowerScene(canvas, { onOver = null, onFall = null, onZap = null, onGround = null, onRelic = null } = {}) {
    const ctx = canvas.getContext('2d');
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let W = 1, H = 1, cell = CELL, geo = null, stageTop = 0, stageTopPx = 0, builder = 'mason', fool = false;
    let stars = [], groundImg = null, hoistImgs = {};
    let raf = 0, last = 0, dead = false, held = false, nextId = 1;
    const S = { t: 0, storeys: [], parts: [], erosion: 0 };

    const blockH = (f) => BLOCK_MIN + Math.round((geo.blockMax - BLOCK_MIN) * clamp01(f));
    const hoistGap = (f) => 3 + Math.round((geo.gapMax - 3) * clamp01(f));

    // ── The model ───────────────────────────────────────────────────────────
    const rows = (st) => st.fullH - st.cut;
    function towerTop() { let z = 0; for (const st of S.storeys) z += rows(st); return z - S.erosion; }

    function addStorey(props) {
        const st = { id: nextId++, cut: 0, notches: [], word: '', tier: 1, crooked: false, door: false, bornAt: -9, dropFrom: 0, ...props };
        paint(st);
        S.storeys.push(st);
        return st;
    }
    // what the weather has eaten of the top storey becomes part of it for good
    function bake() {
        const top = S.storeys[S.storeys.length - 1];
        if (top) top.cut += Math.floor(S.erosion);
        S.erosion = 0;
    }
    function erode(n) {
        S.erosion += n;
        let top = S.storeys[S.storeys.length - 1];
        while (top && S.storeys.length > 1 && S.erosion >= rows(top) - 1) { // down to its last course, a storey goes
            S.erosion = Math.max(0, S.erosion - rows(top));
            S.storeys.pop();
            rubble(8);
            top = S.storeys[S.storeys.length - 1];
        }
        if (S.storeys.length === 1) S.erosion = Math.min(S.erosion, rows(S.storeys[0]) - 3); // the footing never quite goes
    }

    function reset() {
        nextId = 1;
        Object.assign(S, {
            storeys: [], erosion: 0, parts: [], camV: 0,
            fraction: 1, fracShown: 1, tier: 1, ti: 0, heat: 0, bleeding: false, typing: '',
            hoist: false, hoistT0: S.t, gantry: true, hop: -9, dustAt: null, thud: null, pops: [], ring: -9, intro: null,
            sweep: null, sea: 0, over: null, shake: 0, flash: 0, gore: 0, bolt: null, crack: null, finisher: null,
            eyeOpen: 0.5, blinkAt: -9, nextBlink: S.t + 2.5, worry: 0,
        });
        addStorey({ fullH: geo.foundation, tier: 1, door: true });
        S.camH = towerTop();
    }

    // ── Painting the pieces that do not change ──────────────────────────────
    function bite(g, n) {
        g.fillStyle = COL.void;
        g.fillRect(n.x, n.y, n.w, 2); g.fillRect(n.x + 1, n.y + 2, n.w - 2, 1); g.fillRect(n.x + 2, n.y + 3, Math.max(1, n.w - 5), 1);
    }
    function paint(st) {
        const { tw } = geo, h = st.fullH, m = st.motley ? MATS.motley : matOf(st.tier, st.crooked);
        const c = document.createElement('canvas'); c.width = tw; c.height = h;
        const g = c.getContext('2d');
        wall(g, tw, h, m, st.id);
        g.fillStyle = m.edge; g.fillRect(0, 0, tw, 1); g.fillRect(0, 0, 1, h); // the cornice, the lit edge
        st.wordBox = null;
        if (st.door) {
            const cx = Math.floor(tw / 2), dh = Math.min(11, h - 4);
            g.fillStyle = COL.void; g.fillRect(cx - 4, h - dh, 9, dh); g.fillRect(cx - 3, h - dh - 1, 7, 1); g.fillRect(cx - 2, h - dh - 2, 5, 1);
            g.fillStyle = m.edge; g.fillRect(cx - 5, h - dh, 1, dh); g.fillRect(cx + 5, h - dh, 1, dh);
        } else if (st.word) {
            let word = st.word.toUpperCase();
            while (textWidth(word) > tw - 8 && word.length > 1) word = word.slice(0, -1);
            const ww = textWidth(word), px = Math.floor((tw - ww) / 2), py = Math.max(1, Math.floor((h - 5) / 2));
            if (!st.crooked && st.tier < 25 && h >= 13 && px - 2 > 9) { // slit windows, where the word leaves room
                const mid = Math.floor(h / 2);
                for (const x of [5, tw - 7]) { g.fillStyle = COL.void; g.fillRect(x, mid - 2, 2, 5); g.fillStyle = m.edge; g.fillRect(x, mid - 3, 2, 1); }
            }
            g.fillStyle = m.base; g.fillRect(px - 2, py - 1, ww + 4, 7); // a smooth lintel for the word
            drawText(g, word, px, py, m.word);
            st.wordBox = { word, px, py };
        }
        for (const n of st.notches) bite(g, n);
        st.img = c;
    }
    function hoistImg(tier) {
        const key = fool ? 'motley' : tierIndex(tier);
        if (!hoistImgs[key]) {
            const w = geo.tw - 4, m = fool ? MATS.motley : matOf(tier, false);
            const c = document.createElement('canvas'); c.width = w; c.height = 24;
            const g = c.getContext('2d');
            wall(g, w, 24, m, fool ? 5 : 5 + key);
            g.fillStyle = m.edge; g.fillRect(0, 0, w, 1); g.fillRect(0, 0, 1, 24); g.fillRect(w - 1, 0, 1, 24);
            c.base = m.base;
            hoistImgs[key] = c;
        }
        return hoistImgs[key];
    }
    function paintGround() {
        const c = document.createElement('canvas'); c.width = W; c.height = GROUND_SKY + 70;
        const g = c.getContext('2d'), G0 = GROUND_SKY;
        for (let x = 0; x < W; x++) { // dunes, far off
            const h = Math.round(2 + fbm(x * 0.045, 3.3) * 10);
            g.fillStyle = COL.dusk; g.fillRect(x, G0 - h, 1, h);
        }
        // a small ziggurat on the horizon: someone tried this before
        const zx = 5;
        g.fillStyle = COL.deeper;
        g.fillRect(zx, G0 - 4, 19, 4); g.fillRect(zx + 3, G0 - 8, 13, 4); g.fillRect(zx + 6, G0 - 11, 7, 3);
        g.fillStyle = COL.deep; g.fillRect(zx, G0 - 4, 19, 1); g.fillRect(zx + 3, G0 - 8, 13, 1); g.fillRect(zx + 6, G0 - 11, 7, 1);
        // a tent and a palm by the works
        const tent = (x) => { g.fillStyle = COL.deep; for (let i = 0; i < 5; i++) g.fillRect(x - i, G0 - 5 + i, i * 2 + 1, 1); g.fillStyle = COL.void; g.fillRect(x, G0 - 2, 1, 2); };
        tent(geo.x0 - 24);
        const px = geo.x0 + geo.tw + 12;
        if (px < W - 4) {
            g.fillStyle = COL.deep; g.fillRect(px, G0 - 9, 1, 9);
            g.fillStyle = COL.blood; g.fillRect(px - 3, G0 - 10, 7, 1); g.fillRect(px - 4, G0 - 9, 2, 1); g.fillRect(px + 3, G0 - 9, 2, 1); g.fillRect(px - 1, G0 - 11, 3, 1);
        }
        g.fillStyle = COL.void; g.fillRect(0, G0, W, c.height - G0); // the earth is solid: no stars through it
        g.fillStyle = COL.deep; g.fillRect(0, G0, W, 1); // the ground line
        for (let y = G0 + 1; y < c.height; y++) {
            const d = y - G0;
            for (let x = 0; x < W; x++) {
                if (d < 3 ? ((x + y) & 1) === 0 : hash(x, y) > 0.5 + d * 0.012) { g.fillStyle = d < 3 ? COL.deeper : COL.dusk; g.fillRect(x, y, 1, 1); }
            }
        }
        groundImg = c;
    }

    // Where everything sits: the sky is the whole canvas, the works are kept below `stageTop`.
    function layout() {
        const top0 = Math.max(0, Math.min(H - 40, stageTop)), Hs = H - top0;
        const tw = Math.min(58, (W - 24) & ~1), x0 = Math.floor((W - tw) / 2), cx = x0 + tw / 2;
        let topY, hoist, blockMax, gapMax, eye, foundation;
        if (Hs < 90) { // a strip: the gantry fills it, the eye moves beside the tower
            topY = H - 18; hoist = topY - top0 - 2; foundation = 12;
            blockMax = Math.max(8, Math.min(16, hoist - 17)); gapMax = Math.max(4, hoist - 7 - blockMax);
            eye = { x: W - 16, y: top0 + Math.round((topY - top0) * 0.42), cap: 13 };
        } else { // a diorama: sky, then the gantry, then the last few storeys
            topY = H - Math.max(30, Math.min(56, Math.round(Hs * 0.34))); hoist = 46; blockMax = 20; gapMax = 18; foundation = 20;
            const sky = topY - hoist - top0;
            eye = { x: Math.round(cx), y: top0 + Math.round(sky / 2), cap: Math.max(10, Math.min(30, Math.floor(sky / 2 / 0.52) - 2)) };
        }
        geo = { tw, x0, cx, top0, topY, hoist, blockMax, gapMax, eye, foundation, beamY: topY - hoist, body: H - topY };
        const r = mulberry(7);
        stars = Array.from({ length: 84 }, (_, i) => ({ x: Math.floor(r() * W), y: r() * H, p: r() * 6.28, lvl: i < 14 ? 0 : i < 44 ? 1 : 2, hot: r() > 0.78 }));
        hoistImgs = {};
        for (const st of S.storeys) paint(st);
        paintGround();
        if (!S.over && S.storeys.length) { S.camH = towerTop(); S.camV = 0; }
    }
    function resize() {
        const r = canvas.parentElement.getBoundingClientRect();
        cell = cellFor(r.width); stageTop = Math.round(stageTopPx / cell);
        W = Math.max(60, Math.ceil(r.width / cell)); H = Math.max(40, Math.ceil(r.height / cell));
        canvas.width = W; canvas.height = H;
        canvas.style.width = `${W * cell}px`; canvas.style.height = `${H * cell}px`;
        ctx.imageSmoothingEnabled = false;
        layout();
    }

    // ── Particles ───────────────────────────────────────────────────────────
    // `floor`: a height it stops at. By default it goes there; with `stick` it stays, `sink` rows under the floor, for good.
    const part = (p) => { if (S.parts.length < 360) S.parts.push({ vx: 0, vy: 0, g: 0, w: 1, h: 1, life: 2, max: 2, fade: false, floor: null, stick: false, stuck: false, sink: 0, ...p }); };
    function brick() { // one brick off the top, thrown clear of the wall so it reads against the black
        const left = Math.random() < 0.5, edge = Math.random() < 0.75;
        const x = edge ? (left ? geo.x0 + Math.random() * 6 : geo.x0 + geo.tw - 2 - Math.random() * 6) : geo.x0 + 4 + Math.random() * (geo.tw - 8);
        const wide = Math.random() < 0.6;
        part({ x, y: geo.topY - 1, vx: (left ? -1 : 1) * (10 + Math.random() * 22), vy: -(14 + Math.random() * 26), g: 210, w: wide ? 3 : 2, h: 2, color: COL.red, life: 3, max: 3 });
    }
    function rubble(n) { for (let i = 0; i < n; i++) brick(); }
    function dust(x, y, n, spread = 1) {
        for (let i = 0; i < n; i++) part({ x: x + (Math.random() - 0.5) * 4, y: y - Math.random() * 2, vx: (Math.random() - 0.5) * 34 * spread, vy: -Math.random() * 16, g: 14, color: COL.grey, life: 0.55 + Math.random() * 0.3, max: 0.85, fade: true });
    }

    // ── What the game tells the scene ───────────────────────────────────────
    // The countdown: the footing goes down in three stones (3, 2, 1), the
    // gantry goes up on the last, and onBeat(0) is the moment to deal.
    function intro({ beat = 0.75, onBeat = null } = {}) {
        S.intro = { t0: S.t + 0.3, beat, n: -1, onBeat };
        S.hoist = false;
    }
    function deal(tier = 1) {
        if (S.over) return;
        if (tierIndex(tier) > tierIndex(S.tier)) { S.sweep = { t0: S.t + 0.3, dur: 3 }; S.ring = S.t; S.shake = Math.max(S.shake, 1.6); }
        S.tier = tier; S.fraction = 1; S.fracShown = 1; S.bleeding = false; S.typing = '';
        S.hoist = true; S.hoistT0 = Math.max(S.t, S.dustAt ?? 0) + 0.1;
    }
    function setValue(fraction) { S.fraction = clamp01(fraction); }
    function setTyping(text) { S.typing = String(text || '').toUpperCase(); }
    function hint(fraction) { // half the block breaks away
        const f = clamp01(fraction), bottom = geo.topY - hoistGap(S.fracShown);
        for (let i = 0; i < 12; i++) part({ x: geo.x0 + 3 + Math.random() * (geo.tw - 6), y: bottom - Math.random() * 6, vx: (Math.random() - 0.5) * 20, vy: -Math.random() * 10, g: 200, w: 2, h: 2, color: COL.blood, life: 2 });
        S.fraction = f; S.fracShown = f;
    }
    function bleedTick() {
        if (S.over) return;
        S.bleeding = true;
        erode(0.2);
        brick();
        if (!still && Math.floor(S.erosion * 5) % 3 === 0) S.shake = Math.max(S.shake, 1); // every few bricks the whole top shivers
    }
    // `gain`: what the word was worth, to rise off the new storey as it lands
    function land({ word = '', fraction = 1, tier = S.tier, crooked = false, instant = false, gain = 0 } = {}) {
        if (S.over) return;
        bake();
        const last = S.storeys[S.storeys.length - 1];
        // a folly: motley, and every storey a little off the one below - never the same way twice running
        const folly = fool ? { motley: true, dx: (last?.dx > 0 ? -1 : 1) * (1 + Math.floor(Math.random() * 2)) } : { crooked };
        const st = addStorey({ fullH: blockH(fraction), tier, word, ...folly });
        if (instant) return;
        st.dropFrom = hoistGap(S.fracShown); st.bornAt = S.t;
        S.dustAt = S.t + DROP; S.hop = S.t + DROP; S.thud = { h: st.fullH, gain };
        S.hoist = false; S.bleeding = false; S.typing = '';
    }
    function skip() {
        if (S.over) return;
        erode(4); bake();
        const top = S.storeys[S.storeys.length - 1];
        top.notches.push({ x: 4 + Math.floor(Math.random() * (geo.tw - 14)), y: top.cut, w: 6 });
        paint(top);
        rubble(12);
        S.shake = Math.max(S.shake, 1.4);
    }
    function strike() { // the run is lost. Nothing falls yet: the eye takes its time (OMEN), then struck()
        if (S.over) return;
        S.over = { t0: S.t, struck: false, ts: 0, again: false, started: false, landed: false, told: false, from: 0, dur: 0, t1: 0 };
        S.bleeding = false; S.sweep = null; S.intro = null; S.typing = '';
    }
    function slip() { // Fool's mode: the run is lost. Nothing breaks; he slips off, and the eye has to do something about it
        if (S.over) return;
        S.over = { t0: S.t, fool: true, struck: true, ts: S.t, dropped: false, td: 0, zapped: false, tz: 0, jit: null, started: false, landed: false, from: 0, dur: 0, t1: 0, fall: Math.max(3, Math.min(26, geo.body - 8, Math.round(S.camH) - 9)) }; // (never further than there is tower under him)
        S.bleeding = false; S.sweep = null; S.intro = null; S.typing = '';
    }
    // The Fool's ending: how far below his plank he is, on screen. He falls in plain sight (the camera
    // holds, so the eye can see him go), and once he is under the parachute the camera takes up the fall.
    function foolDrop() {
        const o = S.over;
        if (!o || !o.fool || !o.dropped || o.landed) return 0;
        if (!o.started) return Math.round(o.fall * clamp01((S.t - o.td) / DROP_T) ** 2);
        const u = clamp01((S.t - o.t1) / (o.dur * 0.45));
        return Math.round(o.fall * (1 - u * u * (3 - 2 * u)));
    }
    const foolAt = () => ({ x: geo.x0 - 13, y: geo.topY + foolDrop() }); // the middle of him, at his feet
    const builderX = () => Math.max(1, Math.min(W - BUILDER_W - 1, geo.x0 - 12)); // where the builder stands, left edge
    // The look's finisher (finishers.js): made as the fall starts, so what he carried comes down with him; landed at the crush.
    const finisherEnv = (instant = false) => ({ x: builderX(), gy: geo.topY, W, part, sound: (name, opts) => onRelic?.(name, opts), instant, at: () => ({ x: builderX(), y: geo.topY }) });
    // A run's builder hits the ground. The figure is flattened where it lands (drawWorker), and this is the rest:
    // a burst of red that lands as a stain round the body, a few bits that go further, the sky lit red, the shake -
    // and then the look's own finisher (finishers.js), a beat behind him. `instant` lays the stain without the
    // burst, and the finisher at its end, for an ending cut short.
    function crush(instant = false) {
        const o = S.over, gy = geo.topY, mx = builderX() + 4;
        o.landed = true; o.landT = instant ? S.t - 9 : S.t;
        S.camH = 0; S.camV = 0;
        if (instant || still) S.finisher = makeFinisher(builder, finisherEnv(true));
        else { S.finisher = S.finisher || makeFinisher(builder, finisherEnv()); S.finisher?.land(); }
        const stain = (vx, vy, n) => { for (let i = 0; i < n; i++) part({ x: mx + (Math.random() - 0.5) * 4, y: gy - 2, vx: (Math.random() - 0.5) * vx, vy: -Math.random() * vy, g: 240, color: Math.random() < 0.65 ? COL.red : COL.blood, life: 4, floor: gy, stick: true, sink: Math.floor(Math.random() * 3) }); };
        if (instant) {
            for (let i = 0; i < 70; i++) { const d = (Math.random() + Math.random() - 1) * 14; part({ x: mx + d, y: gy + Math.floor(Math.random() * 3), color: Math.random() < 0.65 ? COL.red : COL.blood, life: 4, stuck: true }); }
            return;
        }
        S.shake = 3.6; S.gore = 1;
        onGround?.();
        stain(80, 50, 90); stain(170, 110, 34);
        for (let i = 0; i < 7; i++) part({ x: mx, y: gy - 3, vx: (Math.random() - 0.5) * 90, vy: -(20 + Math.random() * 60), g: 260, w: 2, h: 2, color: i % 3 ? COL.bone : COL.grey, life: 4, floor: gy - 1, stick: true, sink: 0 });
        dust(mx - 8, gy, 10, 1.6); dust(mx + 8, gy, 10, 1.6);
    }
    function struck() {
        const o = S.over;
        o.struck = true; o.ts = S.t;
        S.hoist = false; S.gantry = false; S.flash = 1; S.shake = 4;
        const path = (p, q, n, jx, jy) => Array.from({ length: n + 1 }, (_, i) => ({ x: lerp(p.x, q.x, i / n) + (i && i < n ? (Math.random() - 0.5) * jx : 0), y: lerp(p.y, q.y, i / n) + (i && i < n ? (Math.random() - 0.5) * jy : 0) }));
        const a = { x: geo.eye.x, y: geo.eye.y + 3 }, b = { x: geo.cx + 3, y: geo.topY - 1 };
        const main = path(a, b, Math.max(5, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 7)), 12, 4);
        const forks = []; // off a joint of the main stroke, outward and down, dying in the air
        for (let i = 0; i < 3; i++) {
            const from = main[1 + Math.floor(Math.random() * (main.length - 2))], reach = 14 + Math.random() * 22;
            forks.push(path(from, { x: from.x + (i % 2 ? 1 : -1) * reach, y: from.y + 8 + Math.random() * 20 }, 4, 6, 4));
        }
        S.bolt = { main, forks };
        // the top storey takes it: a scar where it landed, sparks, and the gantry comes apart
        bake();
        const top = S.storeys[S.storeys.length - 1];
        top.notches.push({ x: Math.max(2, Math.floor(geo.tw / 2)), y: top.cut, w: 7 });
        paint(top);
        for (let i = 0; i < 18; i++) part({ x: b.x, y: b.y, vx: (Math.random() - 0.5) * 130, vy: -Math.random() * 90, g: 170, color: COL.bone, life: 0.3 + Math.random() * 0.3 });
        for (let i = 0; i < 26; i++) {
            const leftPole = i % 2 === 0;
            part({ x: leftPole ? geo.x0 - 3 : geo.x0 + geo.tw + 2, y: geo.beamY + Math.random() * geo.hoist, vx: (leftPole ? -1 : 1) * Math.random() * 30, vy: -Math.random() * 30, g: 190, w: 1, h: 3, color: COL.blood, life: 3 });
        }
        rubble(18);
        // The crack the bolt leaves. Masonry breaks along its joints: it runs straight down through a storey
        // and steps sideways where two storeys meet. `front` is how far down it has opened (a height);
        // it starts at the top and update() runs it down ahead of the fall.
        const xs = {};
        let x = Math.max(9, Math.min(geo.tw - 10, Math.floor(geo.tw / 2) + 3));
        for (let i = S.storeys.length - 1; i >= 0; i--) { xs[S.storeys[i].id] = x; x = Math.max(9, Math.min(geo.tw - 10, x + Math.round((Math.random() - 0.5) * 12))); }
        S.crack = { xs, front: towerTop(), at: S.storeys.length, tip: null, doneAt: null };
    }
    // The ending, cut short (a tap during it): straight to how it finishes - the builder on the ground, the tower as the ending leaves it.
    function skipEnding() {
        const o = S.over;
        if (!o || o.landed) return;
        if (!o.fool && !o.struck) struck(); // the bolt's damage, without the wait
        if (o.fool) { o.dropped = true; o.zapped = true; }
        S.bolt = null; S.flash = 0; S.gore = 0; S.shake = 0; S.parts = []; S.finisher = null;
        if (S.crack) { S.crack.front = 0; S.crack.doneAt = S.t - 9; }
        o.started = true; o.landed = true; o.told = true; o.landT = S.t - 9; S.camH = 0; S.camV = 0;
        if (!o.fool) crush(true);
        onOver?.();
    }
    function snap() { S.camH = towerTop(); S.camV = 0; S.ti = tierIndex(S.tier); S.sweep = null; S.sea = S.ti >= 1 ? 1 : 0; }

    // ── One step of time ────────────────────────────────────────────────────
    function update(dt) {
        S.t += dt;
        const t = S.t, ti = tierIndex(S.tier);
        S.fracShown += (S.fraction - S.fracShown) * Math.min(1, dt * 8);
        S.ti += (ti - S.ti) * Math.min(1, dt * 0.8);
        S.heat += ((S.bleeding ? 1 : 0) - S.heat) * Math.min(1, dt * 4);
        const seaTo = !S.over && ti >= 1 && !(S.sweep && t < S.sweep.t0 + S.sweep.dur * 0.55) ? 1 : S.over ? 0 : S.sea > 0.5 ? 1 : 0;
        S.sea += (seaTo - S.sea) * Math.min(1, dt * 1.4);
        // (lost: it stays wide for the whole fall, and shuts on the ground)
        const openTo = fool ? 1 : S.intro ? 0.06 : S.over ? (S.over.landed ? 0.06 : 1.2) : S.bleeding ? 1 : [0.5, 0.8, 1][ti];
        S.eyeOpen += (openTo - S.eyeOpen) * Math.min(1, dt * 3);
        if (t >= S.nextBlink) { S.blinkAt = t; S.nextBlink = t + 3 + Math.random() * 4.5; }
        S.shake *= Math.max(0, 1 - dt * 7);
        S.flash *= Math.max(0, 1 - dt * 7);
        S.gore *= Math.max(0, 1 - dt * 5);
        if (S.sweep && t > S.sweep.t0 + S.sweep.dur) S.sweep = null;

        const it = S.intro;
        if (it && t >= it.t0) {
            const k = Math.min(3, Math.floor((t - it.t0) / it.beat));
            while (S.intro === it && it.n < k) {
                it.n += 1;
                if (it.n < 3) { it.thud = { at: it.t0 + it.n * it.beat + STONE_FALL, i: it.n }; it.onBeat?.(3 - it.n); }
                else { S.intro = null; S.hop = t; it.onBeat?.(0); }
            }
            if (it.thud && t >= it.thud.at) { // a footing stone is down
                const h = S.storeys[0].fullH, y = geo.topY + h - Math.ceil((it.thud.i * h) / 3); // the stone's bed
                dust(geo.x0 - 1, y, 5); dust(geo.x0 + geo.tw + 1, y, 5);
                S.shake = Math.max(S.shake, 1.2);
                it.thud = null;
            }
        }

        if (S.dustAt != null && t >= S.dustAt) { // the block is down
            S.dustAt = null;
            const big = (S.thud?.h ?? 10) / 20; // a full-value block lands harder than a sliver
            dust(geo.x0 - 1, geo.topY, 6 + Math.round(8 * big), 1 + big); dust(geo.x0 + geo.tw + 1, geo.topY, 6 + Math.round(8 * big), 1 + big);
            // grit squeezed out along the seam, and the whole works jolts
            for (let i = 0; i < 4 + Math.round(8 * big); i++) part({ x: geo.x0 + Math.random() * geo.tw, y: geo.topY - 1, vx: (Math.random() - 0.5) * 40, vy: -(10 + Math.random() * 34 * (0.5 + big)), g: 190, color: Math.random() < 0.4 ? COL.bone : COL.ember, life: 0.6 });
            S.shake = Math.max(S.shake, 1.2 + 1.6 * big);
            if (S.thud?.gain) S.pops.push({ text: `+${S.thud.gain}`, t0: t });
            S.thud = null;
        }

        const o = S.over;
        S.worry += ((o && o.fool && !o.started ? 1 : 0) - S.worry) * Math.min(1, dt * (o && o.fool && !o.started ? 10 : 3)); // alarm is instant, relief takes a moment
        if (o && o.fool) { // he windmills on the plank's edge, drops - and the eye throws him a parachute
            if (!o.dropped && t - o.t0 > SLIP) { o.dropped = true; o.td = t; }
            if (o.dropped && !o.zapped && t - o.td > DROP_T - ZAP) {
                o.zapped = true; o.tz = t;
                o.jit = Array.from({ length: 7 }, (_, i) => (i === 0 || i === 6 ? [0, 0] : [(Math.random() - 0.5) * 9, (Math.random() - 0.5) * 5]));
                onZap?.();
            }
            if (o.dropped && !o.started && t - o.td > DROP_T) { // the bolt lands: a parachute, out of nothing, and a shower of sparks
                o.started = true; o.from = S.camH; o.t1 = t; o.dur = Math.max(1.8, Math.min(7, o.from / 42));
                const f = foolAt();
                for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; part({ x: f.x, y: f.y - 20, vx: Math.cos(a) * (24 + Math.random() * 30), vy: Math.sin(a) * (18 + Math.random() * 24), g: 30, color: i % 3 ? COL.bone : COL.red, life: 0.5 + Math.random() * 0.3, max: 0.8, fade: true }); }
                onFall?.(o.dur, true);
            }
        } else if (o) {
            if (!o.struck) { // the omen: the works tremble, then it comes
                if (!still && t - o.t0 > OMEN * 0.55) S.shake = Math.max(S.shake, 1);
                if (t - o.t0 >= OMEN) struck();
            }
            // it strikes twice, and the second stroke throws him off: no standing about at the top
            if (o.struck && !o.started && t - o.ts > HOLD) {
                o.started = true; o.again = true; S.flash = 0.8; o.from = S.camH; o.t1 = t; o.dur = Math.max(0.35, Math.min(3, o.from / 140)); onFall?.(o.dur, false);
                if (!still) S.finisher = makeFinisher(builder, finisherEnv()); // what he carried, knocked loose, comes down with him
            }
            if (o.landed && !o.told && t - o.landT > SPLAT) { o.told = true; onOver?.(); } // the ground has had its moment
            // loose stone comes down after him, for a moment, and lies where it lands
            if (o.landed && !still && t - o.landT > 0.1 && t - o.landT < 0.8 && Math.random() < dt * 20) part({ x: geo.x0 - 6 + Math.random() * (geo.tw + 12), y: -3, vx: (Math.random() - 0.5) * 10, vy: 90 + Math.random() * 80, g: 300, w: 2 + Math.round(Math.random()), h: 2, color: Math.random() < 0.5 ? COL.red : COL.blood, life: 3, floor: geo.topY - 1, stick: true });
        }
        const ck = S.crack;
        if (ck && o && !o.fool) {
            // it opens a storey's depth in the moment after the strike, then keeps just under the falling builder
            const to = o.landed ? 0 : o.started ? Math.max(0, S.camH - 15) : towerTop() - 16 * clamp01((t - o.ts) / HOLD);
            if (to <= 0 && ck.doneAt == null) ck.doneAt = t; // it has reached the ground: what is still alight cools
            if (to < ck.front) {
                ck.front = to;
                let z = 0, at = 0;
                for (; at < S.storeys.length - 1 && z + rows(S.storeys[at]) <= to; at++) z += rows(S.storeys[at]);
                if (at < ck.at) { // through another joint: the whole thing jolts, and bricks come out of the seam
                    ck.at = at;
                    if (!still) S.shake = Math.max(S.shake, 1.5);
                    if (ck.tip) for (let i = 0; i < 4; i++) part({ x: ck.tip.x + (Math.random() - 0.5) * 4, y: ck.tip.y, vx: (Math.random() - 0.5) * 60, vy: -Math.random() * 30, g: 210, w: 2, h: 2, color: Math.random() < 0.5 ? COL.red : COL.blood, life: 2 });
                }
            }
        }
        if (o && o.started) {
            if (!o.landed) {
                const u = clamp01((t - o.t1) / o.dur);
                // a fall: knocked off, so moving from the first frame, and faster all the way to the ground.
                // The Fool drops, then the cap opens and he comes down easy
                S.camH = o.from * (o.fool ? (1 - u) ** 1.5 : 1 - (0.3 * u + 0.7 * u * u));
                if (!still && !o.fool && o.from > 30 && Math.random() < 0.7) part({ x: Math.random() * W, y: H + 2, vy: -(160 + Math.random() * 120), w: 1, h: 4 + Math.floor(Math.random() * 5), color: COL.deeper, life: 1.5 });
                if (u >= 1) {
                    if (o.fool) { o.landed = true; o.told = true; o.landT = t; S.camH = 0; S.camV = 0; S.shake = 0; dust(geo.x0 - 8, geo.topY, 5, 0.8); onOver?.(); }
                    else crush();
                }
            }
        } else {
            const a = 110 * (towerTop() - S.camH) - 17 * S.camV; // a damped spring: a landing is a bump, not a cut
            S.camV += a * dt; S.camH += S.camV * dt;
        }

        // sand off the hoisted block: the value draining
        if (S.hoist && !S.bleeding && !o && t > S.hoistT0 + 0.3 && S.fracShown > 0.03 && Math.random() < dt * 18) {
            part({ x: geo.x0 + 4 + Math.random() * (geo.tw - 8), y: geo.topY - hoistGap(S.fracShown), vy: 12, g: 170, color: Math.random() < 0.5 ? COL.blood : COL.deep, life: 1.2, floor: geo.topY });
        }
        S.finisher?.update(dt);
        for (const p of S.parts) {
            if (p.stuck) continue;
            p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
            if (p.stick && p.floor != null && p.y >= p.floor) { p.stuck = true; p.y = p.floor + p.sink; }
        }
        S.parts = S.parts.filter((p) => p.stuck || (p.life > 0 && p.y < H + 6 && p.y > -12 && (p.floor == null || p.y < p.floor)));
    }

    // ── Drawing ─────────────────────────────────────────────────────────────
    function drawStars() {
        const t = S.t, drift = S.camH * 0.05;
        for (const s of stars) {
            const a = s.lvl === 0 ? 1 : s.lvl === 1 ? clamp01((S.ti - 0.3) * 3) : clamp01((S.ti - 1.3) * 3);
            if (a <= 0.02) continue;
            const k = Math.sin(t * 1.3 + s.p);
            ctx.globalAlpha = a;
            ctx.fillStyle = s.hot && S.ti > 1.5 && k > 0.2 ? COL.bone : k > 0 ? COL.blood : COL.deep;
            ctx.fillRect(s.x, Math.floor((s.y + drift) % H), 1, 1);
        }
        ctx.globalAlpha = 1;
    }

    // The eye from the gate, come to watch: shut through the countdown, small
    // and heavy-lidded at first, wider and nearer with each rule, wide open
    // when the tower bleeds.
    // In Fool's mode it is having a lovely time, start to finish: the lower lid
    // comes up into a smile, and it dances to the Fool's tune (150 to the
    // minute) - a bounce every two beats, a sway, a tilt of the head, and now
    // and then it creases right up, laughing.
    function drawEye() {
        const t = S.t, om = omen(), happy = fool, o = S.over;
        // (when he falls: the dancing stops dead, the smile drops, and it does not take its gaze off him)
        const worry = happy ? S.worry : 0, dance = happy && !still ? 1 - worry : 0;
        const zapping = !!(o && o.fool && o.zapped && t - o.tz < ZAP + 0.1);
        const beat = t * (150 / 60) * Math.PI;
        const cx = geo.eye.x + Math.round(Math.sin(beat / 2) * 3 * dance + (worry > 0.5 && !still ? Math.sin(t * 40) * 0.7 : 0)), cy = geo.eye.y - Math.round(Math.abs(Math.sin(beat / 2)) * 3 * dance);
        const tilt = lerp(Math.sin(beat / 4) * 0.22 * dance, -0.16, worry), laugh = dance * Math.max(0, Math.sin(beat / 4 + 1)) ** 8;
        const rx = eyeRx() * (1 + 0.12 * om);
        const ryFull = rx * 0.52;
        let open = S.eyeOpen * (1 + 0.2 * worry);
        const b = (t - S.blinkAt) / 0.28;
        if (b >= 0 && b < 1 && worry < 0.3) open *= b < 0.4 ? 1 - (b / 0.4) * 0.94 : 0.06 + ((b - 0.4) / 0.6) * 0.94;
        const ry = Math.max(0.6, ryFull * open);
        const hot = happy || S.ti > 0.5 || S.heat > 0.3 || om > 0;
        const ri = ryFull * 0.78;
        // it looks at the works; a little wander so it is alive
        // (in the omen it stops wandering and fixes on the top of the tower)
        const him = foolAt();
        const gx = happy ? lerp(Math.sin(beat / 2) * 0.4, Math.max(-0.95, Math.min(0.95, (him.x - cx) / (rx * 2.2))), worry) : om ? Math.max(-0.6, Math.min(0.6, (geo.cx - cx) / (W * 0.4))) : Math.max(-0.5, Math.min(0.5, (geo.x0 - 8 - cx) / (W * 0.6))) + Math.sin(t * 0.31) * 0.12;
        const gy = happy ? lerp(-0.7, Math.max(-0.9, Math.min(0.95, (him.y - 10 - cy) / (ryFull * 4))), worry) : om ? 0.8 : 0.5 + Math.cos(t * 0.23) * 0.1; // (happy: looking up, over the smile)
        const icx = cx + gx * rx * 0.5, icy = cy + gy * ryFull * 0.4;
        const dil = happy ? lerp(0.5, 0.3, worry) : om ? 0.6 : S.heat > 0.3 ? 0.28 : 0.44 + 0.07 * Math.sin(t * 0.9);
        const slit = om ? 1 + 2.2 * om : 1; // the pupil narrows to a slit
        const inside = (x, y) => {
            const u = (x - cx) / rx, v = (y - cy) / ry + tilt * u, a = 1 - u * u;
            if (!(Math.abs(u) < 1 && Math.abs(v) < a)) return false;
            return !happy || v < lerp(lerp(0.62 - 0.56 * a, 0.12 - 0.78 * a, laugh), 2, worry); // the smile: the lower lid, pushed up from underneath (and dropped, in alarm)
        };
        const reach = Math.ceil(ryFull + 1 + Math.abs(tilt) * rx);
        const x0 = Math.floor(cx - rx - 1), x1 = Math.ceil(cx + rx + 1), y0 = Math.floor(cy - reach), y1 = Math.ceil(cy + reach);
        const glintX = Math.round(icx - dil * ri * 0.6), glintY = Math.round(icy - dil * ri * 0.65);
        for (let y = y0; y <= y1; y++) {
            for (let x = x0; x <= x1; x++) {
                let c = null;
                if (inside(x, y)) {
                    const dx = x - icx, dy = y - icy, r = Math.hypot(dx, dy) / ri;
                    if (Math.hypot(dx * slit, dy) / ri < dil) c = COL.void;
                    else if (r < 1) {
                        const f = fbm(Math.atan2(dy, dx) * 1.5 + t * 0.2 + r * 1.6, r * 3.1 - t * 0.3) * 0.8 + (1 - r) * 0.4;
                        c = om > 0.4 ? (f < 0.45 ? COL.blood : f < 0.66 ? COL.red : COL.bone) : f < 0.42 ? COL.deeper : f < 0.56 ? COL.deep : f < 0.72 || !hot ? COL.blood : COL.red;
                        if (r > 0.88 || (zapping && r > 0.55)) c = om > 0.6 || zapping ? COL.bone : hot ? COL.red : COL.blood; else if (!om && r < dil + 0.1) c = COL.blood;
                    } else c = fbm(x * 0.09 + t * 0.04, y * 0.13) > 0.62 ? COL.deeper : COL.void;
                    if (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)) c = hot ? COL.red : COL.blood;
                    else if (open > 0.5 && ((x === glintX && y === glintY) || (happy && worry < 0.5 && x === glintX + 3 && y === glintY + 1))) c = COL.bone; // (happy: a second glint, a twinkle)
                } else if (inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1)) c = COL.deeper;
                if (c) { ctx.fillStyle = c; ctx.fillRect(x, y, 1, 1); }
            }
        }
        ctx.globalAlpha = 1;
        if (worry > 0.5) { // a bead of sweat, running down beside it
            const sx = Math.round(cx + rx * 0.82), sy = Math.round(cy - ryFull - 2 + ((t * 7) % 6));
            ctx.fillStyle = COL.bone;
            ctx.fillRect(sx, sy, 1, 2); ctx.fillRect(sx - 1, sy + 2, 3, 1); ctx.fillRect(sx, sy + 3, 1, 1);
        }
    }
    // The eye's bolt in Fool's mode: thin, quick and kind. From its lid to the air over his head, where the parachute will be.
    function drawZap() {
        const o = S.over;
        if (!o || !o.fool || !o.zapped) return;
        const e = S.t - o.tz;
        if (e > ZAP + 0.14 || (e > 0.07 && e < 0.1)) return;
        const him = foolAt(), r = eyeRx();
        const a = { x: geo.eye.x - r * 0.45, y: geo.eye.y + r * 0.3 }, b = { x: him.x, y: him.y - 20 };
        const pts = o.jit.map(([dx, dy], i) => ({ x: lerp(a.x, b.x, i / 6) + dx, y: lerp(a.y, b.y, i / 6) + dy }));
        if (e > ZAP) ctx.globalAlpha = 1 - (e - ZAP) / 0.14;
        for (const [ink, wide] of [[COL.ember, 1], [COL.bone, 0]]) {
            ctx.fillStyle = ink;
            for (let i = 0; i < pts.length - 1; i++) line(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y, (x, y) => ctx.fillRect(x - wide, y - wide, 1 + wide * 2, 1 + wide * 2));
        }
        ctx.globalAlpha = 1;
    }
    const eyeRx = () => Math.min(geo.eye.cap, S.ti <= 1 ? lerp(12, 20, S.ti) : lerp(20, 30, S.ti - 1));
    // How far into the omen: 0 when there is none, rising to 1 at the strike and held through it.
    function omen() {
        const o = S.over;
        if (!o || o.fool || (o.struck && S.t - o.ts > 0.9)) return 0;
        return o.struck ? 1 : clamp01((S.t - o.t0) / OMEN) ** 1.5;
    }
    // The omen, over the scene: everything goes dark but the eye, a red breath spreads from it, and it begins to arc.
    function drawOmen(om) {
        ctx.globalAlpha = 0.55 * om; ctx.fillStyle = COL.void; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
        const cx = geo.eye.x, cy = geo.eye.y, rx = eyeRx() * (1.3 + 1.7 * om), ry = rx * 0.62;
        for (let y = Math.max(0, Math.floor(cy - ry)); y <= Math.min(H - 1, cy + ry); y++) {
            for (let x = Math.max(0, Math.floor(cx - rx)); x <= Math.min(W - 1, cx + rx); x++) {
                const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
                if (d >= 1 || ((x + y) & 1)) continue;
                ctx.fillStyle = d < 0.3 ? COL.blood : d < 0.6 ? COL.deep : COL.deeper;
                ctx.fillRect(x, y, 1, 1);
            }
        }
        drawEye();
        if (still || om < 0.3 || S.over.struck) return;
        ctx.fillStyle = COL.bone; // arcs off the lids, more of them as it nears
        for (let i = 0; i < 3; i++) {
            if (Math.random() > om * 0.7) continue;
            const a = Math.random() * Math.PI * 2, r0 = eyeRx() * 1.05, r1 = r0 + 4 + Math.random() * 9 * om;
            const mx = cx + Math.cos(a) * (r0 + r1) / 2 + (Math.random() - 0.5) * 5, my = cy + Math.sin(a) * (r0 + r1) * 0.26 + (Math.random() - 0.5) * 4;
            const plot = (x, y) => ctx.fillRect(x, y, 1, 1);
            line(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.52, mx, my, plot);
            line(mx, my, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.52, plot);
        }
    }

    function drawBirds() {
        const a = clamp01(1 - S.ti * 2.5);
        if (a <= 0.02 || S.over) return;
        ctx.globalAlpha = a; ctx.fillStyle = COL.blood;
        for (let i = 0; i < 3; i++) {
            const base = geo.top0 + (geo.topY - geo.top0) * (0.16 + i * 0.09);
            const x = Math.floor(((i * 53 + S.t * (5 + i * 2)) % (W + 16)) - 8), y = Math.floor(base + Math.sin(S.t * 0.8 + i) * 2);
            if (Math.floor(S.t * 4 + i) % 2) { ctx.fillRect(x, y, 1, 1); ctx.fillRect(x + 1, y + 1, 1, 1); ctx.fillRect(x + 2, y, 1, 1); } else ctx.fillRect(x, y + 1, 3, 1);
        }
        ctx.globalAlpha = 1;
    }

    // Cloud: a noise field cut at two levels, the thin edge dithered.
    function cloud(yFrom, yTo, density, front) {
        const t = S.t;
        for (let y = Math.max(0, Math.floor(yFrom)); y < Math.min(H, yTo); y++) {
            for (let x = 0; x < W; x++) {
                const v = density(x, y, t);
                if (v < 0.68) continue;
                if (front) { // in front of the tower: dithered, so the wall shows through
                    if (v > 0.86) ctx.fillStyle = COL.dusk; else if ((x + y) & 1) ctx.fillStyle = v > 0.76 ? COL.deeper : COL.dusk; else continue;
                } else if (v > 0.77) ctx.fillStyle = COL.dusk; else if (v > 0.74) ctx.fillStyle = COL.deeper; else if ((x + y) & 1) ctx.fillStyle = COL.dusk; else continue;
                ctx.fillRect(x, y, 1, 1);
            }
        }
    }
    function drawSea() { // above the clouds: a floor of them, below the top
        if (S.sea < 0.02) return;
        const y0 = geo.topY + Math.min(22, Math.round(geo.body * 0.45)) + Math.round(8 * clamp01(S.ti - 1));
        ctx.globalAlpha = S.sea * (1 - 0.4 * clamp01(S.ti - 1));
        cloud(y0 - 12, H, (x, y, t) => fbm(x * 0.04 + t * 0.05, y * 0.11 + 5) * 0.7 + clamp01((y - y0 + 12) / 24) * 0.55);
        ctx.globalAlpha = 1;
    }
    function drawSweep() { // a bank of cloud the tower climbs through, at each new rule
        if (!S.sweep) return;
        const u = (S.t - S.sweep.t0) / S.sweep.dur;
        if (u < 0 || u > 1) return;
        const band = Math.min(96, Math.round(H * 0.8)), y0 = lerp(-band, H + 4, u);
        cloud(y0, y0 + band, (x, y, t) => fbm(x * 0.035 + t * 0.25 + 9, (y - y0) * 0.07) * 0.7 + Math.sin(Math.PI * clamp01((y - y0) / band)) * 0.5, true);
    }

    function drawTower(Y) {
        const t = S.t, n = S.storeys.length, it = S.intro, ck = S.crack;
        let z = 0;
        if (ck) ck.tip = null;
        for (let i = 0; i < n; i++) {
            const st = S.storeys[i], top = i === n - 1;
            const er = top ? Math.floor(S.erosion) : 0;
            const src = st.cut + er, h = st.fullH - src;
            let sy = Y(z + h);
            const age = t - st.bornAt;
            if (st.dropFrom && age < DROP) sy -= Math.round(st.dropFrom * (1 - (age / DROP) ** 2));
            z += rows(st);
            if (h <= 0 || sy >= H || sy + h <= 0) continue;
            const dx = geo.x0 + (st.dx || 0) + (st.crooked ? 2 : 0);
            if (it && i === 0) { // the countdown: the footing comes down in three stones
                for (let k = 0; k < 3; k++) {
                    const a = t - (it.t0 + k * it.beat);
                    if (a < 0) continue;
                    const r1 = h - Math.ceil((k * h) / 3), r0 = h - Math.ceil(((k + 1) * h) / 3);
                    const off = !still && a < STONE_FALL ? Math.round(30 * (1 - (a / STONE_FALL) ** 2)) : 0;
                    ctx.drawImage(st.img, 0, r0, geo.tw, r1 - r0, dx, sy + r0 - off, geo.tw, r1 - r0);
                }
            } else if (top && S.erosion > 0.05) { // a crumbling top: every other column a different height
                const step = Math.floor(S.erosion * 2);
                for (let x = 0; x < geo.tw; x += 2) {
                    const rag = Math.min(h - 1, Math.floor(hash(st.id * 7 + step, x) * 3));
                    ctx.drawImage(st.img, x, src + rag, 2, h - rag, dx + x, sy + rag, 2, h - rag);
                }
            } else if (ck && z - rows(st) + h > ck.front) { // the crack has reached this storey: its two halves part, down to where it has opened
                const zTop = z - rows(st) + h, cx = ck.xs[st.id] ?? Math.floor(geo.tw / 2), open = Math.min(h, Math.ceil(zTop - ck.front));
                ctx.drawImage(st.img, 0, src, cx, open, dx - 1, sy, cx, open);
                ctx.drawImage(st.img, cx, src, geo.tw - cx, open, dx + cx + 1, sy, geo.tw - cx, open);
                if (open < h) ctx.drawImage(st.img, 0, src + open, geo.tw, h - open, dx, sy + open, geo.tw, h - open);
                // where it steps sideways to meet the crack in the storey above: the joint between them, opened
                const above = S.storeys[i + 1], ax = above ? ck.xs[above.id] + (above.dx || 0) - (st.dx || 0) : cx;
                ctx.fillStyle = COL.void; ctx.fillRect(dx + Math.min(cx, ax) - 1, sy, Math.abs(ax - cx) + 2, 1);
                // The crack itself is only darkness: the gap between the halves. Where it has just opened its
                // two edges are faintly red for a moment, and that is all - no bright line, nothing leading it.
                ctx.fillStyle = COL.ember;
                for (let r = 0; r < open; r++) {
                    const heat = (1 - (zTop - r - ck.front) / 18) * (ck.doneAt == null ? 1 : 1 - (t - ck.doneAt) / 1.4);
                    if (heat <= 0) continue;
                    ctx.globalAlpha = heat * 0.7;
                    ctx.fillRect(dx + cx - 2, sy + r, 1, 1); ctx.fillRect(dx + cx + 1, sy + r, 1, 1);
                }
                ctx.globalAlpha = 1;
                if (open < h || i === 0) ck.tip = { x: dx + cx, y: sy + open };
            } else ctx.drawImage(st.img, 0, src, geo.tw, h, dx, sy, geo.tw, h);
            if (!still && age >= DROP && age < DROP + 0.09) { ctx.globalAlpha = 0.75 * (1 - (age - DROP) / 0.09); ctx.fillStyle = COL.bone; ctx.fillRect(dx, sy, geo.tw, h); ctx.globalAlpha = 1; } // the hit
            if (st.wordBox && src === 0 && age > DROP && age < DROP + 0.9) { // the word, struck bright, cooling into the stone
                ctx.globalAlpha = Math.min(1, (1 - (age - DROP) / 0.9) * 1.5); // held white a moment, then cooling
                drawText(ctx, st.wordBox.word, dx + st.wordBox.px, sy + st.wordBox.py, COL.bone);
                ctx.globalAlpha = 1;
            }
        }
    }

    // How far up the gantry is: it rises on the last beat of the countdown.
    function gantryUp() {
        const it = S.intro;
        if (!it) return 1;
        return still ? (S.t >= it.t0 + 2 * it.beat ? 1 : 0) : clamp01((S.t - (it.t0 + 2 * it.beat + STONE_FALL)) / (it.beat * 0.6));
    }
    function drawGantry(sh, up) {
        if (up <= 0) return false;
        const xL = geo.x0 - 3, xR = geo.x0 + geo.tw + 2, by = geo.beamY + sh, bot = Math.min(H, geo.topY + 12 + sh);
        const top = Math.round(lerp(bot, by, up));
        ctx.fillStyle = COL.deep;
        ctx.fillRect(xL, top, 1, bot - top); ctx.fillRect(xR, top, 1, bot - top);
        for (let y = by + 6; y < bot; y += 6) if (y >= top) { ctx.fillRect(xL + 1, y, 1, 1); ctx.fillRect(xR - 1, y, 1, 1); }
        if (up >= 1) {
            for (let i = 1; i <= 5; i++) { ctx.fillRect(xL + i, by + 7 - i, 1, 1); ctx.fillRect(xR - i, by + 7 - i, 1, 1); }
            ctx.fillRect(xL - 1, by + 1, xR - xL + 3, 1);
            ctx.fillStyle = COL.blood;
            ctx.fillRect(xL - 1, by, xR - xL + 3, 1);
            ctx.fillRect(Math.round(geo.cx) - 1, by + 2, 3, 2); // the pulley
        }
        const plank = top <= geo.topY - 2 + sh;
        if (plank) { // the builder's plank, off the left pole
            ctx.fillStyle = COL.blood; ctx.fillRect(geo.x0 - 13, geo.topY + sh, 11, 1);
            ctx.fillStyle = COL.deep; ctx.fillRect(geo.x0 - 12, geo.topY + 1 + sh, 1, 2); ctx.fillRect(geo.x0 - 4, geo.topY + 1 + sh, 1, 2);
        }
        return plank;
    }

    function drawHoist(sh) {
        if (!S.hoist) return;
        const a = clamp01((S.t - S.hoistT0) / 0.28);
        if (a <= 0) return;
        const f = S.fracShown, bh = Math.max(1, Math.round(blockH(f) * easeOut(a)));
        const sway = still ? 0 : Math.round(Math.sin(S.t * 1.4) * 1.2);
        const bw = geo.tw - 4, bx = geo.x0 + 2 + sway, bottom = geo.topY - hoistGap(f) + sh, top = bottom - bh;
        const cx = Math.round(geo.cx) + sway, ropeTop = geo.beamY + 4 + sh;
        ctx.fillStyle = COL.blood;
        if (top - 3 > ropeTop) ctx.fillRect(Math.round(geo.cx), ropeTop, 1, top - 3 - ropeTop);
        ctx.fillRect(cx, top - 3, 1, 1); ctx.fillRect(cx - 3, top - 2, 3, 1); ctx.fillRect(cx + 1, top - 2, 3, 1); ctx.fillRect(cx - 7, top - 1, 4, 1); ctx.fillRect(cx + 4, top - 1, 4, 1);
        const img = hoistImg(S.tier), tick = Math.floor(S.t * 6);
        for (let x = 0; x < bw; x += 2) { // the underside is always shedding
            const hh = S.bleeding ? bh : Math.max(1, bh - Math.floor(hash(x, tick) * 2));
            ctx.drawImage(img, x, 0, 2, hh, bx + x, top, 2, hh);
        }
        if (S.typing && bh >= BLOCK_MIN) { // what is being typed, chalked on the block before it is laid
            let word = S.typing;
            while (textWidth(word) > bw - 6 && word.length > 1) word = word.slice(1);
            const ww = textWidth(word), px = bx + Math.floor((bw - ww) / 2), py = top + Math.max(1, Math.floor((bh - 5) / 2));
            ctx.fillStyle = img.base; ctx.fillRect(px - 2, py - 1, ww + 4, Math.min(7, bh - 1));
            drawText(ctx, word, px, py, COL.bone);
        }
    }

    function drawWorker(sh) {
        const t = S.t, o = S.over;
        let x = geo.x0 - 12, y = geo.topY + sh, pose = 'a', flip = false, bone = false, chute = 0;
        // thrown off: what he carried has come loose (the finisher has it) and is not on him from here on
        const shed = o && !o.fool && o.started && S.finisher ? shedOf(builder) : null;
        if (o && o.fool) { // he is in no danger, though for half a second nobody knows it
            y += foolDrop();
            if (o.landed) { pose = 'b'; x -= 5; const hop = (t - o.landT - 0.25) / 0.4; if (hop > 0 && hop < 1) y -= Math.round(Math.sin(Math.PI * hop) * 5); }
            else if (o.started) { pose = 'a'; chute = clamp01((t - o.t1) / 0.16); x += Math.round(Math.sin(t * 2.2) * 4) - 5; }
            else if (o.dropped) { pose = Math.floor(t * 14) % 2 ? 'scared' : 'b'; flip = Math.floor(t * 9) % 2 === 1; x -= 5; }
            else { const u = clamp01((t - o.t0) / SLIP); pose = Math.floor(t * 14) % 2 ? 'scared' : 'b'; x -= Math.round(5 * u * u); }
        } else if (o && o.landed) { // flattened where he hit, in a pool that spreads for a moment and stays
            x = builderX();
            const spread = Math.round(5 + 9 * easeOut(clamp01((t - o.landT) / 0.6)));
            for (let dx = -spread; dx <= spread; dx++) { // bright at the middle, dark and ragged at the edge, seeping a row into the ground
                const a = Math.abs(dx);
                ctx.fillStyle = a < spread * 0.55 ? COL.red : COL.blood;
                if (a <= spread - 3 || hash(dx, 3) > 0.4) ctx.fillRect(x + 4 + dx, y, 1, 1);
                if (a < spread * 0.7 && hash(dx, 5) > 0.3) ctx.fillRect(x + 4 + dx, y + 1, 1, 1);
            }
            drawCrushed(ctx, builder, x, y, { shed });
            return;
        }
        else if (o && o.started) { pose = 'b'; flip = Math.floor(t * 7) % 2 === 1; x += Math.round(Math.sin(t * 9)); bone = t - o.ts < HOLD + 0.12; } // the second stroke, through him
        else if (o) { pose = 'scared'; bone = o.struck && t - o.ts < 0.3; }
        else if (S.heat > 0.3) { pose = 'scared'; x += Math.floor(t * 12) % 2; }
        else {
            pose = Math.floor(t * 2) % 2 ? 'a' : 'b';
            const hop = (t - S.hop) / 0.4;
            if (hop > 0 && hop < 1) { y -= Math.round(Math.sin(Math.PI * hop) * 5); pose = 'b'; }
        }
        x = Math.max(1, Math.min(W - BUILDER_W - 1, x));
        drawBuilder(ctx, fool ? 'fools-cap' : builder, pose, x, y, { flip, bone, shed });
        if (chute > 0) { // the parachute the eye threw him: it snaps out wide, a row at a time
            const cy = y - 23, rows = ['..rrbbbrr..', '.rrrbbbrrr.', 'rrrrbbbrrrr', 'r..r.b.r..r'];
            rows.slice(0, Math.max(1, Math.round(rows.length * chute))).forEach((row, r) => {
                for (let c = 0; c < 11; c++) if (row[c] !== '.') { ctx.fillStyle = row[c] === 'b' ? COL.bone : COL.red; ctx.fillRect(x - 1 + c, cy + r, 1, 1); }
            });
            ctx.fillStyle = COL.grey;
            line(x - 1, cy + 4, x + 1, y - 7, (px, py) => ctx.fillRect(px, py, 1, 1));
            line(x + 9, cy + 4, x + 7, y - 7, (px, py) => ctx.fillRect(px, py, 1, 1));
        }
    }

    function drawParts() {
        for (const p of S.parts) {
            if (p.fade) ctx.globalAlpha = clamp01(p.life / p.max) * 0.7;
            ctx.fillStyle = p.color;
            ctx.fillRect(Math.round(p.x), Math.round(p.y), p.w, p.h);
            if (p.fade) ctx.globalAlpha = 1;
        }
    }

    // The bolt: a thick stroke from the eye to the top of the tower and three forks. It strikes, goes
    // out, strikes again, then the main stroke alone hangs in the air and cools from white to red to nothing.
    function drawBolt() {
        const o = S.over;
        if (!o || !o.struck || !S.bolt) return;
        const e = S.t - o.ts, { main, forks } = S.bolt;
        const stroke = (pts, ink, wide) => {
            ctx.fillStyle = ink;
            for (let i = 0; i < pts.length - 1; i++) line(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y, (x, y) => ctx.fillRect(x - wide, y - wide, 1 + wide * 2, 1 + wide * 2));
        };
        if (e >= 0.62) { // the afterimage (not once the builder is away: the tower is moving under it)
            if (e < 0.95 && !o.started) { ctx.globalAlpha = 1 - (e - 0.62) / 0.33; stroke(main, COL.blood, 0); ctx.globalAlpha = 1; }
            return;
        }
        if (e >= 0.46) { stroke(main, COL.blood, 1); stroke(main, COL.red, 0); return; }
        if ((e >= 0.10 && e < 0.14) || (e >= 0.24 && e < 0.30)) return; // dark between the strokes
        const full = e < 0.24;
        stroke(main, COL.red, 2);
        if (full) for (const f of forks) stroke(f, COL.red, 1);
        stroke(main, COL.bone, 1);
        if (full) for (const f of forks) stroke(f, COL.bone, 0);
    }

    function draw() {
        ctx.clearRect(0, 0, W, H);
        const sh = !still && S.shake > 0.3 ? Math.round(Math.sin(S.t * 70) * S.shake) : 0;
        const cam = Math.round(S.camH);
        const Y = (z) => geo.topY + cam - z + sh;
        drawStars();
        drawEye();
        drawBirds();
        drawSea();
        const gy = Y(0);
        if (gy - GROUND_SKY < H) ctx.drawImage(groundImg, 0, gy - GROUND_SKY);
        drawTower(Y);
        // (locked to the top of the tower; once the Fool is falling the camera leaves the top, and they go with it)
        const up = S.over?.fool && S.over.started ? sh + cam - Math.round(towerTop()) : sh;
        const plank = S.gantry ? drawGantry(up, gantryUp()) : true;
        drawHoist(up);
        if (plank) drawWorker(sh);
        drawParts();
        S.finisher?.draw(ctx, sh); // what came down after him, over the stain
        // what a word was worth, rising off the storey it made
        S.pops = S.pops.filter((p) => S.t - p.t0 < 1.1);
        for (const p of S.pops) {
            const a = (S.t - p.t0) / 1.1, w = textWidth(p.text);
            ctx.globalAlpha = a < 0.6 ? 1 : 1 - (a - 0.6) / 0.4;
            drawText(ctx, p.text, Math.round(geo.cx - w / 2), Math.round(geo.topY - 9 - easeOut(a) * 12), COL.bone);
            ctx.globalAlpha = 1;
        }
        // a new rule: a ring thrown out from the eye, as it widens
        const ra = (S.t - S.ring) / 0.8;
        if (ra >= 0 && ra < 1 && !still) {
            const r = eyeRx() * (1.1 + 1.9 * easeOut(ra));
            ctx.globalAlpha = 1 - ra; ctx.fillStyle = ra < 0.4 ? COL.bone : COL.red;
            for (let i = 0; i < 72; i++) { const an = (i / 72) * Math.PI * 2; ctx.fillRect(Math.round(geo.eye.x + Math.cos(an) * r), Math.round(geo.eye.y + Math.sin(an) * r * 0.56), 1, 1); }
            ctx.globalAlpha = 1;
        }
        drawSweep();
        drawZap();
        const om = omen();
        if (om > 0) drawOmen(om);
        drawBolt();
        if (!still && S.flash > 0.03) { ctx.globalAlpha = S.flash * 0.3; ctx.fillStyle = COL.bone; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
        if (!still && S.gore > 0.03) { ctx.globalAlpha = S.gore * 0.42; ctx.fillStyle = COL.red; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; } // the ground, in red
    }

    function frame(now) {
        if (dead) return;
        raf = requestAnimationFrame(frame);
        const dt = (now - last) / 1000;
        if (dt < 1 / 34) return; // about thirty frames a second: the grain in time as well as in space
        last = now;
        if (!held) update(Math.min(0.08, dt)); // a paused run: the picture holds
        draw();
    }

    resize();
    reset();
    last = performance.now();
    raf = requestAnimationFrame(frame);

    return {
        resize, reset, intro, deal, setValue, setTyping, hint, bleedTick, land, skip, strike, snap, slip, skipEnding,
        setPaused(on) { held = !!on; },
        setFool(on) { fool = !!on; }, // takes effect from the next reset
        // where the card ends, in CSS px from the top of the screen: the works are kept below it
        setStageTop(px) { stageTopPx = px; const cells = Math.round(px / cell); if (cells !== stageTop) { stageTop = cells; layout(); } },
        setBuilder(id) { builder = id; },
        destroy() { dead = true; cancelAnimationFrame(raf); },
    };
}
