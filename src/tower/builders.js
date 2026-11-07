/*
 * The builder on the plank, and what the arcana make of them. Part of the
 * tower mock (see towerScene.js).
 *
 * By default the builder is a plain mason in grey: no red on them at all. Each
 * arcana card in the collection unlocks a look - the card, worn. A look is a
 * few things laid over one shared body: a tunic and legs colour, a hat, now and
 * then a face, a robe, something carried.
 *
 * A figure is nine cells wide. A pose is ten rows: s skin, t tunic, l legs.
 * Hats, faces and props are written in ink letters: r red, b bone, d blood,
 * e deep, g grey, k dark grey, a ash (all but black).
 */
export const INK = { r: '#d43c1d', b: '#eaeaea', d: '#7a1410', e: '#540e0c', g: '#8d8d8d', k: '#4a4a4a', a: '#1d1d1d' };

const POSES = {
    a: { head: 0, rows: ['...sss...', '...sss...', '...sss...', '..ttttt..', '.t.ttt.t.', '.t.ttt.t.', '...ttt...', '...l.l...', '...l.l...', '..ll.ll..'] },
    b: { head: 0, rows: ['...sss...', '...sss...', '...sss...', '..ttttt..', '.ttttttt.', '...ttt...', '...ttt...', '...l.l...', '...l.l...', '..ll.ll..'] },
    scared: { head: 0, rows: ['.t.sss.t.', '.t.sss.t.', '.t.sss.t.', '..ttttt..', '...ttt...', '...ttt...', '...ttt...', '...l.l...', '..l...l..', '.ll...ll.'] },
};
const ROBE = ['..ttttt..', '..ttttt..', '.ttttttt.']; // in place of the legs, standing
const PAD = 6;                 // rows kept above the head, for hats and what is held high
export const BUILDER_W = 9, BUILDER_H = PAD + 10;

/*
 * `card` is the arcana id that unlocks the look (null: the default).
 * `hat` sits on the head; `hatAt` moves it (0 is the head's top row, so a
 * hood or a halo can come down round the face). `props` are [x, y, w, h, ink]
 * in the pose's own cells (y 0 is the head's top row), drawn when standing.
 */
