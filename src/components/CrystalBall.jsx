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

const W = 192, H = 146;         // the ball canvas, in game pixels
const FW = 96, FH = 73;         // its fog is computed at half resolution
const CX = 96, CY = 86, R = 36; // the sphere
const FPS = 30;

const VOID = [8, 8, 8];
const DEEPER = [46, 9, 8];      // the backdrop's faintest band
const DEEP = [84, 14, 12];
const BLOOD = [122, 20, 16];
const RED = [212, 60, 29];
const BONE = [234, 234, 234];
const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;

// The ball's two clouds. `inside` is how much falls across the glass - kept
// low on both now the backdrop carries the atmosphere; the glass should read.
const BACK = {
    reach: 90, below: 0.35, inside: 0.3, scale: 0.034, drift: 0.00022, swirl: 0.10, phase: 0,
    lobe: { scale: 0.028, floor: 0.45, gain: 0.9, speed: 0.00008 },
    bands: [[0.6, RED], [0.44, BLOOD], [0.31, DEEP]],
    repel: 0.5,
};
const FRONT = {
    reach: 76, below: 0.9, inside: 0.9, scale: 0.05, drift: 0.0004, swirl: 0.14, phase: 17.3,
    lobe: { scale: 0.036, floor: 0.4, gain: 1.1, speed: 0.00014 },
    bands: [[0.56, BONE], [0.42, RED], [0.34, BLOOD]],
    repel: 1.0,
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
const BACKDROP = {
    maxWidth: 1080, fps: 12,
    ambient: 0.4, focusGain: 0.7, focusRadius: 0.5,
    scale: 0.07, drift: 0.00012, swirl: 0.08,
    lobe: { scale: 0.05, floor: 0.5, gain: 0.75, speed: 0.00005 },
    bands: [[0.7, RED], [0.56, BLOOD], [0.44, DEEP], [0.28, DEEPER]],
    repel: 0.75, repelPx: 170, // the pointer parts the haze over this radius, in screen px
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
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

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

function cut(bands, n) {
    for (const [c, col] of bands) if (n > c) return col;
    return null;
}

// One of the ball's clouds into an ImageData at fog resolution; coordinates
// mapped to game pixels so the mask and the pointer agree on the sphere.
function renderCloud(buf, P, t, p) {
    const z = buf.data;
    for (let fy = 0; fy < FH; fy++) {
        for (let fx = 0; fx < FW; fx++) {
            const i = (fy * FW + fx) * 4;
            const x = fx * 2 + 1, y = fy * 2 + 1;
            const d = Math.hypot(x - CX, y - CY);

            let m = clamp01((R + P.reach - d) / P.reach);
            if (y > CY + 10) m *= clamp01(1 - ((y - CY - 10) / (R + 40)) * P.below);
            const lobe = noise(x * P.lobe.scale + 3.7 + P.phase + t * P.lobe.speed, y * P.lobe.scale - t * P.lobe.speed * 1.6);
            m *= P.lobe.floor + P.lobe.gain * lobe;
            // Across the glass only where a lobe is strong: whole wisps, not a
            // thin scatter. Thinning every cell by `inside` left dim dust over
            // the sphere that read as faded.
            const onGlass = d < R;
            if (onGlass) m *= P.inside * smooth(clamp01((lobe - 0.5) / 0.25));
            if (m <= 0.02) { z[i + 3] = 0; continue; }

            const rp = repel(x, y, p, 52, P.repel);
            const nx = x * P.scale + P.phase + P.swirl * Math.sin(t * 0.0007 + y * 0.07) + rp.dx;
            const ny = y * P.scale - t * P.drift + rp.dy;
            const n = fbm(nx, ny) * m * rp.density + (m - 0.5) * 0.1;

            const col = cut(P.bands, n);
            if (!col) { z[i + 3] = 0; continue; }
            // and only the bright bands cross it - the dark one over black glass is a smudge
            if (onGlass && col !== BONE && col !== RED) { z[i + 3] = 0; continue; }
            z[i] = col[0]; z[i + 1] = col[1]; z[i + 2] = col[2]; z[i + 3] = 255;
        }
    }
}

// The backdrop into an ImageData of cols x rows cells. `focus` is the ball's
// centre and radius in cell units; `p` the pointer in cell units or null;
// `k` is the cell's size relative to the 5px reference, so noise sampled at
// (x * k, y * k) has the same grain in screen pixels on every screen.
function renderBackdrop(buf, cols, rows, t, focus, p, frame, k) {
    const z = buf.data;
    const P = BACKDROP;
    const repelR = P.repelPx / (5 * k);
    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
            const i = (y * cols + x) * 4;
            const sx = x * k, sy = y * k; // in reference cells (5 screen px)
            const fd = focus ? Math.hypot(x - focus.x, y - focus.y) / focus.r : 2;
            const lobe = noise(sx * P.lobe.scale + 1.3 + t * P.lobe.speed, sy * P.lobe.scale - t * P.lobe.speed * 1.4);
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
            if (m <= 0.02) { z[i + 3] = 0; continue; }

            const rp = repel(x, y, p, repelR, P.repel);
            const nx = sx * P.scale + P.swirl * Math.sin(t * 0.0005 + sy * 0.05) + rp.dx;
            const ny = sy * P.scale - t * P.drift + rp.dy;
            // Additive, not multiplied: the mask shifts the whole field up or down.
            // Faint regions (m ~ 0.3) still put about half their cells into the
            // lowest band; the ball's focus lifts the field into the brighter
            // ones. Multiplying, as the ball's clouds do, caps faint regions at
            // ~0.13 - below every cut - so ambient haze could never appear.
            const n = fbm(nx, ny) * rp.density + (m - 0.5);

            let col = cut(P.bands, n);
            if (!col) { z[i + 3] = 0; continue; }
            // Brightness belongs at the ball. Below it the haze keeps to the two
            // faint bands, so the buttons and the small type sit on something
            // dark enough to read against.
            if (focus && y > focus.y + focus.r * 0.6 && (col === RED || col === BLOOD)) col = DEEP;
            // light grain, so the big cells don't read as flat
            const g = (hash(x + frame * 7, y + frame * 13) - 0.5) * 14;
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

export default function CrystalBall({ card = null, className = '' }) {
    const ballRef = useRef(null);
    const bgRef = useRef(null);
    const pointer = useRef(null);     // over the ball, in game pixels
    const art = useRef(null);

    // The card's art, downsampled once to something the sphere can hold.
    useEffect(() => {
        art.current = null;
        if (!card?.art) return undefined;
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
            const w = 44, h = Math.round(w * (img.naturalHeight / img.naturalWidth)) || 66;
            const c = document.createElement('canvas');
            c.width = w; c.height = h;
            const x = c.getContext('2d');
            x.imageSmoothingEnabled = false;
            x.drawImage(img, 0, 0, w, h);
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
        let bp = null; // pointer, in cell units

        function size() {
            const b = ballRef.current?.getBoundingClientRect();
            cellPx = b && b.width ? b.width / W : 2;
            const band = Math.min(window.innerWidth, BACKDROP.maxWidth);
            cols = Math.max(48, Math.floor(band / cellPx));
            rows = Math.ceil(window.innerHeight / cellPx);
            canvas.width = cols; canvas.height = rows;
            // whole cells on screen: the CSS box is exactly cols x rows cells, so
            // nothing is resampled and the backdrop's pixel equals the ball's
            canvas.style.width = `${cols * cellPx}px`;
            canvas.style.height = `${rows * cellPx}px`;
            left = (window.innerWidth - cols * cellPx) / 2;
            buf = ctx.createImageData(cols, rows);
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
            renderBackdrop(buf, cols, rows, t, f, bp, frame, cellPx / 5);
            ctx.putImageData(buf, 0, 0);
            canvas.dataset.ms = (performance.now() - t0).toFixed(1); // render cost, readable from devtools
        }
        function loop(t) {
            if (t - last >= 1000 / BACKDROP.fps) { last = t; draw(t); }
            raf = requestAnimationFrame(loop);
        }
        const start = () => { if (!still && !raf) raf = requestAnimationFrame(loop); };
        const stop = () => { cancelAnimationFrame(raf); raf = 0; };
        const onVis = () => (document.hidden ? stop() : start());
        const onResize = () => { size(); draw(performance.now()); };
        const onMove = (e) => { bp = { x: (e.clientX - left) / cellPx, y: e.clientY / cellPx }; };
        const onLeave = () => { bp = null; };

        size();
        draw(performance.now());
        if (still) { window.addEventListener('resize', onResize); return () => window.removeEventListener('resize', onResize); }
        start();
        window.addEventListener('resize', onResize);
        window.addEventListener('pointermove', onMove, { passive: true });
        document.addEventListener('pointerleave', onLeave);
        document.addEventListener('visibilitychange', onVis);
        return () => {
            stop();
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

        function drawInside(cy, p) {
            if (art.current) {
                let reveal = 0.55;
                if (p) reveal = 0.55 + 0.45 * clamp01(1 - Math.hypot(p.x - CX, p.y - cy) / (R * 1.6));
                const a = art.current;
                const scale = (R * 2 * 1.15) / a.height;
                const w = a.width * scale, h = a.height * scale;
                ctx.globalAlpha = reveal;
                ctx.drawImage(a, CX - w / 2, cy - h / 2, w, h);
                ctx.globalAlpha = 1;
                const g = ctx.createRadialGradient(CX, cy, R * 0.45, CX, cy, R);
                g.addColorStop(0, 'rgba(8,8,8,0)'); g.addColorStop(1, 'rgba(8,8,8,0.9)');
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

            renderCloud(back.buf, BACK, t, p);
            back.x.putImageData(back.buf, 0, 0);
            ctx.clearRect(0, 0, W, H);
            ctx.drawImage(back.c, 0, 0, W, H);

            ctx.drawImage(baseLayer, 0, 0);
            ctx.save();
            ctx.beginPath(); ctx.arc(CX, cy, R, 0, Math.PI * 2); ctx.clip();
            ctx.fillStyle = rgb(VOID); ctx.fillRect(0, 0, W, H);
            drawInside(cy, p);
            ctx.save();
            ctx.beginPath();
            ctx.rect(0, 0, W, H);
            ctx.arc(CX - 1, cy + 1, R - 1, 0, Math.PI * 2, true);
            ctx.clip();
            ctx.fillStyle = rgb(BONE);
            ctx.beginPath(); ctx.arc(CX + 3, cy - 3, R - 1, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
            ctx.restore();
            ctx.strokeStyle = rgb(BLOOD); ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.arc(CX, cy, R - 0.5, 0, Math.PI * 2); ctx.stroke();

            renderCloud(front.buf, FRONT, t, p);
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
            <div className={`relative z-[1] mx-auto w-full max-w-[330px] sm:max-w-[390px] ${className}`}>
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
