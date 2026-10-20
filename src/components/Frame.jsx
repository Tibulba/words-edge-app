import React, { createContext, useContext } from 'react';
import { createPortal } from 'react-dom';

/*
 * Every page sits in the same frame: a top band and a footer of fixed height
 * (see .we-top / .we-foot in index.css). App renders the bands and hands their
 * DOM nodes down through this context; a screen puts whatever belongs up there
 * inside <TopBand> or <FootBand>, and it lands in the band through a portal,
 * so the same row is in the same spot on every screen.
 */
export const FrameContext = createContext({ top: null, foot: null });

function Band({ node, children }) {
    return node ? createPortal(<div className="we-band-row">{children}</div>, node) : null;
}
export function TopBand({ children }) { const { top } = useContext(FrameContext); return <Band node={top}>{children}</Band>; }
export function FootBand({ children }) { const { foot } = useContext(FrameContext); return <Band node={foot}>{children}</Band>; }