export const LOOKS = [
    { id: 'mason', card: null, name: 'The Mason', ink: { s: 'b', t: 'g', l: 'k' }, hat: ['..ggggg..'] },
    { id: 'fools-cap', card: 'fools-cap', ink: { s: 'b', t: 'r', l: 'd' }, hat: ['b.......b', '.r.....r.', '.rr...rr.', '..rrrrr..'] },
    // a smith: cap, apron, the hammer up
    { id: 'wordsmith', card: 'wordsmith', ink: { s: 'b', t: 'd', l: 'k' }, hat: ['...ddd...'], props: [[7, -1, 2, 2, 'g'], [8, 1, 1, 3, 'e'], [4, 4, 1, 3, 'b']] },
    { id: 'which', card: 'which', ink: { s: 'b', t: 'd', l: 'd' }, robe: true, hat: ['....r....', '....rr...', '...rrr...', '...rrr...', '.rrrrrrr.'] },
    // a wheel behind the head
    { id: 'wheel', card: 'wheel', ink: { s: 'b', t: 'd', l: 'k' }, hatAt: -2, hat: ['..rrrrr..', '.r..r..r.', 'r.......r', 'r.......r', 'r.......r', '.r.....r.'] },
    // bare to the waist: a headband, the shoulders, a belt
    { id: 'strength', card: 'strength', ink: { s: 'b', t: 'b', l: 'r' }, hatAt: 0, hat: ['...rrr...'], props: [[0, 3, 2, 2, 'b'], [7, 3, 2, 2, 'b'], [3, 6, 3, 1, 'r']] },
    // a gentleman, struck through
    { id: 'hyphenated', card: 'hyphenated', ink: { s: 'b', t: 'g', l: 'k' }, hat: ['...rrr...', '...rrr...', '..rrrrr..'], props: [[0, 4, 9, 1, 'r']] },
    { id: 'towel', card: 'towel', ink: { s: 'b', t: 'r', l: 'd' }, hatAt: -1, hat: ['..bbbbb..', '..b...b..', '..g...g..', '..b...b..', '.bb...bb.'] },
    // the hood, the skull, the scythe
    { id: 'deadline', card: 'deadline', ink: { s: 'b', t: 'd', l: 'd' }, robe: true, hatAt: -1, hat: ['..ddddd..', '.dd...dd.', '.dd...dd.', '..d...d..'], face: ['bbb', 'kbk', 'bbb'], props: [[8, -3, 1, 12, 'g'], [5, -4, 4, 1, 'b'], [5, -3, 1, 1, 'b']] },
    // horns and a tail
    { id: 'advocate', card: 'advocate', ink: { s: 'b', t: 'r', l: 'r' }, hat: ['.r.....r.', '..r...r..'], props: [[6, 7, 1, 1, 'r'], [7, 8, 1, 1, 'r'], [8, 7, 1, 1, 'r'], [8, 6, 1, 1, 'r']] },
    { id: 'asterisk', card: 'asterisk', ink: { s: 'b', t: 'd', l: 'k' }, hat: ['....b....', '..b.b.b..', '...bbb...', '..b.b.b..', '....b....', '.........'] },
    // a paper crown and a bow tie
    { id: 'pun', card: 'pun', ink: { s: 'b', t: 'r', l: 'd' }, hat: ['..b.b.b..', '..bbbbb..'], props: [[3, 3, 1, 1, 'b'], [5, 3, 1, 1, 'b']] },
    // a speech bubble with nothing in it but the full stop
    { id: 'last-word', card: 'last-word', ink: { s: 'b', t: 'd', l: 'k' }, hat: ['.bbbbbbb.', '.bbbkbbb.', '.bbbbbbb.', '....b....'] },
    // the mitre, the stole, the staff
    { id: 'hierophant', card: 'hierophant', ink: { s: 'b', t: 'r', l: 'r' }, robe: true, hat: ['....r....', '...rrr...', '...rbr...', '...rrr...'], props: [[4, 3, 1, 7, 'b'], [8, -2, 1, 12, 'b'], [7, -1, 2, 1, 'b']] },
    // upside down, and at ease
    { id: 'hanged-word', card: 'hanged-word', ink: { s: 'b', t: 'r', l: 'd' }, flip: true },
    // the devils' own ruler: a scholar's cap over the horns, a black face with red eyes, and the book
    { id: 'dictionary', card: 'dictionary', ink: { s: 'b', t: 'd', l: 'k' }, hat: ['..r...r..', 'rrrrrrrrr', '...rrr...'], face: ['aaa', 'rar', 'aaa'], props: [[0, 4, 2, 3, 'b'], [0, 5, 2, 1, 'g']] },
];
const BY_ID = Object.fromEntries(LOOKS.map((l) => [l.id, l]));

/*
 * `shed` leaves things off: { hat: true } the hat, { props: [i, ...] } those
 * props, { props: 'all' } every prop - for the fall, when what he carried has
 * come loose and is in the air beside him (tower/finishers.js says what).
 */
