import React from 'react';

/* An arrow in pixels, the same squares as the triangles that page the arcana. */
const ARROW = ['...#...', '...##..', '######.', '#######', '######.', '...##..', '...#...'];
const CELLS = [];
ARROW.forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') CELLS.push([x, y]); }));

/*
 * The way to send a word, for a player with no Return key in mind: an arrow at the end of the answer
 * line, there once something is typed. It sits over the line's right edge (the line's wrapper is
 * `relative`, and the input keeps clear of it with its own padding), and pressing it does not take the
 * caret out of the line, so a phone's keyboard stays up. (The glitch is on the drawing, not the button:
 * its last frame holds `transform: none`, which would undo the button's own centring.)
 */
export default function SubmitArrow({ show, onSubmit }) {
    if (!show) return null;
    return (
        <button
            type="button"
            onPointerDown={(e) => e.preventDefault()}
            onClick={onSubmit}
            aria-label="Enter"
            className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-accent transition-colors hover:text-textPrimary"
        >
            <svg aria-hidden="true" className="glitch-in" viewBox="0 0 7 7" width="21" height="21" shapeRendering="crispEdges">
                {CELLS.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="currentColor" />)}
            </svg>
        </button>
    );
}
