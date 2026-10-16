import React, { useEffect, useRef } from 'react';

/*
 * The crystal ball on the home screen. A sphere in a rising haze, drawn on a
 * 128 x 128 canvas and scaled up with smoothing off, so it is pixel art by
 * construction. Inside: the last card you unlocked, pixelated through the
 * glass; or, before you have one, stars and a sparkle - nothing but potential.
 *
 * The haze is flat shapes with grain, like a screenprint, not smoke: a noise
 * field cut into three bands (dried blood, red, a white highlight) and masked
 * to a plume that hugs the sphere and climbs. Move the pointer through it and
 * it parts; near the glass, the card sharpens. Grain re-rolls every frame.
 *
 * prefers-reduced-motion gets one still frame. A hidden tab stops the loop.
 */

const S = 128;                 // canvas side, in game pixels
const CX = 64, CY = 72, R = 38; // the sphere
const FPS = 30;

const VOID = [8, 8, 8];
const BLOOD = [122, 20, 16];
const RED = [212, 60, 29];
const BONE = [234, 234, 234];

// ── Noise ───────────────────────────────────────────────────────────────────
// Integer hash -> [0,1). Cheap, deterministic, good enough for haze and grain.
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
// Three octaves: broad shapes, then detail, then a little fizz.
function fbm(x, y) {
    return 0.55 * noise(x, y) + 0.3 * noise(x * 2.1 + 7.3, y * 2.1 + 3.1) + 0.15 * noise(x * 4.3 + 11.7, y * 4.3 + 5.9);
}
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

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

