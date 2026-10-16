import React, { useEffect, useRef } from 'react';

/*
 * The crystal ball on the home screen. A sphere on a stand, in a fog, drawn on
 * a 128 x 160 canvas and scaled up with smoothing off, so it is pixel art by
 * construction. Inside the glass: the last card you unlocked, pixelated; or,
 * before you have one, stars and a sparkle - nothing but potential. The
 * wordmark sits on the stand's base, just below the canvas.
 *
 * The fog is flat shapes with grain, like a screenprint, not smoke: a noise
 * field cut into three bands (dried blood, red, a white highlight). Its reach
 * is modulated by a slower noise so it breaks into lobes and loose puffs that
 * trail upward rather than a band, and patches of it are drawn a second time
 * clipped to the glass, so some sits in front of the ball. Move the pointer
 * through it and it parts; near the glass, the card sharpens. Grain re-rolls
 * every frame.
 *
 * prefers-reduced-motion gets one still frame. A hidden tab stops the loop.
 */

const W = 128, H = 160;        // canvas, in game pixels
const CX = 64, CY = 58, R = 36; // the sphere
const FPS = 30;

const VOID = [8, 8, 8];
const BLOOD = [122, 20, 16];
const RED = [212, 60, 29];
const BONE = [234, 234, 234];
const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;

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

