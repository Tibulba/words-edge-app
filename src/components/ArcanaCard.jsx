import React, { useEffect, useRef, useState } from 'react';
import { ARCANA } from '../game/arcana';
import { arcanaUrl, arcanaShareText } from '../game/arcanaShare';
import ShareModal from './ShareModal';
import GateEye from './GateEye';
import { play } from '../lib/sfx';
import { LOOKS, paintThumb, BUILDER_W, BUILDER_H } from '../tower/builders';

/*
 * The card a run earned, on the game-over screen, and the row of what this
 * browser has collected so far. Illustrated cards show their art; the rest
 * show the placeholder frame (numeral, a glyph, name, reading, how it is
 * earned) until the art exists.
 */

// Film grain, drawn by the browser: no asset to ship. Same trick the studio
// site uses for its overlay.
const GRAIN = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

/*
 * A card you haven't earned, as a tease: the real art, pixelated down to a
 * handful of blocks and dimmed under grain, so you can see there is a card
 * there without seeing the card. Drawn on a canvas at ~20 blocks across and
 * scaled up with smoothing off — CSS alone can't pixelate, and the SVG filter
 * route is patchy on Safari, which is where this app mostly lives.
 */
function PixelArt({ src, alt, className = '' }) {
    const ref = useRef(null);
    useEffect(() => {
        const canvas = ref.current;
        if (!canvas) return undefined;
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
            const cols = 20, rows = Math.round(cols * (img.naturalHeight / img.naturalWidth)) || 30;
            canvas.width = cols; canvas.height = rows;
            const ctx = canvas.getContext('2d');
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(img, 0, 0, cols, rows);
        };
        img.src = src;
        return () => { img.onload = null; };
    }, [src]);
    return (
        <div className={`relative aspect-[2/3] w-full overflow-hidden border border-surfaceLight/60 bg-background ${className}`} role="img" aria-label={alt}>
            <canvas ref={ref} aria-hidden="true" className="block h-full w-full" style={{ imageRendering: 'pixelated', filter: 'grayscale(0.55) brightness(0.5) contrast(1.1)' }} />
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-30 mix-blend-overlay" style={{ backgroundImage: GRAIN, backgroundSize: '160px 160px' }} />
        </div>
    );
}

