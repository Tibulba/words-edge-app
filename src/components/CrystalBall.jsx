import React, { useEffect, useRef } from 'react';

/*
 * The crystal ball on the home screen, and the weather around it.
 *
 * Two canvases. The BALL: a sphere in a short block of a base, on a 192 x 146
 * canvas scaled up with smoothing off, so it is pixel art by construction.
 * Inside the glass, the last card you unlocked, pixelated; or stars and a
 * sparkle - nothing but potential. The wordmark is pulled up into the base,
 * which dissolves toward its foot.
 *
 * The BACKDROP: haze for the whole screen, a fixed canvas behind everything.
 * Faint and very dark nearly everywhere, denser and a shade brighter as it
 * nears the ball - it reads the ball's position each frame - so the eye is
 * led in. Around the ball itself a smaller, brighter cloud finishes the job,
 * mostly beside and above the glass, little of it across it.
 *
 * All of it is flat shapes with grain, like a screenprint: noise cut into
 * bands, its reach broken into lobes by a slower noise so it reads as puffs
 * and tendrils. Fog is computed on coarse cells and scaled up. The pointer
 * parts the haze, on both layers; near the glass, the card sharpens.
 *
 * prefers-reduced-motion gets one still frame of each. A hidden tab stops.
 */

const W = 192, H = 216;         // the ball canvas, in game pixels: 120 of sky above the glass for the tail
const FW = W, FH = H;           // its fog is computed at the ball's own resolution: one fog pixel = one ball pixel
const CX = 96, CY = 156, R = 36; // the sphere
const FPS = 30;
// The opening: the rest of the page glitches in; at T_FIRE the fire begins
// round a glass that is not there yet, and the glass, its base and its stars
// come up LIT BY IT - their alpha follows the fire's growth - so the flames
// reveal the ball rather than the ball arriving on its own. From T_BACKDROP
// the room's haze is lit outward from the ball, a rough-edged front spreading
// from the centre over BACKDROP_MS, as the fire's light reaches it.
const T_FIRE = 600, T_BACKDROP = T_FIRE + 1400, BACKDROP_MS = 4200;

const VOID = [8, 8, 8];
const DEEPER = [46, 9, 8];      // the backdrop's faintest band
const DEEP = [84, 14, 12];
const BLOOD = [122, 20, 16];
const RED = [212, 60, 29];
const BONE = [234, 234, 234];
const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;

// The ball's two clouds. `inside` is how much falls across the glass - kept
// low on both now the backdrop carries the atmosphere; the glass should read.
//
// Motion: the backdrop is turned very slowly about the sphere and then
// domain-warped by two slow noises (`flow`), so tendrils curl and writhe in
// place - incense in a still room, the shadow man's smoke. The ball's own
// clouds do NOT turn (a turn sends one side down): they only rise (`drift`)
// and writhe. Smoke off a flame goes up.
//
// Shape: the hand of fate holding your destiny. Each cloud is a ring hugging
// the rim (`grip.at` outside it, `grip.width` wide), fuller at the sides and
// below than above (`grip.top` is what the top keeps), with a softer halo
// further out; the lobes are stretched tall so they read as fingers rising
// round the glass. Across the glass almost never: only where a lobe is
// strongest (`gate`), and only the bright bands.
//
// Texture: smoke, not camouflage. The field is part fbm, part its turbulence
// (see `field`) - `ridge` is the mix - so the band cuts fall along veins and
// creases at three scales, with gaps between, not round blobs. The grip is loose: a wide, weak ring and more halo, and the
// filaments decide the outline.
//
// Fireball: within `glow.reach` of the body the field is BRIGHTENED (mostly
// multiplied, `glow.mul`; a little added, `glow.add`) so the veins near the
// glass run bright and the gaps between them stay dark. An added constant lit
// every band evenly round the rim: a collar that traced the sphere's contour,
// with white arcs. And the distance the ring, halo and glow use is `ragged`
// by a noise, so nothing follows the contour exactly - smoke goes everywhere.
// Below the sphere's centre the cloud thins by `below`, so the base and the
// foot of the glass are mostly clear, with the tips of lobes reaching down
// now and then. The body is the
// sphere AND its base (`bodyDist`): the cloud laps either edge by `lap` and
// is gone inside; the base is held, not buried.
//
// Depth is three tonal tiers, darkest furthest back: the backdrop never
// brighter than BLOOD, the back cloud never brighter than BLOOD either but
// denser and nearer, the front cloud carrying RED and BONE. When all three
// shared the same palette they read as one layer.
//
// A plume rises off the top of the glass (`plume`): a column that narrows as
// it climbs, so with the tall lobes it tapers into wisps. And nothing below
// the base: the cloud is cut hard a few pixels under it.
const BACK = {
    reach: 112, inside: 0.6, lap: 18, lapBase: 6, ridge: 0.5, scale: 0.034, drift: 0.00016, phase: 0,
    grip: { at: 12, width: 34, ring: 0.65, halo: 1.0 }, ragged: 24, below: 0.45, standoff: 10, // behind the glass: strands all round, below too
    glow: { reach: 40, gain: 0.14, mul: 1.6, add: 0.04 },
    plume: { height: 116, width: 34, gain: 0.85, taper: 0.42 },
    flow: { turn: 0, wScale: 0.025, wSpeed: 0.00011, wAmp: 0.9 },
    lobe: { scale: 0.028, floor: 0.5, gain: 1.0, speed: 0.00008 },
    bands: [[0.68, BLOOD], [0.43, DEEP], [0.26, DEEPER]],
    repel: 0.35,
};
const FRONT = {
    reach: 70, inside: 0.8, lap: 16, lapBase: 4, ridge: 0.55, scale: 0.05, drift: 0.00028, phase: 17.3,
    grip: { at: 6, width: 22, ring: 0.3, halo: 0.55 }, ragged: 22, below: 0.8, standoff: 22,
    glow: { reach: 24, gain: 0.24, mul: 1.6, add: 0.05 },
    plume: { height: 118, width: 22, gain: 0.75, taper: 0.42 },
    flow: { turn: 0, wScale: 0.032, wSpeed: 0.00018, wAmp: 1.1 },
    lobe: { scale: 0.036, floor: 0.22, gain: 1.15, speed: 0.00014 },
    bands: [[0.88, BONE], [0.5, RED], [0.36, BLOOD]],
    repel: 0.6,
};

