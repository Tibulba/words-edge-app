import React, { useEffect, useRef } from 'react';

/*
 * The crystal ball on the home screen. A sphere in a chunky block of a base,
 * in fumes, drawn on a 128 x 132 canvas and scaled up with smoothing off, so
 * it is pixel art by construction. Inside the glass: the last card you
 * unlocked, pixelated; or, before you have one, stars and a sparkle -
 * nothing but potential. The wordmark sits on the base, just below.
 *
 * Two clouds, for depth. A back cloud behind everything: darker, bigger
 * blobs, slower, bleeding out to the canvas edges. A front cloud over
 * everything, ball included: brighter, quicker, thinner, drawn plainly on top
 * so fumes cross the glass. Both are flat shapes with grain, like a
 * screenprint: a noise field cut into bands, its reach broken into lobes by a
 * slower noise so it reads as puffs and tendrils. Fog is computed at half
 * resolution and scaled up - chunkier, and a quarter of the work on a phone.
 * Move the pointer through it and it parts; near the glass, the card sharpens.
 *
 * prefers-reduced-motion gets one still frame. A hidden tab stops the loop.
 */

// Room for the fumes: the sphere stays 36 wide but gets 60px of canvas either
// side and 50px above, so the haze isn't cropped by the frame.
const W = 192, H = 146;         // canvas, in game pixels
const FW = 96, FH = 73;         // fog is computed at half resolution
const CX = 96, CY = 86, R = 36; // the sphere
const FPS = 30;

const VOID = [8, 8, 8];
const DEEP = [84, 14, 12];      // the back cloud's darkest band
const BLOOD = [122, 20, 16];
const RED = [212, 60, 29];
const BONE = [234, 234, 234];
const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;

