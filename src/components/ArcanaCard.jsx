import React, { useEffect, useRef, useState } from 'react';
import { ARCANA } from '../game/arcana';
import { arcanaUrl, arcanaShareText } from '../game/arcanaShare';
import ShareModal from './ShareModal';
import GateEye from './GateEye';
import { play } from '../lib/sfx';
import { LOOKS, paintThumb, BUILDER_W, BUILDER_H } from '../tower/builders';

/*
 * The card a run earned, on the game-over screen, and the row of what this
 * browser has collected so far.
 *
 * Every card is the same card, set here: a frame, a star in each corner, the
 * rules down its sides, the numeral over its ornament, the name, a divider,
 * the reading, a short rule and how the card is earned. Only the picture is a
 * card's own (card.art: the illustration alone, see scripts/arcana-art.py).
 * The cards were first drawn whole, each with a frame and lettering of its
 * own that no two quite shared; this is those, measured, and made one.
 *
 * It is laid out on the drawn cards' grid, 1024 x 1536. The frame, ornaments,
 * numeral and name are one SVG on that grid. The picture lies under it from
 * the top left corner at the card's full width, which is where it lay on the
 * drawn card. The reading and the earn line are text over the foot, sized
 * from the card's own width (cqw: the card is a container, index.css), so
 * they wrap as text does and the card holds together at any size.
 */

// Film grain, drawn by the browser: no asset to ship. Same trick the studio
// site uses for its overlay.
const GRAIN = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

/* The four-pointed star the cards are dotted with: at the corners, and in the middle of each ornament. */
const star = (cx, cy, rx, ry) => {
    const k = Math.min(rx, ry) * 0.22; // how far the sides stay out of the middle: the waist
    return `M${cx} ${cy - ry}Q${cx + k} ${cy - k} ${cx + rx} ${cy}Q${cx + k} ${cy + k} ${cx} ${cy + ry}Q${cx - k} ${cy + k} ${cx - rx} ${cy}Q${cx - k} ${cy - k} ${cx} ${cy - ry}Z`;
};
/* A rule with a star in the middle of it, from x1 to x2 at height y. */
const starRule = (x1, x2, y, rx, ry) => {
    const c = (x1 + x2) / 2, gap = rx + 6;
    return { line: `M${x1} ${y}H${c - gap}M${c + gap} ${y}H${x2}`, star: star(c, y, rx, ry) };
};
const SIDES = [58, 966];                                              // the side rules' x
const DOTS = [85, 100, 115, 130, 1149, 1162, 1175, 1390, 1407, 1424]; // their dots
const sideRule = (x) => `M${x} 150V340M${x} 1190V1377`;               // and their two lines
const UNDER_NUMERAL = starRule(439, 585, 121, 9, 11);
const UNDER_NAME = starRule(345, 679, 1202, 10, 12);

/* Words as a card sets them: curled quotes and apostrophes. */
const set = (s) => s.replace(/"([^"]*)"/g, '\u201C$1\u201D').replace(/'/g, '\u2019');

/* The frame alone: the border, the corner stars, the side rules. The back of a card wears it too. */
function CardFrame({ children }) {
    return (
        <svg aria-hidden="true" viewBox="0 0 1024 1536" className="pointer-events-none absolute inset-0 h-full w-full" fill="currentColor">
            <rect x="20.5" y="15.5" width="980" height="1486" rx="40" fill="none" stroke="currentColor" strokeWidth="7" />
            {SIDES.map((x) => (
                <g key={x}>
                    <path d={star(x, 48, 13, 15) + star(x, 1470, 13, 15)} />
                    {DOTS.map((y) => <circle key={y} cx={x} cy={y} r="2.4" />)}
                    <path d={sideRule(x)} fill="none" stroke="currentColor" strokeWidth="2" />
                </g>
            ))}
            {children}
        </svg>
    );
}