// The screen-wide backdrop. `ambient` is haze everywhere; `focusGain` is how
// much more there is at the ball, falling off over `focusRadius` ball-widths.
// The focus radius is a fraction of a ball-width, and that matters: at 1.15
// ball-widths it spanned the whole upper screen on a phone, so the haze was as
// dense in the far corner as at the glass - a gradient toward the top, not
// toward the ball. Ambient is high enough that the faintest band covers most
// of the screen, which is the point of it.
//
// Cells: the same size as one of the ball's pixels (its canvas is W wide,
// drawn at 330-390px, so ~1.7-2px), read from the ball's live rect. The two
// used to differ - 5-8px cells behind a ~2px ball - and the mismatch showed.
// The noise is sampled in units of 5 screen px regardless of the cell, so the
// haze's grain is the same size on every screen; only the pixel changes.
// The band is at most `maxWidth` wide, centred: on a wide monitor the haze
// is a column round the ball, not weather across the whole desk.
//
// The pointer is a hand in the smoke, not an eraser: it pushes a WIND into a
// coarse grid (`wind`) that the field is displaced by, and that decays and
// spreads over a second or so, so a stroke leaves a wake that curls and
// settles. The old repel - a disc of nothing under the cursor - read as
// covering the haze, not touching it.
const BACKDROP = {
    maxWidth: 1080, fps: 12,
    ambient: 0.32, focusGain: 0.45, focusRadius: 0.5,
    floorFadePx: 160, // the haze is gone by the floor (the Play button's top), fading in over this
    scale: 0.07,
    // Motion is mostly the warp writhing; the turn is so slow (one lap in six
    // minutes) that it reads as drift, not a wheel - at 90s he could see it
    // rotating. The warp is bigger and slower-scaled: wide curls.
    // slower than it was: at 0.00008 the bright band flashed in and out like lightning
    flow: { turn: Math.PI * 2 / 360000, wScale: 0.016, wSpeed: 0.00003, wAmp: 2.2 },
    ridge: 0.5,
    lobe: { scale: 0.05, floor: 0.5, gain: 0.75, speed: 0.000025 },
    // the bright band is a thin vein; the two dark ones are the body of the smoke
    bands: [[0.74, BLOOD], [0.58, DEEP], [0.44, DEEP], [0.28, DEEPER]],
    wind: {
        G: 8,           // grid cell, in backdrop cells (~16 screen px)
        radiusPx: 150,  // how wide a stroke's push lands, in screen px
        // Gentle on purpose. With gain 0.12 and a cap of 3.5 the wind saturated
        // in three or four events and the full push landed at once - the field
        // slid ~200px and read as a warp, not a hand. Now it builds over ~0.4s
        // of movement, slides at most ~50px, lingers a little longer, and
        // parts the smoke (thin) more than it slides it.
        gain: 0.035,    // pointer cells-per-event -> wind units
        max: 1.4,       // wind magnitude cap
        decay: 0.92,    // per frame at `fps`: e-fold in ~1s
        diffuse: 0.14,  // per frame, to the four neighbours: the wake spreads
        push: 0.5,      // wind -> noise-space displacement, along the stroke
        swirl: 0.3,     // ... and across it, so the smoke curls round the hand
        thin: 0.3,      // a push also parts the smoke
    },
};