// The stand: a cradle under the glass with two prongs up its sides, a
// tapered stem, and a flared base on the canvas floor for the wordmark to
// sit on. Void with a blood edge and a bone highlight, like the rest.
function drawStand(ctx) {
    const top = CY + R + 3, waist = 124, foot = 146;

    // cradle
    ctx.lineCap = 'round';
    ctx.strokeStyle = rgb(BLOOD); ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(CX, CY, R + 2, Math.PI * 0.24, Math.PI * 0.76); ctx.stroke();
    ctx.strokeStyle = rgb(BONE); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(CX, CY, R + 4.5, Math.PI * 0.32, Math.PI * 0.68); ctx.stroke();

    // prongs, one each side, reaching up the glass
    for (const side of [-1, 1]) {
        const a = Math.PI / 2 + side * Math.PI * 0.27;
        const bx = CX + Math.cos(a) * (R + 2), by = CY + Math.sin(a) * (R + 2);
        const tx = CX + Math.cos(a - side * 0.18) * (R - 6), ty = CY + Math.sin(a - side * 0.18) * (R - 6);
        ctx.fillStyle = rgb(VOID); ctx.strokeStyle = rgb(BLOOD); ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(bx - 3 * side, by + 2); ctx.lineTo(bx + 3 * side, by - 1); ctx.lineTo(tx, ty); ctx.closePath();
        ctx.fill(); ctx.stroke();
    }

    // stem
    ctx.fillStyle = rgb(VOID); ctx.strokeStyle = rgb(BLOOD); ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(CX - 8, top); ctx.lineTo(CX + 8, top);
    ctx.lineTo(CX + 5, waist); ctx.lineTo(CX + 13, foot);
    ctx.lineTo(CX - 13, foot); ctx.lineTo(CX - 5, waist);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = rgb(BONE); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(CX - 6, top + 3); ctx.lineTo(CX - 3.5, waist); ctx.lineTo(CX - 11, foot - 1); ctx.stroke();

    // base: a slab and a lip, three notches
    ctx.fillStyle = rgb(VOID); ctx.strokeStyle = rgb(BLOOD); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.rect(CX - 34, foot, 68, 7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.rect(CX - 40, foot + 7, 80, 5); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = rgb(BONE); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(CX - 32, foot + 0.5); ctx.lineTo(CX + 32, foot + 0.5); ctx.stroke();
    ctx.fillStyle = rgb(BLOOD);
    for (const nx of [-16, 0, 16]) ctx.fillRect(CX + nx - 1, foot + 3, 2, 2);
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

        // The fog is rendered once per frame to its own canvas so it can be
        // drawn twice: behind everything, and again clipped to the glass.
        const fogCanvas = document.createElement('canvas');
        fogCanvas.width = W; fogCanvas.height = H;
        const fogCtx = fogCanvas.getContext('2d');
        const fog = fogCtx.createImageData(W, H);
        const fz = fog.data;
        let frame = 0, last = 0, raf = 0;

        function drawInside(cy, p) {
            if (art.current) {
                let reveal = 0.5;
                if (p) reveal = 0.5 + 0.5 * clamp01(1 - Math.hypot(p.x - CX, p.y - cy) / (R * 1.6));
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
                for (let k = 0; k < 16; k++) {
                    const ang = hash(k, 1) * Math.PI * 2, rad = 6 + hash(k, 2) * (R - 10);
                    const sx = CX + Math.cos(ang) * rad, sy = cy + Math.sin(ang) * rad;
                    const tw = still ? 0.8 : 0.55 + 0.45 * Math.sin(performance.now() * 0.002 + k * 1.7);
                    ctx.fillStyle = `rgba(234,234,234,${tw.toFixed(2)})`;
                    const big = hash(k, 3) > 0.7 ? 2 : 1;
                    ctx.fillRect(Math.round(sx), Math.round(sy), big, big);
                }
                const pulse = still ? 0 : Math.sin(performance.now() * 0.0025) * 1.5;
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

            // 1. Fog field.
            for (let y = 0; y < H; y++) {
                for (let x = 0; x < W; x++) {
                    const i = (y * W + x) * 4;
                    const dx = x - CX, dy = y - CY;
                    const d = Math.sqrt(dx * dx + dy * dy);

                    // Reach: generous around the sphere, thinning gently down the
                    // stem. Then broken into lobes by a slow second noise, so it
                    // reads as puffs and tendrils, not a halo.
                    let m = clamp01((R + 54 - d) / 54);
                    if (y > CY + 12) m *= clamp01((CY + 54 - y) / 42);
                    const lobe = noise(x * 0.034 + 3.7 + t * 0.00012, y * 0.034 - t * 0.0002);
                    m *= 0.2 + 1.3 * lobe;

                    // Over the glass: patches near the rim, picked by a slower
                    // noise, so some fog drifts in front of the ball.
                    if (d < R) {
                        const over = noise(x * 0.05 + 9.1 - t * 0.00025, y * 0.05 + 4.3);
                        m = d < R * 0.3 ? 0 : (over > 0.5 ? 0.95 : 0) * clamp01((d - R * 0.3) / (R * 0.7));
                    }
                    if (m <= 0.02) { fz[i + 3] = 0; continue; }

                    let nx = x * 0.045 + 0.12 * Math.sin(t * 0.0007 + y * 0.07);
                    let ny = y * 0.045 - t * 0.00038;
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
                    const n = fbm(nx, ny) * m * density + (m - 0.5) * 0.06;

                    let col = null;
                    if (n > 0.58) col = BONE;
                    else if (n > 0.44) col = RED;
                    else if (n > 0.37) col = BLOOD;
                    if (!col) { fz[i + 3] = 0; continue; }
                    fz[i] = col[0]; fz[i + 1] = col[1]; fz[i + 2] = col[2]; fz[i + 3] = 255;
                }
            }
            fogCtx.putImageData(fog, 0, 0);

            // 2. Behind: all the fog.
            ctx.clearRect(0, 0, W, H);
            ctx.drawImage(fogCanvas, 0, 0);

            // 3. The sphere, and what's inside it.
            const cy = CY;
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

            // 4. The stand, over the sphere's foot.
            drawStand(ctx);

            // 5. In front: the fog again, only where it falls on the glass.
            ctx.save();
            ctx.beginPath(); ctx.arc(CX, cy, R, 0, Math.PI * 2); ctx.clip();
            ctx.drawImage(fogCanvas, 0, 0);
            ctx.restore();

            // 6. Grain over everything, re-rolled each frame.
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
        <div className={`mx-auto w-[220px] sm:w-[260px] ${className}`}>
            <canvas
                ref={canvasRef}
                width={W}
                height={H}
                data-mode={card ? 'card' : 'potential'}
                role="img"
                aria-label={card ? `A crystal ball on its stand, holding your last card, ${card.name}` : 'A crystal ball on its stand, empty for now'}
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