export function ArcanaCard({ card, locked = false, className = '' }) {
    if (card.art) {
        if (locked) return <PixelArt src={card.art} alt={`${card.name}, not yet earned`} className={className} />;
        return (
            <img
                src={card.art}
                alt={`${card.name}. ${card.reading}`}
                className={`block w-full h-auto ${className}`}
                draggable="false"
            />
        );
    }
    // No art yet: the placeholder frame. Locked, it keeps its shape but gives
    // nothing away — numeral and name muted, the reading withheld. Its type is
    // sized from the card's own width (cqw: the frame is a container, index.css),
    // so it holds together wherever it is shown: 380px wide on a desk, 256px on
    // a phone, 210px looking out of the share sheet. The sizes are the 380px ones,
    // as shares of the frame's inner width (330px there), which is what a cqw measures.
    // (The frame's own padding is a percentage: a container cannot measure itself.)
    return (
        <div className={`arcana-frame aspect-[2/3] w-full flex flex-col items-center justify-between text-center px-[6.3%] py-[8.4%] ${locked ? 'opacity-60' : ''} ${className}`} role="img" aria-label={locked ? `${card.name}, not yet earned` : `${card.name}. ${card.reading}`}>
            <div className={`font-heading text-[length:11.36cqw] leading-none ${locked ? 'text-textSecondary' : 'text-accent'}`}>{card.numeral}</div>
            <div className="flex flex-col items-center">
                <div className="font-heading text-[length:45.4cqw] leading-none outline-text select-none" aria-hidden="true">{locked ? '?' : card.glyph}</div>
                {!locked && <div className="mt-[2.4cqw] font-data text-[length:max(8px,3.03cqw)] leading-none tracking-[0.2em] uppercase text-textSecondary">Illustration to come</div>}
            </div>
            <div>
                <div className={`font-heading text-[length:9.47cqw] leading-tight ${locked ? 'text-textSecondary' : 'text-accent'}`}>{card.name}</div>
                <div className="mx-auto my-[2.4cqw] h-px w-[12.1cqw] bg-accent/70" />
                {!locked && <div className="font-heading text-[length:max(12.5px,5.68cqw)] leading-snug text-textPrimary">{card.reading}</div>}
                <div className="mt-[3.6cqw] font-data text-[length:max(9px,3.33cqw)] leading-normal tracking-[0.2em] uppercase text-accent">{card.earn}</div>
            </div>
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
                {got ? card.earn : `Not yet · ${card.earn}`}{got && count > 1 ? ` · earned ${count} times` : ''}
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
 * of it (wrapping), a numeral and position beneath, and a ? for its words.
 * Used at the end of a run (with the run's unlocks marked, and Share) and on
 * the Your Arcana screen. Cards not yet earned show as a pixelated tease.
 *
 * With the tower on, a card is also something to wear: pass `onWear` (and
 * `worn`, the look worn now) and the card on the stage shows its look, with
 * a button to put it on the builder or take it off (WearLook, below).
 */
export function ArcanaStage({ owned, stage, setStage, unlocked = [], share = false, worn = null, onWear = null, className = '' }) {
    const shown = ARCANA[stage];
    const got = !!owned[shown.id];
    const isUnlocked = unlocked.some((a) => a.id === shown.id);
    const step = (d) => setStage((i) => (i + d + ARCANA.length) % ARCANA.length);
    // The cards a run unlocked come face down and are turned over by hand, one
    // at a time: the reveal is the player's. `turned` is the ones that have been.
    const [turned, setTurned] = useState(() => new Set());
    const faceDown = isUnlocked && !turned.has(shown.id);
    const turn = () => { if (!faceDown) return; play('woosh'); setTurned((s) => new Set(s).add(shown.id)); };
    const label = isUnlocked
        ? (unlocked.length > 1 ? `You unlocked ${unlocked.length} cards` : 'You unlocked') + (faceDown ? (unlocked.length > 1 ? ' · turn them over' : ' · turn it over') : '')
        : got ? '' : 'Not yet';
    // The card owns its width; the triangles don't take any: they sit just
    // outside it. On a phone the card is drawn a size down (256px of a 335px
    // body), which leaves each of them a 36px margin; from sm: there is more.
    const tri = 'absolute top-1/2 z-10 flex h-11 w-9 -translate-y-1/2 items-center justify-center text-textSecondary transition-colors hover:text-accent sm:w-11';
    return (
        <div className={`text-center ${className}`}>
            <p className={`min-h-[1.25em] font-data text-[12px] uppercase tracking-[0.15em] ${isUnlocked ? 'text-accent' : 'text-textSecondary'}`}>{label}</p>
            <div className="relative mx-auto mt-4 w-[min(256px,70vw)] sm:w-[380px]">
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
            {/* face down, the card keeps its numeral to itself */}
            <p className="mt-3 font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">{faceDown ? '?' : shown.numeral} · {stage + 1} / {ARCANA.length}</p>
            {!faceDown && onWear && <WearLook card={shown} got={got} worn={worn} onWear={onWear} className="mt-5" />}
            {!faceDown && share && got && <div className="mt-6 flex justify-center"><ShareArcana card={shown} /></div>}
        </div>
    );
}

/* The back of a card: the frame, a lattice, and the eye from the gate, open and looking. A tap turns it over. */
function CardBack({ onTurn }) {
    return (
        <button type="button" onClick={onTurn} aria-label="A card, face down. Turn it over" className="arcana-frame arcana-back flex aspect-[2/3] w-full flex-col items-center justify-between px-4 py-6 text-center sm:px-6 sm:py-8">
            <div className="font-data text-[10px] uppercase tracking-[0.3em] text-accent/70">Words Edge</div>
            <GateEye />
            <div className="font-data text-[11px] uppercase tracking-[0.2em] text-textSecondary">Tap to turn it over</div>
        </button>
    );
}

/*
 * A card's look, for the builder on the tower (src/tower/builders.js): the
 * figure as they would be dressed, and a button to wear it. One look is worn
 * at a time; taking it off goes back to the plain mason. A card not yet held
 * shows its look in shadow: something to play for. `onWear(id)` wears the
 * card's look, `onWear(null)` takes it off.
 */
export function WearLook({ card, got, worn, onWear, className = '' }) {
    const ref = useRef(null);
    const has = LOOKS.some((l) => l.card === card.id);
    useEffect(() => { if (has && ref.current) paintThumb(ref.current, card.id); }, [card.id, has]);
    if (!has) return null;
    const on = worn === card.id;
    return (
        <div className={`flex flex-col items-center gap-2 ${className}`}>
            <div className="flex items-center justify-center gap-4">
                <canvas
                    ref={ref}
                    aria-hidden="true"
                    className={`shrink-0 transition-[filter,opacity] duration-300 ${got ? '' : 'opacity-40 brightness-0 invert-[0.3]'}`}
                    style={{ width: BUILDER_W * 3, height: BUILDER_H * 3, imageRendering: 'pixelated' }}
                />
                {got ? (
                    <button
                        type="button"
                        onClick={() => onWear(on ? null : card.id)}
                        aria-pressed={on}
                        className={`pixel-btn px-5 py-3 font-data text-[12px] uppercase tracking-[0.12em] ${on ? 'is-primary text-textPrimary' : 'text-textSecondary hover:text-textPrimary'}`}
                    >
                        {on ? 'Wearing · take it off' : 'Wear it'}
                    </button>
                ) : (
                    <span className="font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary/60">Earn the card to wear it</span>
                )}
            </div>
            {got && <p className="font-heading text-sm text-textSecondary">{on ? 'Your builder wears this on the tower.' : 'Dress your builder as this card on the tower.'}</p>}
        </div>
    );
}

/* Share control: opens the share sheet for the card's page. */
export function ShareArcana({ card, className = '' }) {
    const [open, setOpen] = useState(false);
    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                className={`pixel-btn is-primary px-8 py-4 font-data text-[14px] uppercase tracking-[0.1em] ${className}`}
            >
                Share the card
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
            <div className="mb-3 flex items-baseline justify-between font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">
                <span>Your arcana</span>
                <span>{have} / {ARCANA.length}</span>
            </div>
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
                                title={got ? `${c.name} · ${c.earn}` : `Not yet · ${c.earn}`}
                                aria-label={got ? `See ${c.name}` : `Preview ${c.name}, not yet earned`}
                                aria-pressed={!!now}
                                style={shine}
                                className={`hover-target ${cls} hover:border-accent hover:text-accent transition-colors`}
                            >
                                {got ? c.numeral : '·'}
                            </button>
                        );
                    }
                    return <div key={c.id} title="Not yet" className={cls} aria-hidden="true">·</div>;
                })}
            </div>
        </div>
    );
}