// ── Noise ───────────────────────────────────────────────────────────────────
function hash(x, y) {
    let h = (x * 374761393 + y * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const smooth = (t) => t * t * (3 - 2 * t);
function noise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const u = smooth(x - xi), v = smooth(y - yi);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y) {
    return 0.55 * noise(x, y) + 0.3 * noise(x * 2.1 + 7.3, y * 2.1 + 3.1) + 0.15 * noise(x * 4.3 + 11.7, y * 4.3 + 5.9);
}
// fbm blended with its turbulence: each octave's ridge (1 - |2n - 1|, bright
// where that octave crosses its middle) summed with the same weights, so the
// field carries a web of veins and creases at three scales - smoke, marble -
// rather than the rounded blobs of fbm alone. `ridge` is the mix. Same three
// noise calls as fbm. (Taking the ridge of the finished fbm instead is nearly
// constant, since fbm hugs 0.5, and only lifts everything: one solid mass.)
function field(x, y, ridge) {
    const a = noise(x, y), b = noise(x * 2.1 + 7.3, y * 2.1 + 3.1), c = noise(x * 4.3 + 11.7, y * 4.3 + 5.9);
    const f = 0.55 * a + 0.3 * b + 0.15 * c;
    if (!ridge) return f;
    const r = 0.55 * (1 - Math.abs(2 * a - 1)) + 0.3 * (1 - Math.abs(2 * b - 1)) + 0.15 * (1 - Math.abs(2 * c - 1));
    return f * (1 - ridge) + r * ridge;
}
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export { field }; // the gate's eye is cut from the same smoke

// Part the field around the pointer: push the sample coordinates away and
// thin the density. `p` and (x, y) in the same units.
function repel(x, y, p, radius, strength) {
    if (!p) return { dx: 0, dy: 0, density: 1 };
    const px = x - p.x, py = y - p.y;
    const pd = Math.sqrt(px * px + py * py);
    if (pd >= radius) return { dx: 0, dy: 0, density: 1 };
    const v = (1 - pd / radius) * strength;
    const k = (v * 1.6) / (pd || 1);
    return { dx: px * k * 0.08, dy: py * k * 0.08, density: 1 - v * 0.7 };
}

// Where the field is sampled for a point (sx, sy): turned about (cx, cy) by
// the frame's rotation (c, s), then domain-warped by two slow noises. Returns
// the turned point and the warp; the caller adds its own scale and extras.
function flow(sx, sy, t, F, c, s, cx, cy) {
    const dx = sx - cx, dy = sy - cy;
    const rx = cx + dx * c - dy * s, ry = cy + dx * s + dy * c;
    const qx = noise(rx * F.wScale + t * F.wSpeed, ry * F.wScale + 3.1 - t * F.wSpeed * 0.7);
    const qy = noise(rx * F.wScale + 7.9 - t * F.wSpeed * 0.8, ry * F.wScale + 1.7 + t * F.wSpeed);
    return { x: rx, y: ry, wx: (qx - 0.5) * F.wAmp, wy: (qy - 0.5) * F.wAmp };
}

// The wind grid's value at a backdrop cell, bilinear.
function windAt(w, x, y) {
    const gx = x / w.G - 0.5, gy = y / w.G - 0.5;
    const x0 = Math.max(0, Math.min(w.gw - 1, Math.floor(gx))), y0 = Math.max(0, Math.min(w.gh - 1, Math.floor(gy)));
    const x1 = Math.min(w.gw - 1, x0 + 1), y1 = Math.min(w.gh - 1, y0 + 1);
    const u = clamp01(gx - x0), v = clamp01(gy - y0);
    const i00 = y0 * w.gw + x0, i10 = y0 * w.gw + x1, i01 = y1 * w.gw + x0, i11 = y1 * w.gw + x1;
    const a = (1 - u) * (1 - v), b = u * (1 - v), cc = (1 - u) * v, d = u * v;
    return { x: w.wx[i00] * a + w.wx[i10] * b + w.wx[i01] * cc + w.wx[i11] * d, y: w.wy[i00] * a + w.wy[i10] * b + w.wy[i01] * cc + w.wy[i11] * d };
}

function cut(bands, n) {
    for (const [c, col] of bands) if (n > c) return col;
    return null;
}

// Signed distance to the body - the sphere or its base, whichever is nearer;
// negative inside. The base is the trapezoid drawBase draws, treated as a box
// whose half-width grows from its top to its bottom.
function bodyDist(x, y) {
    const sphere = Math.hypot(x - CX, y - CY) - R;
    const top = BASE_TOP, bottom = BASE_BOTTOM;
    const u = clamp01((y - top) / (bottom - top));
    const hw = 30 + 10 * u;
    const base = Math.max(Math.abs(x - CX) - hw, top - y, y - bottom);
    return Math.min(sphere, base);
}

// One of the ball's clouds into an ImageData at the ball's resolution. It was
// half resolution scaled 2x, which put 4px fog pixels beside a 2px ball; the
// mismatch showed next to the glass.
// `grow` 0..1 is the birth. Each cell has a moment it appears: mostly its
// lobe (the big shapes come one chunk at a time, in no particular order),
// partly its distance from the body (nearer first). A uniform front from
// the body popped out as a solid ring; this comes bit by bit.
const GROW_REACH = 150;
function renderCloud(buf, P, t, p, grow = 1) {
    const z = buf.data;
    const a = t * P.flow.turn, c = Math.cos(a), s = Math.sin(a);
    for (let fy = 0; fy < FH; fy++) {
        for (let fx = 0; fx < FW; fx++) {
            const i = (fy * FW + fx) * 4;
            const x = fx, y = fy;
            const d = Math.hypot(x - CX, y - CY);
            const bd = bodyDist(x, y); // to the sphere or the base, negative inside
            // the ragged distance: the body's outline, as the smoke sees it. Two
            // octaves - the coarse one alone (22px grain) is wider than the base is
            // tall, so across the base its level sets ran as straight lines.
            const bdR = bd
                + (noise(x * 0.045 + 9.1 + t * 0.00005, y * 0.045 - t * 0.0001) - 0.5) * 2 * P.ragged
                + (noise(x * 0.13 + 3.3, y * 0.13 + 5.5 - t * 0.00015) - 0.5) * 2 * P.ragged * 0.35;

            // the grip: a ring round the body, and a softer halo beyond it
            const g = P.grip;
            const ring = Math.exp(-((bdR - g.at) ** 2) / (2 * g.width * g.width)) * g.ring;
            const halo = clamp01((P.reach - bdR) / P.reach) * g.halo;
            let m = Math.max(ring, halo);
            // thin below the sphere's centre: fire goes up, and the base stays mostly clear
            m *= 1 - P.below * smooth(clamp01((y - CY) / (R + 14)));
            // and to nothing at the canvas's sides and top, so the frame never cuts a
            // flame flat (the reach plus the ragged outline can exceed the margin)
            m *= smooth(clamp01(Math.min(x, W - 1 - x) / 18)) * smooth(clamp01(y / 12));
            // and the smoke stands off the base's sides by `standoff`, so a tongue
            // beside the support sits out to the side rather than on its shoulder
            // (the RAGGED distance: with the exact one the gap's edge ran straight
            // and parallel to the support, a strand clipped neatly to it)
            if (y > BASE_TOP - 6 && bd > 0) m *= smooth(clamp01((bdR + P.standoff * 0.5) / P.standoff));
            // the plume: wisps rising off the top of the glass, narrowing as they climb
            // The plume begins INSIDE the sphere (where the body rule discards it)
            // and ramps in over 18px, so it has no edge at the sphere's top - a
            // hard start there drew a straight cut across the flame. Its axis
            // wanders a little, so it is not a symmetric spike.
            const above = (CY - R * 0.4) - y;
            let lick = 0; // how much this cell is in the plume, for the glow below
            if (above > 0) {
                const h = clamp01(above / (P.plume.height + R * 0.6));
                const w = P.plume.width * (1 - 0.65 * h);
                const axis = CX + (noise(t * 0.00018 + 7.7, 3.3 + h * 2.5) - 0.5) * 22;
                lick = smooth(clamp01(above / 18)) * (1 - h) ** P.plume.taper * Math.exp(-((x - axis) ** 2) / (2 * w * w));
                const plume = lick * P.plume.gain;
                if (plume > m) m = plume;
            }
            // and nothing below the base: cut hard a few pixels under it
            if (y > BASE_BOTTOM - 8) m *= clamp01(1 - (y - BASE_BOTTOM + 8) / 12);
            // fingers: lobes stretched tall
            // sampled at y + t: a feature at a fixed value of the field sits at a smaller y as t grows - it RISES
            const lobe = noise(x * P.lobe.scale * 1.7 + 3.7 + P.phase + t * P.lobe.speed, y * P.lobe.scale * 0.55 + t * P.lobe.speed * 1.6);
            const lf = P.lobe.floor + P.lobe.gain * lobe;
            m *= lf;
            // the birth, chunk by chunk
            // The smoke laps over the body's edge - glass or base alike - but
            // never covers it: inside, it fades from full at the edge to nothing
            // `lap` pixels in, so the card, the stars and the base all read.
            // On the body the lap has its own profile - full at the edge, gone
            // `lap` in - rather than inheriting the ring, which has decayed by
            // then; otherwise almost nothing survived the bright-only filter.
            const onBody = bd < 0;
            // ... and only where a lobe is strong, so it crosses in chunks, not as a collar.
            // The base gets a shallower lap than the glass: it is 24px tall, and
            // the glass's lap would swallow it whole.
            // The lap follows the RAGGED outline and only strong lobes, so what
            // crosses is a few tongues, not a crescent tracing the rim.
            // ... and mostly at the glass's left and right edges, not its top or foot.
            // Two independent lobe fields drive the tongues, so there are one or
            // two more of them round the edges than the cloud's own lobes give.
            if (onBody && d >= R) {
                // the base itself stays clean: no flame is painted over the support
                m = 0;
            } else if (onBody) {
                const lap = P.lap;
                const sides = 0.3 + 0.7 * clamp01(Math.abs(x - CX) / R);
                const lobe2 = noise(x * P.lobe.scale * 1.7 + 41.3 + P.phase + t * P.lobe.speed * 0.9, y * P.lobe.scale * 0.55 + 17.1 + t * P.lobe.speed * 1.4);
                // the second field is easier on the right, since the first favours the left at page start
                const gate = Math.max(smooth(clamp01((lobe - 0.48) / 0.3)), smooth(clamp01((lobe2 - (x > CX ? 0.34 : 0.52)) / 0.3)));
                const tongue = P.inside * smooth(clamp01((bdR + lap) / lap)) * gate * sides;
                // And whatever was outside CARRIES a little over the edge, fading on
                // the ragged distance. Replacing the mask here outright cut every
                // flame that failed the tongue gate exactly at the circle.
                const carry = m * smooth(clamp01((bdR + 10) / 10));
                m = Math.max(tongue, carry);
            }
            // The birth, AFTER the body block: that block assigns the mask, and
            // when the birth gate ran before it the tongues on the glass ignored
            // the birth and showed from the first frame. The tongues come in the
            // back half of the birth (+0.45 on the body).
            if (grow < 1) {
                // on the glass, the tongues at its left and right edges come up with the
                // fire ("1 or 2 more flames in the beginning on the ball's left and right
                // edges"); the rest of the glass's tongues wait for the back half
                const atEdge = Math.abs(x - CX) > R * 0.72;
                const when = 0.65 * (1 - lobe) + 0.35 * clamp01(Math.max(0, bd) / GROW_REACH) + (bd < 0 ? (atEdge ? 0.08 : 0.55) : 0);
                m *= smooth(clamp01((grow * 1.2 - when) / 0.22)); // each chunk fades up over ~a fifth of the birth, not pops
            }
            if (m <= 0.02) { z[i + 3] = 0; continue; }

            const rp = repel(x, y, p, 44, P.repel);
            const f = flow(x, y, t, P.flow, c, s, CX, CY);
            const nx = f.x * P.scale + P.phase + f.wx + rp.dx;
            const ny = f.y * P.scale + f.wy + t * P.drift + rp.dy; // + t: rising, like smoke off a flame
            // the corona: brighter the nearer the body - and it climbs the plume,
            // so the licks rise bright and taper dark toward their tips
            // (full on the body: the ragged distance can read as 'outside' there and dim a tongue)
            const glow = P.glow.gain * Math.max(smooth(clamp01(1 - (onBody ? 0 : Math.max(0, bdR)) / P.glow.reach)), 0.75 * lick * lick);
            const n = field(nx, ny, P.ridge) * m * rp.density * (1 + glow * P.glow.mul) + (m - 0.5) * 0.1 + glow * P.glow.add;

            const col = cut(P.bands, n);
            if (!col) { z[i + 3] = 0; continue; }
            // and only the bright bands cross deep onto the body - a dark one over
            // black is a smudge - but a dark flame may lap the first few ragged
            // pixels, so its edge is the smoke's, not the circle's
            if (onBody && col !== BONE && col !== RED && bdR < -3) { z[i + 3] = 0; continue; }
            z[i] = col[0]; z[i + 1] = col[1]; z[i + 2] = col[2]; z[i + 3] = 255;
        }
    }
}

// The backdrop into an ImageData of cols x rows cells. `focus` is the ball's
// centre and radius in cell units; `p` the pointer in cell units or null;
// `k` is the cell's size relative to the 5px reference, so noise sampled at
// (x * k, y * k) has the same grain in screen pixels on every screen.
function renderBackdrop(buf, cols, rows, t, focus, wind, frame, k, floor, reveal = 1) {
    const z = buf.data;
    const P = BACKDROP, Wd = P.wind;
    const revealR = reveal * Math.hypot(cols, rows) * 0.8; // how far the fire's light has reached, in cells
    // the field turns about the ball (or, before the ball is measured, a point
    // a third of the way down the band)
    const a = t * P.flow.turn, c = Math.cos(a), s = Math.sin(a);
    const cx = (focus ? focus.x : cols / 2) * k, cy = (focus ? focus.y : rows * 0.3) * k;
    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
            const i = (y * cols + x) * 4;
            const sx = x * k, sy = y * k; // in reference cells (5 screen px)
            const fd = focus ? Math.hypot(x - focus.x, y - focus.y) / focus.r : 2;
            const f = flow(sx, sy, t, P.flow, c, s, cx, cy);
            const lobe = noise(f.x * P.lobe.scale + 1.3 + t * P.lobe.speed, f.y * P.lobe.scale - t * P.lobe.speed * 1.4);
            // Ambient haze is shaped by the lobes and thins a little toward the
            // foot of the screen; the focus is ADDED after, so a lobe trough at
            // the ball can't cancel the concentration there (it did: a far
            // lobe peak read brighter than the glass).
            let m = P.ambient * (P.lobe.floor + P.lobe.gain * lobe) * (0.7 + 0.3 * clamp01(1 - y / rows));
            m += P.focusGain * clamp01(1 - fd);
            // Taper to nothing at the screen's edges - a soft border about 18% of
            // the width at the sides, 12% of the height top and bottom - so the
            // haze reads as weather in the room, not a texture cut by the frame.
            const ex = smooth(clamp01(Math.min(x, cols - 1 - x) / (cols * 0.18)));
            const ey = smooth(clamp01(Math.min(y, rows - 1 - y) / (rows * 0.12)));
            m *= ex * ey;
            // ... and it stops at the floor: nothing below the Play button, a
            // fade above it. The home screen is the ball's; the buttons are not.
            if (floor) m *= smooth(clamp01((floor.y - y) / floor.fade));
            // lit outward from the ball: a front spreading from the centre, its edge
            // roughened by the lobes and feathered, so the room comes up as the fire's
            // light reaches it rather than fading up all at once
            if (reveal < 1) {
                const dist = focus ? Math.hypot(x - focus.x, y - focus.y) : Math.hypot(x - cols / 2, y - rows * 0.3);
                const edge = revealR * (0.7 + 0.6 * lobe);
                m *= smooth(clamp01((edge - dist) / (8 + revealR * 0.35)));
            }
            if (m <= 0.02) { z[i + 3] = 0; continue; }

            // the hand's wind: displaced along the stroke and curled across it
            const w = windAt(wind, x, y);
            const wm = Math.hypot(w.x, w.y);
            const nx = f.x * P.scale + f.wx + w.x * Wd.push - w.y * Wd.swirl;
            const ny = f.y * P.scale + f.wy + w.y * Wd.push + w.x * Wd.swirl;
            const rp = { density: 1 - clamp01(wm / Wd.max) * Wd.thin };
            // Additive, not multiplied: the mask shifts the whole field up or down.
            // Faint regions (m ~ 0.3) still put about half their cells into the
            // lowest band; the ball's focus lifts the field into the brighter
            // ones. Multiplying, as the ball's clouds do, caps faint regions at
            // ~0.13 - below every cut - so ambient haze could never appear.
            const n = field(nx, ny, P.ridge) * rp.density + (m - 0.5);

            let col = cut(P.bands, n);
            if (!col) { z[i + 3] = 0; continue; }
            // Brightness belongs at the ball. Below it the haze keeps to the two
            // faint bands, so the buttons and the small type sit on something
            // dark enough to read against.
            if (focus && y > focus.y + focus.r * 0.6 && (col === RED || col === BLOOD)) col = DEEP;
            // light grain, so the big cells don't read as flat
            const g = (hash(x + frame * 7, y + frame * 13) - 0.5) * 8; // light grain; at 14 it shimmered
            z[i] = Math.max(0, Math.min(255, col[0] + g));
            z[i + 1] = Math.max(0, Math.min(255, col[1] + g));
            z[i + 2] = Math.max(0, Math.min(255, col[2] + g));
            z[i + 3] = 255;
        }
    }
}

