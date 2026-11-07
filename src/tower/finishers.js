/*
 * The finishers: what comes down with a run's builder, and lands a beat after
 * him - one for each look (builders.js). Mostly the look's own hat or prop,
 * knocked loose by the stroke: it tumbles just above him all the way down, and
 * once he has hit the ground it comes down the last stretch on its own. The
 * Fool's cap lands on him and the bells jingle, the wheel rolls off over him,
 * the towel is thrown in, the scythe sticks in the ground beside him; a look
 * with nothing to drop has a last word of its own (the fist, the embers, the
 * bubble, the Hanged Word's feet). Small, and after the fact: the ending has
 * already landed, this is the last word on it.
 *
 * makeFinisher(lookId, env) -> { update(dt), draw(ctx, sh), land() } or null,
 * made as the fall starts; land() is the crush.
 * env: x (the flattened body's left edge; it is 9 wide, its top row is gy - 2),
 *      gy (the ground row the feet were on), W (the stage's width),
 *      at() -> { x, y } where the builder is on screen (left edge, feet),
 *      part(p) (the scene's particles), sound(name, opts) (towerSfx),
 *      instant (an ending cut short: straight to how it finishes, no sound).
 * Sprites are rows of ink letters (builders.js INK); '.' is clear.
 */
import { INK } from './builders';
import { COL } from '../lib/brickwork';

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOut = (t) => 1 - (1 - t) ** 3;
const spr = (rows) => ({ rows, w: rows[0].length, h: rows.length });
function blit(ctx, s, x, y, { alpha = 1, lean = 0, leanRows = 0 } = {}) {
    if (alpha < 1) ctx.globalAlpha = alpha;
    s.rows.forEach((row, r) => {
        const dx = r < leanRows ? lean : 0;
        for (let c = 0; c < row.length; c++) if (row[c] !== '.') { ctx.fillStyle = INK[row[c]]; ctx.fillRect(x + c + dx, y + r, 1, 1); }
    });
    if (alpha < 1) ctx.globalAlpha = 1;
}
const group = (items) => ({
    update(dt) { for (const i of items) i.update(dt); },
    draw(ctx, sh) { for (const i of items) i.draw(ctx, sh); },
    land() { for (const i of items) i.land(); },
});

/*
 * A thing knocked loose. Until land() it rides the fall: tumbling just above
 * him, drifting a little further up as the fall goes on (`lag` rows further
 * for the heavy things, thrown higher). From land() it comes down the rest of
 * the way to `floor` (the row its bottom lands on), by `fall`: 'drop' (heavy:
 * gravity, maybe a bounce), 'flutter' (light: steady, side to side), 'spin'
 * (turning over: the frames alternate). onLand(r, final) fires on a bounce
 * and on the landing; settle(r, dt) runs after; instant(r) sets the state an
 * ending cut short arrives at.
 */