// The two clouds. `reach` is how far from the sphere's centre fog may live,
// `below` how fast it thins under the sphere, `inside` its density over the
// glass, `lobe` the slow noise that breaks the field into puffs, `bands` the
// cuts from brightest down.
// Lobe floors stay well above zero: the slow noise shapes the fog, it doesn't
// delete it. A first cut gated to 0.15 left confetti - isolated cells, 34 of
// them on the glass - where fumes should be a continuous mass with soft holes.
const BACK = {
    reach: 100, below: 0.35, inside: 0.5, scale: 0.034, drift: 0.00022, swirl: 0.10, phase: 0,
    lobe: { scale: 0.028, floor: 0.45, gain: 0.9, speed: 0.00008 },
    bands: [[0.6, RED], [0.44, BLOOD], [0.31, DEEP]],
    repel: 0.5,
};
const FRONT = {
    reach: 80, below: 0.9, inside: 0.85, scale: 0.05, drift: 0.0004, swirl: 0.14, phase: 17.3,
    lobe: { scale: 0.036, floor: 0.4, gain: 1.1, speed: 0.00014 },
    bands: [[0.56, BONE], [0.42, RED], [0.34, BLOOD]],
    repel: 1.0,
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

// One cloud into an ImageData, at fog resolution. Coordinates are mapped to
// game pixels for the mask and the pointer, so both layers agree on where the
// sphere is.
function renderCloud(buf, P, t, p) {
    const z = buf.data;
    for (let fy = 0; fy < FH; fy++) {
        for (let fx = 0; fx < FW; fx++) {
            const i = (fy * FW + fx) * 4;
            const x = fx * 2 + 1, y = fy * 2 + 1;
            const dx = x - CX, dy = y - CY;
            const d = Math.sqrt(dx * dx + dy * dy);

            let m = clamp01((R + P.reach - d) / P.reach);
            if (y > CY + 10) m *= clamp01(1 - ((y - CY - 10) / (R + 40)) * P.below);
            const lobe = noise(x * P.lobe.scale + 3.7 + P.phase + t * P.lobe.speed, y * P.lobe.scale - t * P.lobe.speed * 1.6);
            m *= P.lobe.floor + P.lobe.gain * lobe;
            if (d < R) m *= P.inside;
            if (m <= 0.02) { z[i + 3] = 0; continue; }

            let nx = x * P.scale + P.phase + P.swirl * Math.sin(t * 0.0007 + y * 0.07);
            let ny = y * P.scale - t * P.drift;
            let density = 1;
            if (p) {
                const px = x - p.x, py = y - p.y;
                const pd = Math.sqrt(px * px + py * py);
                if (pd < 32) {
                    const v = (1 - pd / 32) * P.repel;
                    const k = (v * 1.6) / (pd || 1);
                    nx += px * k * 0.08; ny += py * k * 0.08;
                    density -= v * 0.7;
                }
            }
            const n = fbm(nx, ny) * m * density + (m - 0.5) * 0.1;

            let col = null;
            for (const [cut, c] of P.bands) { if (n > cut) { col = c; break; } }
            if (!col) { z[i + 3] = 0; continue; }
            z[i] = col[0]; z[i + 1] = col[1]; z[i + 2] = col[2]; z[i + 3] = 255;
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
// out of it rather than standing on a shelf. Render it to its own layer:
// the fade erases with destination-out, which would eat the back cloud if
// drawn straight onto the main canvas.
const BASE_TOP = CY + R - 6, BASE_BOTTOM = CY + R + 18; // 88 .. 112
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

    // grain
    ctx.strokeStyle = rgb(BONE); ctx.lineWidth = 1; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(CX - tw + 3, top + 5); ctx.lineTo(CX - bw + 6, bottom - 3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(CX - 14, bottom - 3); ctx.quadraticCurveTo(CX - 3, top + 8, CX + 9, bottom - 3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(CX + 18, top + 6); ctx.lineTo(CX + 23, bottom - 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(CX + 29, top + 10); ctx.lineTo(CX + 32, bottom - 6); ctx.stroke();

    // the dissolve: solid through the top third, gone by the bottom edge
    const g = ctx.createLinearGradient(0, top + 7, 0, bottom);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = g; ctx.fillRect(CX - bw - 2, top, (bw + 2) * 2, bottom - top + 2);
    ctx.globalCompositeOperation = 'source-over';
}

export default function CrystalBall({ card = null, className = '' }) {
    const canvasRef = useRef(null);
    const pointer = useRef(null);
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

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return undefined;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.imageSmoothingEnabled = false;
        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        // Each cloud is computed small, put to its own small canvas, and drawn
        // scaled up with smoothing off.
        const mk = () => { const c = document.createElement('canvas'); c.width = FW; c.height = FH; const x = c.getContext('2d'); return { c, x, buf: x.createImageData(FW, FH) }; };
        const back = mk(), front = mk();
        // The base is static, so it is drawn once to its own layer; its
        // dissolve erases with destination-out, which must not touch the clouds.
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

            // 1. The back cloud, behind everything.
            renderCloud(back.buf, BACK, t, p);
            back.x.putImageData(back.buf, 0, 0);
            ctx.clearRect(0, 0, W, H);
            ctx.drawImage(back.c, 0, 0, W, H);

            // 2. The base, then the sphere sitting in it.
            ctx.drawImage(baseLayer, 0, 0);
            ctx.save();
            ctx.beginPath(); ctx.arc(CX, cy, R, 0, Math.PI * 2); ctx.clip();
            ctx.fillStyle = rgb(VOID); ctx.fillRect(0, 0, W, H);
            drawInside(cy, p);
            // crescent: a white lune at the upper-right rim, drawn as a shape so it
            // paints only the sliver and never wipes what's inside the glass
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

            // 3. The front cloud, plainly over the lot - glass included.
            renderCloud(front.buf, FRONT, t, p);
            front.x.putImageData(front.buf, 0, 0);
            ctx.drawImage(front.c, 0, 0, W, H);

            // 4. Grain over everything, re-rolled each frame.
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
        <div className={`mx-auto w-full max-w-[330px] sm:max-w-[390px] ${className}`}>
            <canvas
                ref={canvasRef}
                width={W}
                height={H}
                data-mode={card ? 'card' : 'potential'}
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
    );
}