// A four-pointed star, the one from every crystal ball ever drawn.
function sparkle(ctx, x, y, r, inner = 0.28) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 - Math.PI / 2;
        const d = i % 2 === 0 ? r : r * inner;
        ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    ctx.closePath();
    ctx.fill();
}

// The base: one short block the globe sits in, a rounded trapezoid a touch
// narrower at the top, drawn behind the sphere so the glass overlaps its
// shoulders. Void with a blood edge and a few bone scratches, like grain -
// and it dissolves toward its bottom, so the wordmark laid over it rises
// out of it. Rendered to its own layer: the fade erases with
// destination-out, which would eat the cloud behind it on the main canvas.
const BASE_TOP = CY + R - 6, BASE_BOTTOM = CY + R + 18;
function drawBase(ctx) {
    const top = BASE_TOP, bottom = BASE_BOTTOM;
    const tw = 30, bw = 40, r = 6;
    ctx.fillStyle = rgb(VOID); ctx.strokeStyle = rgb(BLOOD); ctx.lineWidth = 1.5; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(CX - tw + r, top);
    ctx.lineTo(CX + tw - r, top);
    ctx.quadraticCurveTo(CX + tw, top, CX + tw + 1, top + r);
    ctx.lineTo(CX + bw - 1, bottom - r);
    ctx.quadraticCurveTo(CX + bw, bottom, CX + bw - r, bottom);
    ctx.lineTo(CX - bw + r, bottom);
    ctx.quadraticCurveTo(CX - bw, bottom, CX - bw + 1, bottom - r);
    ctx.lineTo(CX - tw - 1, top + r);
    ctx.quadraticCurveTo(CX - tw, top, CX - tw + r, top);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.strokeStyle = rgb(BONE); ctx.lineWidth = 1; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(CX - tw + 3, top + 5); ctx.lineTo(CX - bw + 6, bottom - 3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(CX - 14, bottom - 3); ctx.quadraticCurveTo(CX - 3, top + 8, CX + 9, bottom - 3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(CX + 18, top + 6); ctx.lineTo(CX + 23, bottom - 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(CX + 29, top + 10); ctx.lineTo(CX + 32, bottom - 6); ctx.stroke();

    const g = ctx.createLinearGradient(0, top + 7, 0, bottom);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = g; ctx.fillRect(CX - bw - 2, top, (bw + 2) * 2, bottom - top + 2);
    ctx.globalCompositeOperation = 'source-over';
}

export default function CrystalBall({ card = null, className = '', floorRef = null, style = null }) {
    const ballRef = useRef(null);
    const bgRef = useRef(null);
    const pointer = useRef(null);     // over the ball, in game pixels
    const art = useRef(null);

    // The card's ILLUSTRATION, cropped out of the card and downsampled once to
    // something the sphere can hold. The cards share a layout - numeral at the
    // top, title and reading in the lower third, a frame round it all - and the
    // artwork sits in the band between; the glass shows that band alone, big,
    // with no type or frame in it.
    useEffect(() => {
        art.current = null;
        if (!card?.art) return undefined;
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
            const nw = img.naturalWidth, nh = img.naturalHeight;
            const sx = nw * 0.06, sw = nw * 0.88, sy = nh * 0.13, sh = nh * 0.57;
            const w = 80, h = Math.round(w * (sh / sw)) || 78;
            const c = document.createElement('canvas');
            c.width = w; c.height = h;
            const x = c.getContext('2d');
            x.imageSmoothingEnabled = false;
            x.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
            art.current = c;
        };
        img.src = card.art;
        return () => { img.onload = null; };
    }, [card?.art]);

    // ── The backdrop ────────────────────────────────────────────────────────
    useEffect(() => {
        const canvas = bgRef.current;
        if (!canvas) return undefined;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        let cols = 0, rows = 0, cellPx = 2, left = 0, buf = null, frame = 0, last = 0, raf = 0;
        const Wd = BACKDROP.wind;
        const born = performance.now();
        const wind = { G: Wd.G, gw: 1, gh: 1, wx: new Float32Array(1), wy: new Float32Array(1) };
        let prev = null; // last pointer position, in cell units

        // A stroke lands its velocity on the grid round the pointer.
        function blow(x, y, vx, vy) {
            const r = Wd.radiusPx / (cellPx * Wd.G);
            const gx = x / Wd.G, gy = y / Wd.G;
            const x0 = Math.max(0, Math.floor(gx - r)), x1 = Math.min(wind.gw - 1, Math.ceil(gx + r));
            const y0 = Math.max(0, Math.floor(gy - r)), y1 = Math.min(wind.gh - 1, Math.ceil(gy + r));
            for (let j = y0; j <= y1; j++) {
                for (let i = x0; i <= x1; i++) {
                    const d = Math.hypot(i - gx, j - gy) / r;
                    if (d >= 1) continue;
                    const g = (1 - d) * (1 - d) * Wd.gain, n = j * wind.gw + i;
                    let nx = wind.wx[n] + vx * g, ny = wind.wy[n] + vy * g;
                    const mag = Math.hypot(nx, ny);
                    if (mag > Wd.max) { nx *= Wd.max / mag; ny *= Wd.max / mag; }
                    wind.wx[n] = nx; wind.wy[n] = ny;
                }
            }
        }
        // Each frame the wind dies down and spreads to its neighbours: the wake.
        function settle() {
            const { gw, gh, wx, wy } = wind;
            const ox = Float32Array.from(wx), oy = Float32Array.from(wy);
            const k0 = Wd.decay * (1 - Wd.diffuse), k1 = Wd.decay * Wd.diffuse / 4;
            for (let j = 0; j < gh; j++) {
                for (let i = 0; i < gw; i++) {
                    const n = j * gw + i;
                    const l = i > 0 ? n - 1 : n, rr = i < gw - 1 ? n + 1 : n, u = j > 0 ? n - gw : n, d = j < gh - 1 ? n + gw : n;
                    wx[n] = ox[n] * k0 + (ox[l] + ox[rr] + ox[u] + ox[d]) * k1;
                    wy[n] = oy[n] * k0 + (oy[l] + oy[rr] + oy[u] + oy[d]) * k1;
                }
            }
        }

        function size() {
            const b = ballRef.current?.getBoundingClientRect();
            cellPx = b && b.width ? b.width / W : 2;
            // A viewport can report 0 x 0 for a frame (a pane just opened, a tab
            // not yet laid out); an empty image buffer throws and takes the app
            // down with it, so never fewer than one row or 48 columns.
            const band = Math.min(window.innerWidth || 0, BACKDROP.maxWidth);
            cols = Math.max(48, Math.floor(band / cellPx) || 0);
            rows = Math.max(1, Math.ceil((window.innerHeight || 0) / cellPx) || 0);
            canvas.width = cols; canvas.height = rows;
            // whole cells on screen: the CSS box is exactly cols x rows cells, so
            // nothing is resampled and the backdrop's pixel equals the ball's
            canvas.style.width = `${cols * cellPx}px`;
            canvas.style.height = `${rows * cellPx}px`;
            left = (window.innerWidth - cols * cellPx) / 2;
            buf = ctx.createImageData(cols, rows);
            wind.gw = Math.ceil(cols / Wd.G); wind.gh = Math.ceil(rows / Wd.G);
            wind.wx = new Float32Array(wind.gw * wind.gh); wind.wy = new Float32Array(wind.gw * wind.gh);
        }

        // Where the sphere is on screen right now, in cell units.
        function focus() {
            const b = ballRef.current;
            if (!b) return null;
            const r = b.getBoundingClientRect();
            if (!r.width) return null;
            return {
                x: (r.left - left + r.width * (CX / W)) / cellPx,
                y: (r.top + r.height * (CY / H)) / cellPx,
                r: (r.width * BACKDROP.focusRadius) / cellPx,
            };
        }

        function draw(t) {
            frame++;
            const f = focus();
            // where the renderer thinks the ball is, in cells - readable from devtools
            canvas.dataset.focus = f ? `${f.x.toFixed(1)},${f.y.toFixed(1)},${f.r.toFixed(1)}` : 'none';
            const t0 = performance.now();
            settle();
            const fl = floorRef?.current?.getBoundingClientRect();
            const floor = fl && fl.height ? { y: fl.top / cellPx, fade: BACKDROP.floorFadePx / cellPx } : null;
            canvas.dataset.floor = floor ? floor.y.toFixed(1) : 'none';
            const u = still ? 1 : clamp01((t - born - T_BACKDROP) / BACKDROP_MS);
            const reveal = 1 - (1 - u) * (1 - u); // ease out: quick at the centre, slow at the edges
            canvas.dataset.reveal = reveal.toFixed(2);
            renderBackdrop(buf, cols, rows, t, f, wind, frame, cellPx / 5, floor, reveal);
            ctx.putImageData(buf, 0, 0);
            canvas.dataset.ms = (performance.now() - t0).toFixed(1); // render cost, readable from devtools
            let wmax = 0; for (let n = 0; n < wind.wx.length; n++) { const m = Math.hypot(wind.wx[n], wind.wy[n]); if (m > wmax) wmax = m; }
            canvas.dataset.wind = wmax.toFixed(2); // strongest wind on the grid
        }
        function loop(t) {
            if (t - last >= 1000 / BACKDROP.fps) { last = t; draw(t); }
            raf = requestAnimationFrame(loop);
        }
        const start = () => { if (!still && !raf) raf = requestAnimationFrame(loop); };
        const stop = () => { cancelAnimationFrame(raf); raf = 0; };
        const onVis = () => (document.hidden ? stop() : start());
        const onResize = () => { size(); draw(performance.now()); };
        const onMove = (e) => {
            const x = (e.clientX - left) / cellPx, y = e.clientY / cellPx;
            if (prev) {
                // velocity in cells per event, capped so a flick doesn't tear the field
                let vx = x - prev.x, vy = y - prev.y;
                const v = Math.hypot(vx, vy), cap = 12;
                if (v > cap) { vx *= cap / v; vy *= cap / v; }
                if (v > 0.2) blow(x, y, vx, vy);
            }
            prev = { x, y };
        };
        const onLeave = () => { prev = null; };

        size();
        draw(performance.now());
        if (still) { window.addEventListener('resize', onResize); return () => window.removeEventListener('resize', onResize); }
        start();
        window.addEventListener('resize', onResize);
        // and whenever the document or the ball canvas changes size without a
        // resize event (a pane that lays out after mount, a font arriving): a
        // backdrop sized from an unlaid-out viewport stayed a small blob
        const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => onResize()) : null;
        ro?.observe(document.documentElement); if (ballRef.current) ro?.observe(ballRef.current);
        window.addEventListener('pointermove', onMove, { passive: true });
        document.addEventListener('pointerleave', onLeave);
        document.addEventListener('visibilitychange', onVis);
        return () => {
            stop();
            ro?.disconnect();
            window.removeEventListener('resize', onResize);
            window.removeEventListener('pointermove', onMove);
            document.removeEventListener('pointerleave', onLeave);
            document.removeEventListener('visibilitychange', onVis);
        };
    }, []);

    // ── The ball ────────────────────────────────────────────────────────────
    useEffect(() => {
        const canvas = ballRef.current;
        if (!canvas) return undefined;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.imageSmoothingEnabled = false;
        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        const mk = () => { const c = document.createElement('canvas'); c.width = FW; c.height = FH; const x = c.getContext('2d'); return { c, x, buf: x.createImageData(FW, FH) }; };
        const back = mk(), front = mk();
        const baseLayer = document.createElement('canvas');
        baseLayer.width = W; baseLayer.height = H;
        drawBase(baseLayer.getContext('2d'));
        let frame = 0, last = 0, raf = 0;
        // The ball starts clean; over BIRTH_MS the smoke comes out round it.
        const BIRTH_MS = 6500, HOLD_MS = T_FIRE, born = performance.now(); // a clean beat, then the fire - slowly - and the glass lit by it

        function drawInside(cy, p, vis = 1) {
            if (art.current) {
                let reveal = 0.82;
                if (p) reveal = 0.82 + 0.18 * clamp01(1 - Math.hypot(p.x - CX, p.y - cy) / (R * 1.6));
                const a = art.current;
                // cover the glass: the crop's shorter side spans the sphere with a little to spare
                const scale = (R * 2 * 1.08) / Math.min(a.width, a.height);
                const w = a.width * scale, h = a.height * scale;
                ctx.globalAlpha = reveal * vis;
                ctx.drawImage(a, CX - w / 2, cy - h / 2, w, h);
                ctx.globalAlpha = vis;
                const g = ctx.createRadialGradient(CX, cy, R * 0.6, CX, cy, R);
                g.addColorStop(0, 'rgba(8,8,8,0)'); g.addColorStop(1, 'rgba(8,8,8,0.8)');
                ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
            } else {
                const now = performance.now();
                for (let k = 0; k < 16; k++) {
                    const ang = hash(k, 1) * Math.PI * 2, rad = 6 + hash(k, 2) * (R - 10);
                    const sx = CX + Math.cos(ang) * rad, sy = cy + Math.sin(ang) * rad;
                    const tw = still ? 0.8 : 0.55 + 0.45 * Math.sin(now * 0.002 + k * 1.7);
                    ctx.fillStyle = `rgba(234,234,234,${tw.toFixed(2)})`;
                    const big = hash(k, 3) > 0.7 ? 2 : 1;
                    ctx.fillRect(Math.round(sx), Math.round(sy), big, big);
                }
                const pulse = still ? 0 : Math.sin(now * 0.0025) * 1.5;
                ctx.fillStyle = rgb(BONE);
                sparkle(ctx, CX, cy - 2, 11 + pulse);
                if (card?.numeral) {
                    ctx.fillStyle = 'rgba(212,60,29,0.55)';
                    ctx.font = 'bold 10px "Space Mono", monospace'; ctx.textAlign = 'center';
                    ctx.fillText(card.numeral, CX, cy + R - 8);
                }
            }
        }

        function draw(t) {
            frame++;
            const p = pointer.current;
            const cy = CY;

            // ease-OUT: the first chunks come up with the stars, the last ones drift in slowly
            const u = clamp01((t - born - HOLD_MS) / BIRTH_MS);
            const grow = still ? 1 : 1 - (1 - u) * (1 - u);
            canvas.dataset.grow = grow.toFixed(2);
            renderCloud(back.buf, BACK, t, p, grow);
            back.x.putImageData(back.buf, 0, 0);
            ctx.clearRect(0, 0, W, H);
            ctx.drawImage(back.c, 0, 0, W, H);

            // The glass, its base and what is inside come up lit by the fire: their
            // alpha follows the fire's growth over its first half.
            const lit = still ? 1 : smooth(clamp01((grow - 0.02) / 0.5));
            const vis = lit;
            canvas.dataset.vis = vis.toFixed(2);
            ctx.globalAlpha = lit;
            ctx.drawImage(baseLayer, 0, 0);
            ctx.save();
            ctx.beginPath(); ctx.arc(CX, cy, R, 0, Math.PI * 2); ctx.clip();
            ctx.fillStyle = rgb(VOID); ctx.fillRect(0, 0, W, H);
            drawInside(cy, p, vis); ctx.globalAlpha = lit;
            ctx.save();
            ctx.beginPath();
            ctx.rect(0, 0, W, H);
            ctx.arc(CX - 1, cy + 1, R - 1, 0, Math.PI * 2, true);
            ctx.clip();
            ctx.fillStyle = rgb(BONE);
            ctx.beginPath(); ctx.arc(CX + 3, cy - 3, R - 1, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
            // faint reflections in the glass: a window's arc up left, a second
            // glint low right, and a warm smear of the fire low left - all very
            // faint, and up with the inside
            ctx.lineCap = 'round';
            ctx.globalAlpha = 0.16 * vis; ctx.strokeStyle = rgb(BONE); ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.arc(CX, cy, R - 7, Math.PI * 1.12, Math.PI * 1.42); ctx.stroke();
            ctx.globalAlpha = 0.08 * vis;
            ctx.beginPath(); ctx.arc(CX, cy, R - 5, Math.PI * 0.08, Math.PI * 0.3); ctx.stroke();
            ctx.globalAlpha = 0.1 * vis; ctx.strokeStyle = rgb(RED); ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(CX, cy, R - 6, Math.PI * 0.62, Math.PI * 0.86); ctx.stroke();
            ctx.globalAlpha = lit;
            ctx.restore();
            ctx.strokeStyle = rgb(BLOOD); ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.arc(CX, cy, R - 0.5, 0, Math.PI * 2); ctx.stroke();
            ctx.globalAlpha = 1;

            renderCloud(front.buf, FRONT, t, p, grow);
            front.x.putImageData(front.buf, 0, 0);
            ctx.drawImage(front.c, 0, 0, W, H);

            const all = ctx.getImageData(0, 0, W, H), px = all.data;
            for (let i = 0; i < px.length; i += 4) {
                if (px[i + 3] === 0) continue;
                const q = i >> 2;
                const g = (hash((q % W) + frame * 7, ((q / W) | 0) + frame * 13) - 0.5) * 26;
                px[i] = Math.max(0, Math.min(255, px[i] + g));
                px[i + 1] = Math.max(0, Math.min(255, px[i + 1] + g));
                px[i + 2] = Math.max(0, Math.min(255, px[i + 2] + g));
            }
            ctx.putImageData(all, 0, 0);
        }

        function loop(t) {
            if (t - last >= 1000 / FPS) { last = t; draw(t); }
            raf = requestAnimationFrame(loop);
        }
        const start = () => { if (!still && !raf) raf = requestAnimationFrame(loop); };
        const stop = () => { cancelAnimationFrame(raf); raf = 0; };
        const onVis = () => (document.hidden ? stop() : start());

        draw(performance.now());
        if (still) return undefined;
        start();
        document.addEventListener('visibilitychange', onVis);
        return () => { stop(); document.removeEventListener('visibilitychange', onVis); };
    }, [card?.id]);

    const toGame = (e) => {
        const r = e.currentTarget.getBoundingClientRect();
        return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
    };

    return (
        <>
            {/* Negative z: this canvas is a descendant of .we-body, which is a
                stacking context, so its z-index resolves INSIDE that context. At
                z-0 it painted over the body's static text (the tagline, the
                footer); at -z-10 it paints beneath everything in the body, and
                the body has no background of its own to hide it. */}
            <canvas
                ref={bgRef}
                data-layer="backdrop"
                aria-hidden="true"
                className="pointer-events-none fixed left-1/2 top-0 -z-10 -translate-x-1/2"
                style={{ imageRendering: 'pixelated' }}
            />
            <div className={`relative z-[1] mx-auto w-full max-w-[330px] sm:max-w-[390px] ${className}`} style={style || undefined}>
                <canvas
                    ref={ballRef}
                    width={W}
                    height={H}
                    data-mode={card ? 'card' : 'potential'}
                    data-layer="ball"
                    role="img"
                    aria-label={card ? `A crystal ball on its base, holding your last card, ${card.name}` : 'A crystal ball on its base, empty for now'}
                    onPointerMove={(e) => { pointer.current = toGame(e); }}
                    onPointerDown={(e) => { pointer.current = toGame(e); }}
                    onPointerLeave={() => { pointer.current = null; }}
                    onPointerCancel={() => { pointer.current = null; }}
                    className="block h-auto w-full touch-none select-none"
                    style={{ imageRendering: 'pixelated' }}
                />
            </div>
        </>
    );
}
