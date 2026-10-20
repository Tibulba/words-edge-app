import React, { useContext, useEffect, useState } from 'react';
import { FrameContext, TopBand } from './Frame';
import { useHoverCapable } from './ArcanaCard';

/*
 * The small chrome every screen shares: the way home, a ? that hides a note,
 * and a heading row that puts them beside the title. The chevron used to be
 * pinned to the top-left corner of the shell on its own; it sits with the
 * title now - "next to Points" in a run, next to "Your arcana" in the
 * collection - so the way back is where the eye already is.
 */

/* A chevron in pixels, muted, in a 44px target. */
export function Back({ onClick, className = '' }) {
    const rows = ['....#', '...#.', '..#..', '.#...', '..#..', '...#.', '....#'];
    const cells = [];
    rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') cells.push([x, y]); }));
    return (
        <button type="button" onClick={onClick} aria-label="Home" className={`flex h-11 w-11 shrink-0 items-center justify-center text-textSecondary/70 transition-colors hover:text-accent ${className}`}>
            <svg aria-hidden="true" viewBox="0 0 5 7" width="10" height="14" shapeRendering="crispEdges">
                {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="currentColor" />)}
            </svg>
        </button>
    );
}

/*
 * A ? that holds a note. On a desktop the note is a popover on hover; on a
 * phone a tap opens an overlay. Escape closes either. Same manners as the
 * card's ? on the arcana stage.
 */
export function Hint({ label, children, className = '' }) {
    const [open, setOpen] = useState(false);
    const hover = useHoverCapable();
    useEffect(() => {
        if (!open) return undefined;
        const onKey = (e) => e.key === 'Escape' && setOpen(false);
        window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
    }, [open]);
    return (
        <div className={`group relative ${className}`}>
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-expanded={open}
                aria-label={label}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-surfaceLight bg-background font-data text-[12px] text-textSecondary hover:border-accent hover:text-accent"
            >?</button>
            {hover ? (
                <div className={`absolute left-0 top-9 z-10 w-[260px] border border-surfaceLight bg-background p-4 text-left shadow-[0_12px_30px_rgba(0,0,0,0.6)] ${open ? 'block' : 'hidden group-hover:block'}`} role="note">
                    {children}
                </div>
            ) : open && (
                <div
                    className="fixed inset-0 z-30 flex items-center justify-center bg-background/90 p-6 backdrop-blur-sm"
                    onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}
                    role="dialog" aria-modal="true" aria-label={label}
                >
                    <div className="glitch-in w-full max-w-sm border border-surfaceLight bg-background p-6 text-left">
                        <div className="mb-3 flex items-center justify-between">
                            <span className="font-data text-[11px] uppercase tracking-[0.2em] text-accent">{label}</span>
                            <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="font-heading text-xl leading-none text-textSecondary hover:text-accent">✕</button>
                        </div>
                        {children}
                    </div>
                </div>
            )}
        </div>
    );
}

/* A screen's heading row: the way home, the title, a ? if there is a note, and
   whatever belongs at the right. */
export function ScreenHead({ onBack, title, hint = null, hintLabel = 'About this', right = null, className = '' }) {
    // inside a page frame the heading row goes up into the top band, so every
    // screen's heading sits in the same spot; elsewhere it stays in the flow
    const inFrame = !!useContext(FrameContext).top;
    const row = (
        <div className={`flex w-full items-center gap-1 ${className}`}>
            {onBack && <Back onClick={onBack} className="-ml-[21px]" />}
            <h2 className="font-heading text-2xl font-bold tracking-tight">{title}</h2>
            {hint && (
                <Hint label={hintLabel} className="ml-2">
                    <p className="font-heading text-base leading-relaxed text-textPrimary">{hint}</p>
                </Hint>
            )}
            {right && <div className="ml-auto">{right}</div>}
        </div>
    );
    return inFrame ? <TopBand>{row}</TopBand> : row;
}
