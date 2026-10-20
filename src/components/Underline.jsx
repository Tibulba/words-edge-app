import React from 'react';

/*
 * The line you write on, and the clock. One 2 px track in the disabled grey;
 * over it, from the left, the red of what is left - of the card's value, or of
 * the time. As it drains, the line goes grey behind it: a progress bar that is
 * also the underline. `ms` is how long the fill takes to reach a new width (a
 * tick's length, so it slides rather than steps). `alarm` turns the track red
 * for a beat, for a refused word.
 */
export default function Underline({ fraction, ms = 600, alarm = false, className = '' }) {
    const f = Math.max(0, Math.min(1, fraction));
    return (
        <div aria-hidden="true" className={`h-[2px] w-full transition-colors duration-300 ${alarm ? 'bg-accent/40' : 'bg-surfaceLight'} ${className}`}>
            <div className="h-full bg-accent" style={{ width: `${f * 100}%`, transition: `width ${ms}ms linear` }} />
        </div>
    );
}