export default function CrystalBall({ card = null, className = '' }) {
    const canvasRef = useRef(null);
    const pointer = useRef(null);  // {x, y} in game pixels, or null
    const art = useRef(null);      // the card's art, pixelated to a small canvas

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

        const haze = ctx.createImageData(S, S);
        const hz = haze.data;
        let frame = 0, last = 0, raf = 0;

        function draw(t) {
            frame++;
            const p = pointer.current;

            // 1. Haze, pixel by pixel into an ImageData.
            for (let y = 0; y < S; y++) {
                for (let x = 0; x < S; x++) {
                    const i = (y * S + x) * 4;
                    const dx = x - CX, dy = y - CY;
                    const d = Math.sqrt(dx * dx + dy * dy);

                    // Where haze may live: a band around the sphere, thick above and
                    // beside it, thinning quickly below. A little is allowed over the
                    // glass itself, so the gas reads as in front of the ball.
                    let m = clamp01((R + 46 - d) / 46);
                    if (y > CY + 6) m *= clamp01((CY + 30 - y) / 24);
                    if (d < R) m *= d < R * 0.55 ? 0 : clamp01((d - R * 0.55) / (R * 0.45)) * 0.55;
                    if (m <= 0.02) { hz[i + 3] = 0; continue; }

                    // Sample coordinates: drift upward, swirl a little, and part
                    // around the pointer.
                    let nx = x * 0.045 + 0.12 * Math.sin(t * 0.0007 + y * 0.07);
                    let ny = y * 0.045 - t * 0.00035;
                    let density = 1;
                    if (p) {
                        const px = x - p.x, py = y - p.y;
                        const pd = Math.sqrt(px * px + py * py);
                        if (pd < 30) {
                            const v = 1 - pd / 30;
                            const k = (v * 1.6) / (pd || 1);
                            nx += px * k * 0.08; ny += py * k * 0.08;
                            density -= v * 0.7;
                        }
                    }
                    const n = fbm(nx, ny) * m * density + (m - 0.5) * 0.08;

                    // Bands. Lower cuts mean more gas; the reference is generous with it.
                    let col = null;
                    if (n > 0.58) col = BONE;
                    else if (n > 0.44) col = RED;
                    else if (n > 0.37) col = BLOOD;
                    if (!col) { hz[i + 3] = 0; continue; }
                    hz[i] = col[0]; hz[i + 1] = col[1]; hz[i + 2] = col[2]; hz[i + 3] = 255;
                }
            }
            ctx.clearRect(0, 0, S, S);
            ctx.putImageData(haze, 0, 0);

            // 2. The sphere: void, a blood rim, a white crescent top-right.
            const bob = still ? 0 : Math.sin(t * 0.0012) * 1.2;
            const cy = CY + bob;
            ctx.save();
            ctx.beginPath(); ctx.arc(CX, cy, R, 0, Math.PI * 2); ctx.clip();
            ctx.fillStyle = `rgb(${VOID})`; ctx.fillRect(0, 0, S, S);

            // 3. Inside: the card through the glass, or potential.
            if (art.current) {
                // Sharper the closer the pointer is to the glass.
                let reveal = 0.5;
                if (p) { const pd = Math.hypot(p.x - CX, p.y - cy); reveal = 0.5 + 0.5 * clamp01(1 - pd / (R * 1.6)); }
                ctx.globalAlpha = reveal;
                const a = art.current;
                const scale = (R * 2 * 1.15) / a.height;
                const w = a.width * scale, h = a.height * scale;
                ctx.drawImage(a, CX - w / 2, cy - h / 2, w, h);
                ctx.globalAlpha = 1;
                // vignette so the card sits inside the glass rather than on it
                const g = ctx.createRadialGradient(CX, cy, R * 0.45, CX, cy, R);
                g.addColorStop(0, 'rgba(8,8,8,0)'); g.addColorStop(1, 'rgba(8,8,8,0.9)');
                ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
            } else {
                // stars, fixed positions, breathing
                for (let k = 0; k < 16; k++) {
                    const ang = hash(k, 1) * Math.PI * 2, rad = 6 + hash(k, 2) * (R - 10);
                    const sx = CX + Math.cos(ang) * rad, sy = cy + Math.sin(ang) * rad;
                    const tw = still ? 0.8 : 0.55 + 0.45 * Math.sin(t * 0.002 + k * 1.7);
                    ctx.fillStyle = `rgba(234,234,234,${tw.toFixed(2)})`;
                    ctx.fillRect(Math.round(sx), Math.round(sy), hash(k, 3) > 0.7 ? 2 : 1, hash(k, 3) > 0.7 ? 2 : 1);
                }
                const pulse = still ? 0 : Math.sin(t * 0.0025) * 1.5;
                ctx.fillStyle = `rgb(${BONE})`;
                sparkle(ctx, CX, cy - 2, 11 + pulse);
                // and the numeral of a card that has no art yet, faint
                if (card?.numeral) {
                    ctx.fillStyle = 'rgba(212,60,29,0.55)';
                    ctx.font = 'bold 10px "Space Mono", monospace'; ctx.textAlign = 'center';
                    ctx.fillText(card.numeral, CX, cy + R - 8);
                }
            }

            // crescent: a white lune at the upper-right rim. Drawn as a shape -
            // the white disc clipped to OUTSIDE an offset void disc - so it
            // paints only the sliver and never wipes what's inside the glass.
            // (The first cut filled the void disc over the interior and erased
            // the stars; this doesn't.)
            ctx.save();
            ctx.beginPath();
            ctx.rect(0, 0, S, S);                                   // clockwise
            ctx.arc(CX - 1, cy + 1, R - 1, 0, Math.PI * 2, true);  // anticlockwise: punch the hole
            ctx.clip();
            ctx.fillStyle = `rgb(${BONE})`;
            ctx.beginPath(); ctx.arc(CX + 3, cy - 3, R - 1, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
            ctx.restore();
            ctx.strokeStyle = `rgb(${BLOOD})`; ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.arc(CX, cy, R - 0.5, 0, Math.PI * 2); ctx.stroke();

            // 4. Grain over everything, re-rolled each frame.
            const all = ctx.getImageData(0, 0, S, S), px = all.data;
            for (let i = 0; i < px.length; i += 4) {
                if (px[i + 3] === 0) continue;
                const g = (hash(((i >> 2) % S) + frame * 7, (((i >> 2) / S) | 0) + frame * 13) - 0.5) * 26;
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

    // Pointer, in game pixels. Touch and mouse both arrive as pointer events.
    const toGame = (e) => {
        const r = e.currentTarget.getBoundingClientRect();
        return { x: ((e.clientX - r.left) / r.width) * S, y: ((e.clientY - r.top) / r.height) * S };
    };

    return (
        <div className={`mx-auto w-[220px] sm:w-[260px] ${className}`}>
            <canvas
                ref={canvasRef}
                width={S}
                height={S}
                data-mode={card ? 'card' : 'potential'}
                role="img"
                aria-label={card ? `A crystal ball holding your last card, ${card.name}` : 'A crystal ball, empty for now'}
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
