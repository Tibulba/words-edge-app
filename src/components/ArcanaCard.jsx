import React, { useState } from 'react';
import { ARCANA } from '../game/arcana';
import { arcanaUrl, arcanaShareText } from '../game/arcanaShare';
import ShareModal from './ShareModal';

/*
 * The card a run earned, on the game-over screen, and the row of what this
 * browser has collected so far. Illustrated cards show their art; the rest
 * show the placeholder frame (numeral, a glyph, name, reading, how it is
 * earned) until the art exists.
 */

export function ArcanaCard({ card, className = '' }) {
    if (card.art) {
        return (
            <img
                src={card.art}
                alt={`${card.name}. ${card.reading}`}
                className={`block w-full h-auto ${className}`}
                draggable="false"
            />
        );
    }
    return (
        <div className={`arcana-frame aspect-[2/3] w-full flex flex-col items-center justify-between text-center px-6 py-8 ${className}`} role="img" aria-label={`${card.name}. ${card.reading}`}>
            <div className="font-heading text-3xl text-accent">{card.numeral}</div>
            <div className="flex flex-col items-center">
                <div className="font-heading font-bold text-[8rem] leading-none outline-text select-none" aria-hidden="true">{card.glyph}</div>
                <div className="mt-2 font-data text-[10px] tracking-[0.2em] uppercase text-textSecondary">Illustration to come</div>
            </div>
            <div>
                <div className="font-heading font-bold text-2xl text-accent tracking-tight">{card.name}</div>
                <div className="mx-auto my-2 h-px w-10 bg-accent/70" />
                <div className="font-heading text-base text-textPrimary">{card.reading}</div>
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
                className={`monolithic-btn !border-accent hover:!border-accent px-8 py-4 font-data text-[14px] uppercase tracking-[0.1em] ${className}`}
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
export function ArcanaCollection({ owned, current, onSelect, className = '' }) {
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
                    return got ? (
                        <button
                            key={c.id}
                            type="button"
                            onClick={() => onSelect && onSelect(c)}
                            title={`${c.name} · ${c.earn}`}
                            aria-label={`See ${c.name}`}
                            aria-pressed={!!now}
                            className={`hover-target ${cls} hover:border-accent hover:text-accent transition-colors`}
                        >
                            {c.numeral}
                        </button>
                    ) : (
                        <div key={c.id} title="Not yet" className={cls} aria-hidden="true">·</div>
                    );
                })}
            </div>
        </div>
    );
}
