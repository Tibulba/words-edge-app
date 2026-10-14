import React, { useState } from 'react';

/* The day's result, as a line to paste anywhere: the number, the peak, the cards, the arcana drawn. */
export function dailyText(daily, peak, cleared, card) {
    return `Words Edge #${daily.number}\n${peak.toLocaleString('en-GB')} peak · ${cleared} ${cleared === 1 ? 'card' : 'cards'}${card ? ` · drew ${card.name}` : ''}\nhttps://wordsedge.app`;
}

export function ShareDaily({ daily, peak, cleared, card }) {
    const [done, setDone] = useState('');
    const share = async () => {
        const text = dailyText(daily, peak, cleared, card);
        try {
            if (navigator.share) { await navigator.share({ text }); setDone('Shared'); return; }
            await navigator.clipboard.writeText(text); setDone('Copied');
        } catch { /* cancelled */ }
    };
    return (
        <button type="button" onClick={share} className="monolithic-btn !border-accent hover:!border-accent px-8 py-4 font-data text-[14px] uppercase tracking-[0.1em]">
            {done || 'Share the result'}
        </button>
    );
}
