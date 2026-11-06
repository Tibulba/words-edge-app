import React, { useEffect, useRef } from 'react';
import { COL, MATS, wall, hash } from '../lib/brickwork';

/*
 * The duel's grid and shields, in brick: the same wall the tower is built of
 * (lib/brickwork.js), so the two modes look cut from one stone.
 *
 * A grid cell is a 16 x 16 block of wall. Nothing known about it: a wall in
 * the dark. One of your shields: the wall lit and framed, a shield of red
 * brick standing in it. A broken shield: the wall gone to ash and knocked
 * about, the shield grey and cracked through. A miss: a hole punched in the
 * dark wall, and nothing behind it.
 *
 * Each is painted once on a tiny canvas and scaled up with hard edges. The
 * grid's widths in Duel.jsx are chosen so a cell is a whole number of screen
 * pixels to an art pixel (32, 48, 64, 80 px).
 */
export const CELL_ART = 16;
const SHIELD = ['#########', '#########', '#########', '#########', '#########', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....'];
export const SHIELD_W = 9, SHIELD_H = SHIELD.length;
// three courses and a tip: bed joints at rows 2, 5 and 8, the upright joints half a brick out of step
const joint = (x, y) => y === 2 || y === 5 || y === 8 || ((y < 2 || (y > 5 && y < 8)) && x === 4) || (y > 2 && y < 5 && (x === 2 || x === 6));
// what a shot takes out of it: a crack top to bottom, and one brick
const GONE = new Set(['4,0', '5,1', '4,2', '3,3', '4,4', '5,5', '4,6', '3,7', '4,8', '4,9', '7,3', '8,3', '7,4', '8,4']);

export function paintShield(g, x0, y0, broken = false) {
    for (let y = 0; y < SHIELD_H; y++) {
        for (let x = 0; x < SHIELD_W; x++) {
            if (SHIELD[y][x] !== '#' || (broken && GONE.has(`${x},${y}`))) continue;
            g.fillStyle = joint(x, y) ? (broken ? COL.slate : COL.blood) : (broken ? COL.grey : COL.red);
            g.fillRect(x0 + x, y0 + y, 1, 1);
        }
    }
}

export function paintCell(g, mark, seed = 0) {
    const n = CELL_ART, m = mark === 'shield' ? MATS.lit : mark === 'broken' ? MATS.ruin : MATS.night;
    wall(g, n, n, m, seed);
    g.fillStyle = m.edge; g.fillRect(0, 0, n, 1); g.fillRect(0, 0, 1, n); // the cornice, the lit edge
    if (mark === 'shield') {
        g.fillStyle = COL.ember; g.fillRect(0, 0, n, 1); g.fillRect(0, n - 1, n, 1); g.fillRect(0, 0, 1, n); g.fillRect(n - 1, 0, 1, n);
        paintShield(g, 4, 3, false);
    } else if (mark === 'broken') {
        g.fillStyle = COL.void; // knocked about: bites out of the edges
        for (let i = 0; i < 5; i++) {
            const along = Math.floor(hash(seed + i, 5) * (n - 3)), sideways = hash(seed + i, 11) < 0.5;
            const far = hash(seed + i, 17) < 0.5 ? 0 : n - 2;
            g.fillRect(sideways ? along : far, sideways ? far : along, sideways ? 3 : 2, sideways ? 2 : 3);
        }
        paintShield(g, 4, 3, true);
    } else if (mark === 'miss') {
        g.fillStyle = COL.deep; g.fillRect(6, 5, 4, 6); g.fillRect(4, 7, 8, 2); g.fillRect(5, 6, 6, 4); // the broken edge of the hole
        g.fillStyle = COL.void; g.fillRect(6, 6, 4, 4); g.fillRect(5, 7, 6, 2);                          // the hole through the wall
        g.fillStyle = COL.blood; g.fillRect(5, 6, 1, 1); g.fillRect(10, 9, 1, 1);                         // where it is freshly chipped
        g.fillStyle = COL.deep; g.fillRect(4, 12, 2, 1); g.fillRect(10, 13, 1, 1);                        // what fell out
    }
}

/* One cell of the grid: fills its (square) parent. */
export function BrickCell({ mark = null, seed = 0 }) {
    const ref = useRef(null);
    useEffect(() => {
        const c = ref.current;
        if (!c) return;
        c.width = CELL_ART; c.height = CELL_ART;
        paintCell(c.getContext('2d'), mark, seed);
    }, [mark, seed]);
    return <canvas ref={ref} aria-hidden="true" className="absolute inset-0 h-full w-full" style={{ imageRendering: 'pixelated' }} />;
}

/* A shield on its own, `scale` screen pixels to an art pixel: the count in the duel's footer. */
export function BrickShield({ broken = false, scale = 2, className = '' }) {
    const ref = useRef(null);
    useEffect(() => {
        const c = ref.current;
        if (!c) return;
        c.width = SHIELD_W; c.height = SHIELD_H;
        paintShield(c.getContext('2d'), 0, 0, broken);
    }, [broken]);
    return <canvas ref={ref} aria-hidden="true" className={className} style={{ width: SHIELD_W * scale, height: SHIELD_H * scale, imageRendering: 'pixelated' }} />;
}
