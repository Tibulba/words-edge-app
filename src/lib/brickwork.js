/*
 * Brickwork in pixels: one painter for every wall in the game, so they are
 * all cut from the same stone - the tower's storeys (lab/towerScene.js) and
 * the duel's grid and shields (components/BrickArt.jsx).
 *
 * A wall is courses of bricks laid half a brick out of step, with one-cell
 * joints. A material says what it is made of: `base` the brick, `line` the
 * joint, `tint` a few bricks a shade off (so a wall is not a flat pattern),
 * `bevel` a lit top edge on each block (dressed stone), `checker` every other
 * brick in a second colour (motley), `specks` embers in glass, `edge` the cornice and lit side the caller draws round a block.
 * `bw` x `bh` is one brick, in cells.
 */
export const COL = {
    void: '#000000', dusk: '#1a0504', deeper: '#2e0908', warm: '#3f0b0a', deep: '#540e0c', blood: '#7a1410', ember: '#a52a17',
    red: '#d43c1d', bone: '#eaeaea', grey: '#8d8d8d', ash: '#1d1d1d', ashHi: '#343434', slate: '#4a4a4a',
};
export const MATS = {
    mud: { base: COL.deeper, line: COL.void, tint: COL.warm, edge: COL.deep, word: COL.ember, bw: 6, bh: 3 },
    stone: { base: COL.deeper, line: COL.void, tint: COL.warm, bevel: COL.deep, edge: COL.blood, word: COL.red, bw: 11, bh: 5 },
    glass: { base: COL.void, line: COL.deeper, edge: COL.blood, word: COL.bone, bw: 15, bh: 6, specks: COL.blood },
    ash: { base: COL.ash, line: COL.void, tint: COL.ashHi, edge: COL.ashHi, word: COL.grey, bw: 6, bh: 3 },
    // the Fool's folly: every other brick blood, the words in bone
    motley: { base: COL.deeper, line: COL.void, checker: COL.blood, edge: COL.ember, word: COL.bone, bw: 6, bh: 3 },
    // a wall in the dark: the duel's grid, before anything is known about a cell
    night: { base: COL.dusk, line: COL.void, tint: COL.deeper, edge: COL.deeper, bw: 5, bh: 2 },
    // the same wall, lit: where one of your shields stands
    lit: { base: COL.deeper, line: COL.void, tint: COL.warm, edge: COL.blood, bw: 5, bh: 2 },
    // and fallen
    ruin: { base: COL.ash, line: COL.void, tint: COL.ashHi, edge: COL.ashHi, bw: 5, bh: 2 },
};

export function hash(x, y) {
    let h = (x * 374761393 + y * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/* Lay a wall of material `m` over a w x h canvas context. `seed` varies the bond and which bricks are a shade off. */
export function wall(g, w, h, m, seed = 0) {
    g.fillStyle = m.base; g.fillRect(0, 0, w, h);
    const pitch = m.bw + 1;
    for (let row = 0, y = 1; y < h; y += m.bh + 1, row++) {
        const off = (row % 2 ? Math.floor(pitch / 2) : 0) + (seed % 3);
        for (let x = off - pitch, i = 0; x < w; x += pitch, i++) {
            if (m.checker && (row + i) % 2 === 0) { g.fillStyle = m.checker; g.fillRect(x + 1, y, m.bw, m.bh); }
            if (m.tint && hash(seed * 13 + row, x) > 0.7) { g.fillStyle = m.tint; g.fillRect(x + 1, y, m.bw, m.bh); }
            if (m.bevel) { g.fillStyle = m.bevel; g.fillRect(x + 1, y, m.bw, 1); }
            g.fillStyle = m.line; g.fillRect(x, y, 1, m.bh);
        }
        g.fillStyle = m.line; g.fillRect(0, y + m.bh, w, 1);
    }
    if (m.specks) {
        g.fillStyle = m.specks;
        for (let i = 0; i < (w * h) / 70; i++) g.fillRect(Math.floor(hash(seed + i, 3) * w), Math.floor(hash(seed + i, 9) * h), 1, 1);
    }
}
