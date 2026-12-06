import React, { useState } from 'react';
import { ARCANA } from '../game/arcana';
import { ArcanaCard } from '../components/ArcanaCard';

/*
 * The card lab: the whole arcana on one sheet, at /cards.html on the dev
 * server. Each card as the game sets it (ArcanaCard), and beside it the card
 * as it was first drawn (scripts/arcana, which the dev server can reach and a
 * build never ships), to judge the one against the other.
 *
 *   ?w=256      the cards' width in px (default 384)
 *   ?only=wordsmith,towel   just these (ids)
 *   ?drawn=0    without the drawn cards
 *   ?locked=1   as cards not yet earned
 *   ?over=1     start with the drawn card laid over the set one
 */
const q = new URLSearchParams(window.location.search);
const WIDTH = Number(q.get('w')) || 384;
const ONLY = (q.get('only') || '').split(',').filter(Boolean);
const DRAWN = q.get('drawn') !== '0';
const LOCKED = q.get('locked') === '1';
// the drawn card's file is the picture's, by name
const drawn = (card) => `/scripts/arcana/${card.art.split('/').pop()}`;

export default function CardLab() {
    const [over, setOver] = useState(q.get('over') === '1'); // the drawn card laid over the set one, to see what moved
    const cards = ONLY.length ? ARCANA.filter((c) => ONLY.includes(c.id)) : ARCANA;
    return (
        <div className="min-h-screen bg-background p-6 text-textSecondary">
            <div className="mb-6 flex items-center gap-6 font-data text-[11px] uppercase tracking-[0.15em]">
                <span>Card lab · set in code{DRAWN ? ' / as drawn' : ''}</span>
                {DRAWN && <button type="button" onClick={() => setOver((v) => !v)} className="pixel-btn px-3 py-2">{over ? 'Side by side' : 'Overlay'}</button>}
            </div>
            <div className="flex flex-wrap gap-x-10 gap-y-12">
                {cards.map((card) => (
                    <div key={card.id}>
                        <div className="mb-2 font-data text-[10px] uppercase tracking-[0.15em]">{card.id}</div>
                        <div className="relative flex gap-2">
                            <div className="flex-none" style={{ width: WIDTH }}><ArcanaCard card={card} locked={LOCKED} /></div>
                            {DRAWN && (
                                <img
                                    src={drawn(card)} alt="" width={WIDTH}
                                    className={over ? 'absolute left-0 top-0 opacity-50 mix-blend-screen' : 'flex-none'}
                                    style={{ width: WIDTH, height: WIDTH * 1.5 }}
                                />
                            )}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