function relic(env, { frames, x, floor, fall = 'drop', g = 240, vx = 0, sway = 0, speed = 26, spin = 8, turns = frames.length, bounce = 0, rest = 0, lag = 0, onLand = null, settle = null, instant = null, draw = null }) {
    const f = frames.map(spr);
    const r = { t: 0, x, y: -99, vx, vy: 0, frame: 0, riding: true, landed: false, landT: 0, bounced: false, floor, lean: 0, alpha: 1 };
    const land = (final) => {
        r.frame = rest; r.y = floor - f[r.frame].h + 1;
        if (final) { r.landed = true; r.landT = r.t; r.vy = 0; r.vx = 0; }
        if (!env.instant) onLand?.(r, final);
    };
    if (env.instant) { r.riding = false; r.t = 9; land(true); r.landT = -9; instant?.(r); }
    return {
        land() { if (!r.riding) return; r.riding = false; r.t = 0; r.vy = fall === 'drop' ? 24 : speed; },
        update(dt) {
            r.t += dt;
            if (r.riding) {
                const b = env.at();
                r.x = x + Math.round(Math.sin(r.t * 5) * 2);
                r.y = b.y - 15 - lag - Math.round(14 * clamp01(r.t / 0.7));
                if (fall === 'spin') r.frame = Math.floor(r.t * spin) % turns;
                return;
            }
            if (!r.landed) {
                if (fall === 'drop') r.vy += g * dt;
                else { // a steady way down (and up and over, after a bounce)
                    r.vy = r.vy < 0 ? r.vy + g * dt : speed;
                    if (fall === 'flutter') r.x = x + Math.sin(r.t * 4) * sway;
                    else r.frame = Math.floor(r.t * spin) % turns;
                }
                r.y += r.vy * dt; r.x += r.vx * dt;
                if (r.y + f[r.frame].h - 1 >= floor) {
                    if (bounce && !r.bounced) { r.bounced = true; land(false); r.vy = -bounce; }
                    else land(true);
                }
            } else settle?.(r, dt);
        },
        draw(ctx, sh) {
            if (draw) draw(ctx, r, f, sh);
            else blit(ctx, f[r.frame], Math.round(r.x), Math.round(r.y) + sh, { alpha: r.alpha, lean: r.lean, leanRows: 2 });
        },
    };
}
/* A rock from side to side after landing, slowing, with a sound on each turn. */
function rocking(env, { times = 4, every = 0.2, slow = 0.08, sound = null, lean = 1 }) {
    return {
        onLand: (r, final) => { if (final) { r.rocks = 0; r.next = r.t + every; r.lean = lean; } },
        settle: (r) => {
            if (r.rocks >= times) { r.lean = 0; return; }
            if (r.t >= r.next) { r.rocks += 1; r.lean = -r.lean; r.next = r.t + every + r.rocks * slow; sound?.(r.rocks); }
        },
        instant: (r) => { r.rocks = times; r.lean = 0; },
    };
}
/* A finisher with nothing to carry down: it waits for the crush, then runs on its own clock. */
function after(env, { update = null, draw = null, init = null }) {
    const r = { t: 0, on: !!env.instant };
    init?.(r);
    return {
        land() { r.on = true; },
        update(dt) { if (r.on) { r.t += dt; update?.(r, dt); } },
        draw(ctx, sh) { if (r.on) draw?.(ctx, r, sh); },
    };
}
/*
 * A devil catches fire where he lands: flames up off the body, tallest in the
 * middle, flickering; embers off them; and once it has burnt down, a scorch
 * left on him. `big` is the ruler's: wider, taller, longer.
 */
function fire(env, { big = false }) {
    const cx = env.x + 4, span = big ? 5 : 2, top = big ? 9 : 5, dur = big ? 4.4 : 2.8, from = 0.25;
    const heat = (t) => { const u = t - from; return u < 0 ? 0 : u < 0.35 ? u / 0.35 : t < dur * 0.55 ? 1 : Math.max(0, (dur - t) / (dur * 0.45)); };
    const charred = (dx, row) => (dx * 7 + row * 13 + 40) % 5 < 3;
    return after(env, {
        init: (r) => { if (env.instant) r.t = dur + 1; }, // cut short: burnt out already
        update: (r, dt) => {
            if (r.t < from || r.t > dur) return;
            if (!r.lit) { r.lit = true; env.sound('fire', { big }); }
            const k = heat(r.t);
            if (Math.random() < dt * (big ? 40 : 16) * k) env.part({ x: cx + (Math.random() - 0.5) * span * 2, y: env.gy - 3 - Math.random() * top * k, vx: (Math.random() - 0.5) * 8, vy: -(8 + Math.random() * 16), g: -8, color: Math.random() < 0.5 ? COL.red : COL.ember, life: 0.4 + Math.random() * 0.6, max: 1, fade: true });
        },
        draw: (ctx, r, sh) => {
            if (r.t < from) return;
            if (r.t > dur * 0.6) { // the scorch comes through as it dies down
                ctx.globalAlpha = clamp01((r.t - dur * 0.6) / (dur * 0.4));
                ctx.fillStyle = COL.ash;
                for (let dx = -span - 1; dx <= span + 1; dx++) for (let row = 1; row <= 2; row++) if (charred(dx, row)) ctx.fillRect(cx + dx, env.gy - row + sh, 1, 1);
                ctx.globalAlpha = 1;
            }
            const k = heat(r.t);
            if (k <= 0) return;
            for (let dx = -span; dx <= span; dx++) {
                const edge = 1 - Math.abs(dx) / (span + 1.5);
                const flick = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(r.t * 21 + dx * 1.9) * Math.sin(r.t * 13.7 - dx * 0.8));
                const h = Math.round(top * k * edge * flick);
                for (let i = 0; i < h; i++) {
                    ctx.fillStyle = i < h * 0.35 ? COL.ember : i < h * 0.8 || Math.random() < 0.7 ? COL.red : COL.bone;
                    ctx.fillRect(cx + dx, env.gy - 3 - i + sh, 1, 1);
                }
            }
        },
    });
}

/*
 * What each look loses in the fall, so it is not drawn on him while it is in
 * the air beside him (builders.js compose): the hat, or those props by index.
 */
