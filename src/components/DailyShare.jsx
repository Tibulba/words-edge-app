import React, { useState } from 'react';
import ShareModal from './ShareModal';
import { dailyShareText, dailyUrl, TRAIL_SKIPPED } from '../game/daily';

/*
 * The Daily's result, shared. The line that travels is game/daily's
 * ("Words Edge #142 · 1,250 · 18 cards", then the run as a row of squares);
 * the sheet is ShareModal, with the result as a ticket where a card would be.
 */

/* The run as a strip of bricks: red where a word landed, dark where the card was skipped. */
export function Trail({ trail = '', className = '' }) {
    const cells = [...trail];
    if (!cells.length) return null;
    return (
        <div className={`flex flex-wrap justify-center gap-[3px] ${className}`} aria-label={`${cells.filter((g) => g !== TRAIL_SKIPPED).length} cards cleared, ${cells.filter((g) => g === TRAIL_SKIPPED).length} skipped`}>
            {cells.map((g, i) => <span key={i} className={`h-2.5 w-2.5 ${g === TRAIL_SKIPPED ? 'bg-surfaceLight' : 'bg-accent'}`} />)}
        </div>
    );
}

export function DailyTicket({ result, className = '' }) {
    const { day, peak = 0, cleared = 0, trail = '' } = result;
    return (
        <div className={`border border-accent bg-background px-5 pb-10 pt-5 text-center ${className}`}>
            <p className="font-data text-[10px] uppercase tracking-[0.2em] text-textSecondary">Words Edge · Daily #{day}</p>
            <div className="mt-2 font-heading text-4xl font-bold leading-none tabular-nums text-accent">{peak.toLocaleString('en-GB')}</div>
            <p className="mt-1 font-data text-[10px] uppercase tracking-[0.15em] text-textSecondary">{cleared} {cleared === 1 ? 'card' : 'cards'}</p>
            <Trail trail={trail} className="mx-auto mt-3 max-w-[150px]" />
        </div>
    );
}

/* The button and the sheet. `result` is { day, peak, cleared, trail }. */
export function DailyShare({ result, primary = true, label = 'Share your result', className = '' }) {
    const [open, setOpen] = useState(false);
    const cls = primary
        ? `pixel-btn is-primary px-8 py-4 font-data text-[14px] uppercase tracking-[0.1em] ${className}`
        : `border border-surfaceLight bg-background px-8 py-4 font-data text-[14px] uppercase tracking-[0.1em] text-textSecondary transition-colors hover:border-accent/50 hover:text-textPrimary ${className}`;
    return (
        <>
            <button type="button" onClick={() => setOpen(true)} className={cls}>{label}</button>
            <ShareModal
                open={open}
                onClose={() => setOpen(false)}
                url={dailyUrl()}
                text={dailyShareText(result)}
                title={`Words Edge · Daily #${result.day}`}
                preview={<DailyTicket result={result} />}
            />
        </>
    );
}
