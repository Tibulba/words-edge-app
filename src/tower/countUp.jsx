import { useEffect, useRef, useState } from 'react';

export const calm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/* A number that runs up to its value instead of jumping, so a gain is felt. A fall is shown at once: a bleed is already a tick at a time. */
export function useCountUp(value, ms = 420) {
    const [shown, setShown] = useState(value);
    const at = useRef(value);
    useEffect(() => {
        const start = at.current;
        if (value <= start || calm()) { at.current = value; setShown(value); return undefined; }
        const t0 = performance.now();
        let raf = 0;
        const step = (now) => {
            const u = Math.min(1, (now - t0) / ms), n = Math.round(start + (value - start) * (1 - (1 - u) ** 3));
            at.current = n; setShown(n);
            if (u < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
        return () => cancelAnimationFrame(raf);
    }, [value, ms]);
    return shown;
}

/* A final figure: counted up from nothing as it appears. */
export function Tally({ to, ms = 1100 }) {
    const [n, setN] = useState(calm() ? to : 0);
    useEffect(() => {
        if (calm()) { setN(to); return undefined; }
        const t0 = performance.now();
        let raf = 0;
        const step = (now) => { const u = Math.min(1, (now - t0) / ms); setN(Math.round(to * (1 - (1 - u) ** 3))); if (u < 1) raf = requestAnimationFrame(step); };
        raf = requestAnimationFrame(step);
        return () => cancelAnimationFrame(raf);
    }, [to, ms]);
    return n.toLocaleString('en-GB');
}