/*
 * A card you haven't earned, as a tease: its picture, pixelated down to a
 * handful of blocks and dimmed under grain, so you can see there is a card
 * there without seeing the card. Drawn on a canvas at 20 blocks across and
 * scaled up with smoothing off: CSS alone can't pixelate, and the SVG filter
 * route is patchy on Safari, which is where this app mostly lives.
 */
function PixelArt({ src }) {
    const ref = useRef(null);
    useEffect(() => {
        const canvas = ref.current;
        if (!canvas) return undefined;
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
            const cols = 20, rows = Math.round(cols * (img.naturalHeight / img.naturalWidth)) || 22;
            canvas.width = cols; canvas.height = rows;
            const ctx = canvas.getContext('2d');
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(img, 0, 0, cols, rows);
        };
        img.src = src;
        return () => { img.onload = null; };
    }, [src]);
    return <canvas ref={ref} aria-hidden="true" className="arcana-art" style={{ imageRendering: 'pixelated', filter: 'grayscale(0.55) brightness(0.5) contrast(1.1)' }} />;
}

/*
 * The card. Locked, it keeps its shape but gives little away: frame, numeral
 * and name gone grey, the picture a pixelated tease, the reading withheld;
 * how it is earned stays, since that is what there is to play for.
 */
export function ArcanaCard({ card, locked = false, className = '' }) {
    const name = set(card.name).toUpperCase();
    // The name is tracked out to a width, the way the cards were lettered: about 44 of the grid's 1024 a
    // letter, and never past 750, so a long name closes up (and the longest are set a size down).
    const long = name.length > 20;
    return (
        <div className={`arcana-card ${locked ? 'is-locked' : ''} ${className}`} role="img" aria-label={locked ? `${card.name}, not yet earned` : `${card.name}. ${card.reading}`}>
            {card.art && (locked
                ? <PixelArt src={card.art} />
                : <img src={card.art} alt="" className="arcana-art" draggable="false" />)}
            <CardFrame>
                <text x="512" y="93" textAnchor="middle" fontSize="78">{card.numeral}</text>
                <path d={UNDER_NUMERAL.line} fill="none" stroke="currentColor" strokeWidth="2" />
                <path d={UNDER_NUMERAL.star} />
                <text x="512" y="1150" textAnchor="middle" fontSize={long ? 50 : 55} textLength={Math.min(750, 44.5 * name.length - 11)} lengthAdjust="spacing">{name}</text>
                <path d={UNDER_NAME.line} fill="none" stroke="currentColor" strokeWidth="2" />
                <path d={UNDER_NAME.star} />
            </CardFrame>
            <div className="arcana-foot">
                {!locked && <p className="arcana-reading">{card.lines.map((line) => <span key={line} className="block">{set(line)}</span>)}</p>}
                <span className="arcana-rule" />
                <p className="arcana-earn">{set(card.earn)}</p>
            </div>
            <div aria-hidden="true" className="arcana-grain" style={{ backgroundImage: GRAIN }} />
        </div>
    );
}

/* A triangle in pixels, the same 5 x 7 grid as the Play arrow on the home
   screen, pointing left or right. */
function PixelTri({ dir = 'right' }) {
    const right = ['#....', '##...', '###..', '####.', '###..', '##...', '#....'];
    const rows = dir === 'left' ? right.map((r) => [...r].reverse().join('')) : right;
    const cells = [];
    rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') cells.push([x, y]); }));
    return (
        <svg aria-hidden="true" viewBox="0 0 5 7" width="14" height="20" shapeRendering="crispEdges">
            {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="currentColor" />)}
        </svg>
    );
}

/* Can this device hover? Fine pointer + hover -> desktop; otherwise a phone. */
export function useHoverCapable() {
    const [can, setCan] = useState(() => typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches);
    useEffect(() => {
        const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
        const on = () => setCan(mq.matches);
        mq.addEventListener('change', on); return () => mq.removeEventListener('change', on);
    }, []);
    return can;
}