const cache = new Map();
function compose(look, poseName, shed = null) {
    const key = `${look.id}:${poseName}:${shed ? (shed.hat ? 'h' : '') + (shed.props === 'all' ? 'P' : (shed.props || []).join('')) : ''}`;
    if (cache.has(key)) return cache.get(key);
    const pose = POSES[poseName] || POSES.a;
    const grid = Array.from({ length: BUILDER_H }, () => Array(BUILDER_W).fill('.'));
    const put = (x, y, ch) => { if (ch !== '.' && x >= 0 && x < BUILDER_W && y >= 0 && y < BUILDER_H) grid[y][x] = ch; };
    const rows = look.robe ? [...pose.rows.slice(0, 7), ...ROBE] : pose.rows;
    rows.forEach((line, r) => { for (let c = 0; c < BUILDER_W; c++) put(c, PAD + r, line[c] === '.' ? '.' : look.ink[line[c]]); });
    const hy = PAD + pose.head;
    (look.face || []).forEach((line, r) => { for (let c = 0; c < 3; c++) put(3 + c, hy + r, line[c]); });
    const hat = shed?.hat ? [] : look.hat || [], at = look.hatAt ?? -hat.length;
    hat.forEach((line, r) => { for (let c = 0; c < BUILDER_W; c++) put(c, hy + at + r, line[c]); });
    if (poseName === 'a' || poseName === 'b') {
        const keep = (i) => !shed || !(shed.props === 'all' || shed.props?.includes(i));
        (look.props || []).forEach(([x, y, w, h, ch], i) => { if (keep(i)) for (let j = 0; j < h; j++) for (let i2 = 0; i2 < w; i2++) put(x + i2, PAD + y + j, ch); });
    }
    let first = 0;
    while (first < BUILDER_H - 1 && grid[first].every((ch) => ch === '.')) first++;
    const out = { grid, first };
    cache.set(key, out);
    return out;
}

/* Draw a builder with their feet on `feetY`. `flip` turns them over (a tumble); `bone` draws them struck white; `shed` leaves off what has come loose. */
export function drawBuilder(ctx, lookId, poseName, x, feetY, { flip = false, bone = false, shed = null } = {}) {
    const look = BY_ID[lookId] || LOOKS[0];
    const { grid, first } = compose(look, poseName, shed);
    const over = flip !== !!look.flip;
    for (let r = first; r < BUILDER_H; r++) {
        const line = grid[over ? first + (BUILDER_H - 1 - r) : r];
        for (let c = 0; c < BUILDER_W; c++) {
            if (line[c] === '.') continue;
            ctx.fillStyle = bone ? INK.b : INK[line[c]];
            ctx.fillRect(x + c, feetY - BUILDER_H + r, 1, 1);
        }
    }
}

/*
 * The builder flattened on the ground, feet at `feetY`: two rows. The bottom row is whatever was lowest in
 * each column, spread a cell wider each side; the top row is whatever was uppermost - the hat, or the head -
 * so a look is still told apart in the smear. (A look that hangs upside down comes down on its head.) `shed`
 * leaves off what came loose in the fall and lands on its own.
 */
export function drawCrushed(ctx, lookId, x, feetY, { shed = null } = {}) {
    const look = BY_ID[lookId] || LOOKS[0];
    const { grid } = compose(look, 'b', shed);
    for (let c = 0; c < BUILDER_W; c++) {
        let top = null, bottom = null;
        for (let r = 0; r < BUILDER_H; r++) if (grid[r][c] !== '.') { top ??= grid[r][c]; bottom = grid[r][c]; }
        if (top == null) continue;
        if (look.flip) [top, bottom] = [bottom, top];
        ctx.fillStyle = INK[bottom];
        ctx.fillRect(x + c + (c < 4 ? -1 : c > 4 ? 1 : 0), feetY - 1, 1, 1);
        if (c === 3 || c === 5) ctx.fillRect(x + c, feetY - 1, 1, 1);
        if (top !== bottom || c % 2 === 0) { ctx.fillStyle = INK[top]; ctx.fillRect(x + c, feetY - 2, 1, 1); }
    }
}

/* A still of a look, for a picker: the canvas becomes 9 x 16 cells. */
export function paintThumb(canvas, lookId) {
    canvas.width = BUILDER_W; canvas.height = BUILDER_H;
    const g = canvas.getContext('2d');
    g.clearRect(0, 0, BUILDER_W, BUILDER_H);
    drawBuilder(g, lookId, 'a', 0, BUILDER_H);
}