export const SHED = {
    mason: { hat: true }, 'fools-cap': { hat: true }, wordsmith: { props: [0, 1] }, which: { hat: true }, wheel: { hat: true },
    hyphenated: { hat: true, props: 'all' }, towel: { hat: true }, deadline: { props: 'all' }, asterisk: { hat: true }, pun: { hat: true },
    'last-word': { hat: true }, hierophant: { props: [1, 2] }, dictionary: { props: 'all' },
};
export const shedOf = (lookId) => SHED[lookId] || null;

const FINISHERS = {
    // the flat cap, side to side down after him, to the ground at his side
    mason: (env) => relic(env, { frames: [['ggggg']], x: env.x + 9, floor: env.gy - 1, fall: 'flutter', sway: 4, speed: 24, onLand: () => env.sound('cloth', { f: 700, peak: 0.3 }) }),
    // the Fool's cap: drops on him, bounces, and rocks on its prongs while the bells go
    'fools-cap': (env) => {
        const rock = rocking(env, { times: 5, every: 0.2, slow: 0.08, sound: (n) => env.sound('jingle', { peak: 0.6 - n * 0.1 }) });
        return relic(env, {
            frames: [['b.....b', 'r.....r', 'rr...rr', '.rrrrr.']], x: env.x + 1, floor: env.gy - 3, g: 300, bounce: 40,
            onLand: (r, final) => { env.sound('jingle', { peak: final ? 0.8 : 0.5 }); rock.onLand(r, final); }, settle: rock.settle, instant: rock.instant,
        });
    },
    // the hammer, end over end, rings off the ground and lies there
    wordsmith: (env) => relic(env, {
        frames: [['gg', 'ge', '.e', '.e', '.e'], ['ggeee', 'gg...']], x: env.x + 10, floor: env.gy - 1, fall: 'spin', speed: 70, spin: 7, bounce: 28, rest: 1, lag: 6,
        onLand: (r, final) => env.sound(final ? 'wood' : 'metal', final ? { f: 240, peak: 0.3 } : { f: 1700, peak: 0.4 }),
    }),
    // the pointed hat turns over on the way down and lands on him, point up
    which: (env) => relic(env, {
        frames: [['..r..', '..rr.', '.rrr.', '.rrr.', 'rrrrr'], ['r....', 'rrr..', 'rrrrr', 'rrr..', 'r....']], x: env.x + 2, floor: env.gy - 3, fall: 'spin', speed: 34, spin: 5,
        onLand: () => env.sound('cloth', { f: 450, peak: 0.4 }),
    }),
    // the wheel: down on its rim beside him, then off across the ground - over him - slowing, and over on its side
    wheel: (env) => {
        const W = env.W, start = Math.max(0, env.x - 7);
        return relic(env, {
            frames: [['.rrr.', 'r.r.r', 'rrrrr', 'r.r.r', '.rrr.'], ['.rrr.', 'rr.rr', 'r.r.r', 'rr.rr', '.rrr.'], ['rrrrr']], x: start, floor: env.gy - 1, g: 280, bounce: 30, fall: 'spin', speed: 60, spin: 6, turns: 2, lag: 8,
            onLand: (r, final) => { if (!final) { env.sound('wood', { f: 320, peak: 0.3 }); return; } r.vx = 36; r.gone = 0; r.rolling = true; env.sound('rattle', { dur: 1.5 }); },
            settle: (r, dt) => {
                if (!r.rolling) return;
                r.x += r.vx * dt; r.gone += r.vx * dt; r.vx -= 15 * dt;
                r.frame = Math.floor(r.gone / 2.5) % 2;
                if (r.vx <= 4 || r.x > W - 7) { r.rolling = false; r.vx = 0; r.frame = 2; r.y = env.gy - 1; env.sound('clatter'); }
            },
            instant: (r) => { r.frame = 2; r.x = Math.min(W - 6, start + 40); r.y = env.gy - 1; },
        });
    },
    // one last flex: a fist comes up out of him, holds, and comes down on the ground
    strength: (env) => {
        const arm = spr(['bbb', 'bbb', '.b.', '.b.', '.b.']);
        const up = (t) => { const u = t - 0.8; return u < 0 ? 0 : u < 0.35 ? easeOut(u / 0.35) : u < 1.0 ? 1 : u < 1.12 ? 1 - (u - 1) / 0.12 : 0; };
        return after(env, {
            update: (r) => {
                if (!r.slammed && r.t >= 1.92) { r.slammed = true; if (!env.instant) { env.sound('thump', { peak: 0.55 }); for (let i = 0; i < 6; i++) env.part({ x: env.x + 7 + (Math.random() - 0.5) * 4, y: env.gy - 2, vx: (Math.random() - 0.5) * 30, vy: -Math.random() * 20, g: 200, color: COL.blood, life: 0.6 }); } }
            },
            draw: (ctx, r, sh) => {
                const rows = Math.ceil(up(r.t) * arm.h);
                if (rows <= 0 || r.slammed) return;
                const top = env.gy - 2 - rows;
                for (let i = 0; i < rows; i++) blit(ctx, spr([arm.rows[arm.h - rows + i]]), env.x + 6, top + i + sh);
            },
        });
    },
    // the gentleman: the top hat down on its brim beside him, then the hyphen itself, settling across him
    hyphenated: (env) => {
        const rock = rocking(env, { times: 2, every: 0.18, slow: 0.1, sound: () => env.sound('wood', { f: 230, peak: 0.2 }) });
        return group([
            relic(env, { frames: [['.rrr.', '.rrr.', 'rrrrr']], x: env.x + 10, floor: env.gy - 1, g: 260, bounce: 26, onLand: (r, final) => { env.sound('wood', { f: 230, peak: final ? 0.35 : 0.28 }); rock.onLand(r, final); }, settle: rock.settle, instant: rock.instant }),
            relic(env, { frames: [['rrrrrrr']], x: env.x + 1, floor: env.gy - 3, fall: 'flutter', sway: 3, speed: 16, lag: 10, onLand: () => env.sound('paper', { peak: 0.2 }) }),
        ]);
    },
    // the towel: thrown in. It comes down slowly, rippling, and settles over him
    towel: (env) => {
        const flat = spr(['.bbbbbbbbb.', 'bb.bbbbb.bb']);
        return relic(env, {
            frames: [['bbbbbbbbb'], flat.rows], x: env.x - 1, floor: env.gy - 2, fall: 'flutter', sway: 5, speed: 16, rest: 1, lag: 6,
            onLand: () => env.sound('cloth', { f: 500, peak: 0.45 }),
            draw: (ctx, r, f, sh) => {
                if (r.landed) { blit(ctx, f[1], Math.round(r.x), Math.round(r.y) + sh); return; }
                const x = Math.round(r.x), y = Math.round(r.y) + sh; // a ripple runs along it on the way down
                ctx.fillStyle = INK.b;
                for (let c = 0; c < 9; c++) ctx.fillRect(x + 1 + c, y + Math.round(Math.sin(c * 0.9 + r.t * 7) * 0.9), 1, 1);
            },
        });
    },
    // the scythe comes down after him and sticks in the ground at his side, quivering
    deadline: (env) => relic(env, {
        frames: [['bbbb', 'b..g', '...g', '...g', '...g', '...g', '...g', '...g', '...g']], x: Math.max(0, env.x - 7), floor: env.gy + 1, g: 340, lag: 8,
        onLand: () => env.sound('thunk'),
        draw: (ctx, r, f, sh) => {
            const q = r.landed ? Math.round(Math.sin((r.t - r.landT) * 42) * 1.6 * Math.max(0, 1 - (r.t - r.landT) / 0.7)) : 0;
            blit(ctx, f[0], Math.round(r.x), Math.round(r.y) + sh, { lean: q, leanRows: 5 }); // the top sways, the point stays put
        },
    }),
    // the lesser devil: he catches fire where he lands - a small blaze, and a scorch left on him
    advocate: (env) => fire(env, { big: false }),
    // the asterisk turns down after him, lands on him, and blinks: see below
    asterisk: (env) => relic(env, {
        frames: [['..b..', 'b.b.b', '.bbb.', 'b.b.b', '..b..'], ['b...b', '.bbb.', 'bbbbb', '.bbb.', 'b...b']], x: env.x + 2, floor: env.gy - 3, fall: 'spin', speed: 30, spin: 6, lag: 4,
        onLand: () => env.sound('metal', { f: 2400, peak: 0.22 }),
        settle: (r) => { const u = r.t - r.landT; r.alpha = u < 1.3 && Math.floor(u / 0.22) % 2 === 1 ? 0 : 1; },
    }),
    // the paper crown, down like a leaf, askew on the head end of him
    pun: (env) => relic(env, { frames: [['b.b.b', 'bbbbb']], x: Math.max(0, env.x - 1), floor: env.gy - 3, fall: 'flutter', sway: 4, speed: 24, lag: 4, onLand: () => env.sound('paper', { peak: 0.3 }) }),
    // the last word: the bubble comes up over him once more, with nothing in it but the full stop, and pops
    'last-word': (env) => {
        const b = spr(['.bbbbbbb.', '.bbbkbbb.', '.bbbbbbb.', '....b....']);
        const x = env.x, y = env.gy - 9;
        return after(env, {
            update: (r) => {
                if (!r.popped && r.t >= 2.2) {
                    r.popped = true;
                    if (!env.instant) { env.sound('pop'); for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; env.part({ x: x + 4, y: y + 1, vx: Math.cos(a) * (20 + Math.random() * 20), vy: Math.sin(a) * 14 - 8, g: 60, color: COL.bone, life: 0.35 + Math.random() * 0.2, max: 0.55, fade: true }); } }
                }
            },
            draw: (ctx, r, sh) => {
                if (r.popped || r.t < 0.8) return;
                const rows = Math.ceil(clamp01((r.t - 0.8) / 0.3) * b.h); // it comes up from the tail
                for (let i = 0; i < rows; i++) blit(ctx, spr([b.rows[b.h - rows + i]]), x, y + (b.h - rows) + i + sh);
            },
        });
    },
    // the staff: down on its end beside him, a moment upright, then over - across him - with a clack
    hierophant: (env) => {
        const L = 12, bx = Math.min(env.W - 1, env.x + 11), by = env.gy - 1;
        return relic(env, {
            frames: [['bb', '.b', '.b', '.b', '.b', '.b', '.b', '.b', '.b', '.b', '.b', '.b']], x: bx - 1, floor: by, g: 280, lag: 8,
            onLand: (r) => { env.sound('wood', { f: 420, peak: 0.25 }); r.tilt = 0; },
            settle: (r, dt) => {
                const u = r.t - r.landT;
                if (u < 0.6 || r.tilt >= 1) return;
                r.tilt = Math.min(1, r.tilt + dt / 0.32);
                if (r.tilt >= 1) env.sound('wood', { f: 300, peak: 0.4 });
            },
            instant: (r) => { r.tilt = 1; },
            draw: (ctx, r, f, sh) => {
                if (!r.landed || !r.tilt) { blit(ctx, f[0], Math.round(r.x), Math.round(r.y) + sh); return; }
                const a = Math.PI / 2 + (Math.PI / 2) * r.tilt * r.tilt; // from upright to flat, leftward, faster as it goes
                ctx.fillStyle = INK.b;
                for (let i = 0; i < L; i++) ctx.fillRect(Math.round(bx + Math.cos(a) * i), Math.round(by - Math.sin(a) * i) + sh, 1, 1);
            },
        });
    },
    // down on his head, and at ease about it: the feet kick, twice
    'hanged-word': (env) => {
        const kicks = [[0.7, 3], [1.05, 5], [1.6, 3]];
        return after(env, {
            update: (r) => { r.n ??= 0; while (r.n < kicks.length && r.t >= kicks[r.n][0]) { if (!env.instant) env.sound('thump', { peak: 0.3 }); r.n += 1; } },
            draw: (ctx, r, sh) => {
                if (env.instant) return;
                for (const [at, dx] of kicks) {
                    const u = (r.t - at) / 0.16;
                    if (u <= 0 || u >= 1) continue;
                    const h = Math.round(Math.sin(Math.PI * u) * 3);
                    ctx.fillStyle = INK.d; ctx.fillRect(env.x + dx, env.gy - 2 - h + sh, 1, h);
                }
            },
        });
    },
    // the devils' ruler goes up in a proper blaze where he lands; the book comes down after him and lands open, its pages going over
    dictionary: (env) => group([
        fire(env, { big: true }),
        relic(env, {
            frames: [['bb', 'gb', 'bb'], ['bb.bb', 'bbgbb'], ['bbbbb', 'b.g.b']], x: Math.max(0, env.x - 9), floor: env.gy - 1, g: 260, bounce: 22, rest: 1, lag: 6,
            onLand: (r, final) => env.sound(final ? 'paper' : 'cloth', final ? { peak: 0.35 } : { f: 300, peak: 0.35 }),
            settle: (r) => { const u = r.t - r.landT; r.frame = u < 1.1 && Math.floor(u * 8) % 2 ? 2 : 1; },
        }),
    ]),
};

export function makeFinisher(lookId, env) {
    const make = FINISHERS[lookId];
    return make ? make(env) : null;
}
