import React, { useEffect, useRef, useState } from 'react';
import { ARCANA } from '../game/arcana';
import { arcanaUrl, arcanaShareText } from '../game/arcanaShare';
import ShareModal from './ShareModal';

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
    // nothing away — numeral and name muted, the reading withheld.
    return (
        <div className={`arcana-frame aspect-[2/3] w-full flex flex-col items-center justify-between text-center px-6 py-8 ${locked ? 'opacity-60' : ''} ${className}`} role="img" aria-label={locked ? `${card.name}, not yet earned` : `${card.name}. ${card.reading}`}>
            <div className={`font-heading text-3xl ${locked ? 'text-textSecondary' : 'text-accent'}`}>{card.numeral}</div>
            <div className="flex flex-col items-center">
                <div className="font-heading font-bold text-[8rem] leading-none outline-text select-none" aria-hidden="true">{locked ? '?' : card.glyph}</div>
                {!locked && <div className="mt-2 font-data text-[10px] tracking-[0.2em] uppercase text-textSecondary">Illustration to come</div>}
            </div>
            <div>
                <div className={`font-heading font-bold text-2xl tracking-tight ${locked ? 'text-textSecondary' : 'text-accent'}`}>{card.name}</div>
                <div className="mx-auto my-2 h-px w-10 bg-accent/70" />
                {!locked && <div className="font-heading text-base text-textPrimary">{card.reading}</div>}
                <div className="mt-3 font-data text-[11px] tracking-[0.2em] uppercase text-accent">{card.earn}</div>
            </div>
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
                className={`monolithic-btn is-primary px-8 py-4 font-data text-[14px] uppercase tracking-[0.1em] ${className}`}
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
export function ArcanaCollection({ owned, current, onSelect, browseLocked = false, className = '' }) {
    const have = Object.keys(owned || {}).length;
    return (
        <div className={className}>
            <div className="mb-3 flex items-baseline justify-between font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">
                <span>Your arcana</span>
                <span>{have} / {ARCANA.length}</span>
            </div>
            <div className="grid grid-cols-8 gap-1.5 sm:grid-cols-[repeat(15,minmax(0,1fr))]">
                {ARCANA.map((c) => {
                    const got = owned && owned[c.id];
                    const now = current && current.id === c.id;
                    const cls = `aspect-[2/3] flex items-center justify-center border font-heading text-[11px] ${
                        now ? 'border-accent text-accent' : got ? 'border-surfaceLight text-textPrimary' : 'border-surfaceLight/60 text-textSecondary/40'
                    }`;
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
