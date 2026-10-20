import React, { useEffect, useRef } from 'react';
import { field } from './CrystalBall';

/*
 * The eye on the gate, in the crystal ball's pixels and palette. An almond
 * of lid; inside it the same smoke the ball is made of, turned slowly about
 * the pupil and cut into the ball's bands, so the iris is a small vortex of
 * ember and blood; a pupil that breathes; a gaze that drifts, as if it were
 * looking round the room - or, where there is a pointer, follows it: the
 * gaze turns toward the cursor and eases after it, and goes back to
 * wandering a few seconds after the cursor leaves; a glint of bone; a blink
 * every few seconds. The white of the eye is dark and faintly veined. Drawn
 * each frame on a tiny canvas scaled up with crisp edges.
 */
const COLS = 72, ROWS = 44, SCALE = 3;
const VOID = [8, 8, 8], DEEPER = [46, 9, 8], DEEP = [84, 14, 12], BLOOD = [122, 20, 16], RED = [212, 60, 29], BONE = [234, 234, 234];
const BANDS = [VOID, DEEPER, DEEP, BLOOD, RED];

export default function GateEye({ className = '' }) {
    const ref = useRef(null);
    useEffect(() => {
        const canvas = ref.current;
        if (!canvas) return undefined;
        const ctx = canvas.getContext('2d');
        canvas.width = COLS; canvas.height = ROWS;
        const img = ctx.createImageData(COLS, ROWS);
        const d = img.data;
        const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        const t0 = performance.now();
        let nextBlink = t0 + 2200 + Math.random() * 2500;
        let blinkAt = -1;
        let raf = 0;
        // the pointer, in gaze units (-1..1 across, -1..1 down, from the eye's centre); null when none
        let aim = null;
        let aimSeen = 0;
        let look = { x: 0, y: 0 }; // where the gaze is now (eased)
        const onMove = (e) => {
            const r = canvas.getBoundingClientRect();
            const ex = r.left + r.width / 2, ey = r.top + r.height / 2;
            // the whole window's width is the eye's full turn, so it reads from anywhere on screen
            aim = { x: Math.max(-1, Math.min(1, (e.clientX - ex) / (window.innerWidth * 0.5))), y: Math.max(-1, Math.min(1, (e.clientY - ey) / (window.innerHeight * 0.5))) };
            aimSeen = performance.now();
        };
        const onLeave = () => { aim = null; };
        window.addEventListener('pointermove', onMove);
        document.addEventListener('pointerleave', onLeave);
        document.addEventListener('mouseleave', onLeave);

        const cx = COLS / 2 - 0.5, cy = ROWS / 2 - 0.5, rx = COLS * 0.47;
        const ri = ROWS * 0.31; // the iris, in cells

        const frame = (now) => {
            const t = (now - t0) / 1000;
            // the lids: shut for a few frames, now and then
            if (!still && now >= nextBlink) { blinkAt = now; nextBlink = now + 3200 + Math.random() * 4200; }
            let open = 1;
            if (blinkAt > 0) {
                const b = (now - blinkAt) / 280;
                if (b < 1) open = b < 0.4 ? 1 - (b / 0.4) * 0.94 : 0.06 + ((b - 0.4) / 0.6) * 0.94;
            }
            const ry = ROWS * 0.46 * open;
            // the gaze wanders; the pupil breathes
            // the gaze: toward the pointer while there is one (and for a few seconds after), else wandering
            const wx = still ? 0 : Math.sin(t * 0.31) * 0.22 + Math.sin(t * 0.09 + 1) * 0.1;
            const wy = still ? 0 : Math.cos(t * 0.23) * 0.14;
            const following = aim && now - aimSeen < 4000;
            const tx = following ? aim.x * 0.6 : wx, ty = following ? aim.y * 0.42 : wy;
            // it turns slowly: a heavy eye, not a cursor
            look = { x: look.x + (tx - look.x) * 0.035, y: look.y + (ty - look.y) * 0.035 };
            const gx = look.x, gy = look.y;
            const dil = 0.42 + (still ? 0 : 0.09 * Math.sin(t * 0.9) + 0.05 * Math.sin(t * 2.3));
            const icx = cx + gx * rx * 0.45, icy = cy + gy * ROWS * 0.16;
            const inside = (x, y) => { const u = (x - cx) / rx, v = (y - cy) / (ry || 0.001); return Math.abs(u) < 1 && Math.abs(v) < 1 - u * u; };
            const glintX = Math.round(icx - dil * ri * 0.55), glintY = Math.round(icy - dil * ri * 0.6);
            for (let y = 0; y < ROWS; y++) {
                for (let x = 0; x < COLS; x++) {
                    let c = VOID;
                    const inn = inside(x, y);
                    if (inn) {
                        const dx = x - icx, dy = y - icy;
                        const r = Math.hypot(dx, dy) / ri;
                        if (r < dil) {
                            c = VOID; // the pupil
                        } else if (r < 1) {
                            // the iris: smoke turned about the pupil, cut into the ball's bands
                            const ang = Math.atan2(dy, dx);
                            const f = field(ang * 1.4 + t * 0.22 + r * 1.6, r * 3.2 - t * 0.3, 0.6);
                            const g = f * 0.8 + (1 - r) * 0.42;
                            c = BANDS[g < 0.34 ? 1 : g < 0.5 ? 2 : g < 0.68 ? 3 : 4];
                            if (r > 0.9) c = RED;            // the iris rim
                            else if (r < dil + 0.09) c = BLOOD; // the pupil's edge
                        } else {
                            // the white: dark, faintly veined
                            const f = field(x * 0.08 + t * 0.04, y * 0.11, 0.85);
                            c = f > 0.64 ? DEEP : f > 0.52 ? DEEPER : VOID;
                        }
                        // the lid's edge
                        if (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)) c = RED;
                        else if (x === glintX && y === glintY && open > 0.5) c = BONE; // the glint
                    } else if (inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1)) {
                        c = DEEPER; // a breath of glow round the lid
                    }
                    const i = (y * COLS + x) * 4;
                    d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
                }
            }
            ctx.putImageData(img, 0, 0);
            if (!still) raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);
        return () => { cancelAnimationFrame(raf); window.removeEventListener('pointermove', onMove); document.removeEventListener('pointerleave', onLeave); document.removeEventListener('mouseleave', onLeave); };
    }, []);
    return (
        <canvas
            ref={ref}
            aria-hidden="true"
            className={`block max-w-full ${className}`}
            style={{ width: COLS * SCALE, height: ROWS * SCALE, imageRendering: 'pixelated' }}
        />
    );
}