/*
 * The card's description behind a ?: its name, reading (only once earned),
 * how it is earned, and how often it has come up. On a desktop it is a
 * popover on hover; on a phone a tap opens an overlay, since there is no
 * hover and a popover beside a thumb is cramped. Escape closes either.
 */
function Describe({ card, got, count }) {
    const [open, setOpen] = useState(false);
    const hover = useHoverCapable();
    useEffect(() => {
        if (!open) return undefined;
        const onKey = (e) => e.key === 'Escape' && setOpen(false);
        window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
    }, [open]);
    useEffect(() => { setOpen(false); }, [card.id]); // a new card on the stage closes the old note

    const body = (
        <>
            <div className="font-data text-[11px] uppercase tracking-[0.2em] text-accent">{card.numeral} · {card.name}</div>
            {got && <p className="mt-2 font-heading text-base leading-relaxed text-textPrimary">{card.reading}</p>}
            <p className={`${got ? 'mt-3' : 'mt-2'} font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary`}>
                {card.earn}{got && count > 1 ? ` · ${count} times` : ''}
            </p>
        </>
    );

    return (
        <div className="group absolute -right-3 -top-3 z-10">
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-expanded={open}
                aria-label={`About ${card.name}`}
                className="pixel-ring [--ring-face:#000] inline-flex h-7 w-7 items-center justify-center font-data text-[12px] text-textSecondary hover:text-accent"
            >?</button>
            {hover ? (
                <div className={`absolute right-0 top-9 w-[260px] border border-surfaceLight bg-background p-4 text-left shadow-[0_12px_30px_rgba(0,0,0,0.6)] ${open ? 'block' : 'hidden group-hover:block'}`} role="note">
                    {body}
                </div>
            ) : open && (
                <div
                    className="fixed inset-0 z-30 flex items-center justify-center bg-background/90 p-6 backdrop-blur-sm"
                    onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}
                    role="dialog" aria-modal="true" aria-label={`About ${card.name}`}
                >
                    <div className="glitch-in w-full max-w-sm border border-surfaceLight bg-background p-6 text-left">
                        <div className="mb-3 flex items-start justify-between gap-4">
                            <div className="flex-1">{body}</div>
                            <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="font-heading text-xl leading-none text-textSecondary hover:text-accent">✕</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

/*
 * The stage: one card of the whole arcana, with triangles to page through all
 * of it (wrapping) and a ? for its words. The card does the talking: nothing
 * is written round it but a count when a run unlocked more than one.
 * Used at the end of a run (with the run's unlocks face down, and Share) and
 * on the Your Arcana screen. Cards not yet earned show as a pixelated tease.
 *
 * With the tower on, a card is also something to wear: pass `onWear` (and
 * `worn`, the look worn now) and the card on the stage shows its look, with
 * a button to put it on the builder or take it off (WearLook, below).
 *
 * `actions`, if given, draws the row under the stage. It is called with the
 * card on the stage when that card can be shared (held, and face up), else
 * null, so a screen can put Share beside its own buttons (ShareArcana, below).
 */
export function ArcanaStage({ owned, stage, setStage, unlocked = [], actions = null, worn = null, onWear = null, className = '' }) {
    const shown = ARCANA[stage];
    const got = !!owned[shown.id];
    const isUnlocked = unlocked.some((a) => a.id === shown.id);
    const step = (d) => setStage((i) => (i + d + ARCANA.length) % ARCANA.length);
    // The cards a run unlocked come face down and are turned over by hand, one
    // at a time: the reveal is the player's. `turned` is the ones that have been.
    const [turned, setTurned] = useState(() => new Set());
    const faceDown = isUnlocked && !turned.has(shown.id);
    const turn = () => { if (!faceDown) return; play('woosh'); setTurned((s) => new Set(s).add(shown.id)); };
    // One card needs no caption. Several do: the others are elsewhere in the deck.
    const several = unlocked.length > 1;
    // The card owns its width; the triangles don't take any: they sit just
    // outside it. On a phone the card is drawn a size down (256px of a 335px
    // body), which leaves each of them a 36px margin; from sm: there is more.
    const tri = 'absolute top-1/2 z-10 flex h-11 w-9 -translate-y-1/2 items-center justify-center text-textSecondary transition-colors hover:text-accent sm:w-11';
    return (
        <div className={`text-center ${className}`}>
            {several && <p className="mb-4 min-h-[1.25em] font-data text-[12px] uppercase tracking-[0.15em] text-accent">{isUnlocked ? `${unlocked.length} new cards` : ''}</p>}
            <div className="relative mx-auto w-[min(256px,70vw)] sm:w-[380px]">
                <div key={shown.id} className="glitch-in relative">
                    {isUnlocked ? (
                        // a card this run earned: its back until it is turned, the two sides of one turn (index.css, .arcana-flip)
                        <div className={`arcana-flip ${faceDown ? '' : 'is-up'}`}>
                            <div className="arcana-flip-inner">
                                <div className="arcana-face arcana-face--back" aria-hidden={!faceDown}><CardBack onTurn={turn} /></div>
                                <div className="arcana-face arcana-face--front" aria-hidden={faceDown}><ArcanaCard card={shown} locked={!got} /></div>
                            </div>
                        </div>
                    ) : <ArcanaCard card={shown} locked={!got} />}
                    {!faceDown && <Describe card={shown} got={got} count={owned[shown.id] || 0} />}
                </div>
                <button type="button" onClick={() => step(-1)} aria-label="Previous card" className={`${tri} -left-9 sm:-left-12`}><PixelTri dir="left" /></button>
                <button type="button" onClick={() => step(1)} aria-label="Next card" className={`${tri} -right-9 sm:-right-12`}><PixelTri dir="right" /></button>
            </div>
            {onWear && <WearLook card={shown} got={got} worn={worn} onWear={onWear} blank={faceDown} className="mt-6" />}
            {actions && actions(got && !faceDown ? shown : null)}
        </div>
    );
}

/* The back of a card: the frame the face wears, a lattice, and the eye from the gate, open and looking. A tap
   turns it over, and the one line under the eye says so. */
function CardBack({ onTurn }) {
    return (
        <button type="button" onClick={onTurn} aria-label="A card, face down. Turn it over" className="arcana-card arcana-back flex items-center justify-center text-center">
            <CardFrame />
            <GateEye />
            <div className="absolute inset-x-0 bottom-[7%] font-data text-[11px] uppercase tracking-[0.2em] text-textSecondary">Turn it over</div>
        </button>
    );
}

/*
 * A card's look, for the builder on the tower (src/tower/builders.js): the
 * figure as they would be dressed, and a button to wear it. One look is worn
 * at a time; taking it off goes back to the plain mason. A card not yet held
 * shows its look in shadow: something to play for. `onWear(id)` wears the
 * card's look, `onWear(null)` takes it off.
 *
 * The row is one height whatever is in it, and it is there with nothing in it too (a card with no look, or
 * `blank`: a card still face down), so the card over it sits in the same place for every card.
 */
export function WearLook({ card, got, worn, onWear, blank = false, className = '' }) {
    const ref = useRef(null);
    const has = !blank && LOOKS.some((l) => l.card === card.id);
    useEffect(() => { if (has && ref.current) paintThumb(ref.current, card.id); }, [card.id, has]);
    if (!has) return <div aria-hidden="true" className={`h-[52px] ${className}`} />;
    const on = worn === card.id;
    return (
        <div className={`flex h-[52px] items-center justify-center gap-4 ${className}`}>
            <canvas
                ref={ref}
                aria-hidden="true"
                className={`shrink-0 transition-[filter,opacity] duration-300 ${got ? '' : 'opacity-40 brightness-0 invert-[0.3]'}`}
                style={{ width: BUILDER_W * 3, height: BUILDER_H * 3, imageRendering: 'pixelated' }}
            />
            {/* the figure says what the button is for; a card not held shows it in shadow and offers nothing */}
            {got && (
                <button
                    type="button"
                    onClick={() => onWear(on ? null : card.id)}
                    aria-pressed={on}
                    aria-label={on ? `Take off ${card.name}` : `Wear ${card.name} on the tower`}
                    className={`pixel-btn px-5 py-3 font-data text-[12px] uppercase tracking-[0.12em] ${on ? 'is-primary text-textPrimary' : 'text-textSecondary hover:text-textPrimary'}`}
                >
                    {on ? 'Take off' : 'Wear'}
                </button>
            )}
        </div>
    );
}

/* Share control: opens the share sheet for the card's page. `className` carries the button's size. */
export function ShareArcana({ card, primary = true, className = 'px-8 py-4' }) {
    const [open, setOpen] = useState(false);
    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                aria-label={`Share ${card.name}`}
                className={`pixel-btn font-data text-[14px] uppercase tracking-[0.1em] ${primary ? 'is-primary' : 'text-textSecondary hover:text-textPrimary'} ${className}`}
            >
                Share
            </button>
            <ShareModal
                open={open}
                onClose={() => setOpen(false)}
                url={arcanaUrl(card)}
                text={arcanaShareText(card)}
                title={`${card.name}, Words Edge`}
                preview={<ArcanaCard card={card} />}
            />
        </>
    );
}

/* The collection: every card as a small slot, dim where unearned. Earned
   slots are buttons; `onSelect` gets the card, and `current` is the slot
   drawn in red (the dealt card, or the one being looked at). */
// `fresh`: ids of cards new to the collection, which shine in the row.
export function ArcanaCollection({ owned, current, onSelect, browseLocked = false, fresh = [], className = '' }) {
    const have = Object.keys(owned || {}).length;
    return (
        <div className={className}>
            <div className="mb-3 font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary" aria-label={`${have} of ${ARCANA.length} cards`}>{have} / {ARCANA.length}</div>
            <div className="grid grid-cols-9 gap-1.5 sm:grid-cols-[repeat(var(--n),minmax(0,1fr))]" style={{ '--n': ARCANA.length }}>
                {ARCANA.map((c) => {
                    const got = owned && owned[c.id];
                    const now = current && current.id === c.id;
                    const isNew = got && fresh.includes(c.id);
                    const cls = `aspect-[2/3] flex items-center justify-center border font-heading text-[12.5px] leading-none ${
                        now ? 'border-accent text-accent' : isNew ? 'border-accent/80 text-textPrimary' : got ? 'border-surfaceLight text-textPrimary' : 'border-surfaceLight/60 text-textSecondary/40'
                    } ${isNew ? 'arcana-new' : ''}`;
                    // new cards sweep one after another, not in unison
                    const shine = isNew ? { '--shine-delay': `${fresh.indexOf(c.id) * 0.35}s` } : undefined;
                    // Earned slots are always buttons. Unearned ones are too when the
                    // caller lets you browse the whole deck (the end screen), so you
                    // can page to a locked card and see what it would take.
                    if (got || browseLocked) {
                        return (
                            <button
                                key={c.id}
                                type="button"
                                onClick={() => onSelect && onSelect(c)}
                                title={got ? `${c.name} · ${c.earn}` : c.earn}
                                aria-label={got ? `See ${c.name}` : `Preview ${c.name}, not yet earned`}
                                aria-pressed={!!now}
                                style={shine}
                                className={`hover-target ${cls} hover:border-accent hover:text-accent transition-colors`}
                            >
                                {got ? c.numeral : '·'}
                            </button>
                        );
                    }
                    return <div key={c.id} className={cls} aria-hidden="true">·</div>;
                })}
            </div>
        </div>
    );
}
