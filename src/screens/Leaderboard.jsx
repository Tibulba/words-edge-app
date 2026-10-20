import React, { useEffect, useState } from 'react';
import { hasCloud, topScores, myRank, nameOf } from '../lib/supabase';
import { ScreenHead } from '../components/Nav';

/* All time, by best peak. The player's own line is marked, and their rank shown even when off the top fifty. */
export default function Leaderboard({ user, onBack, onSignIn }) {
    const [rows, setRows] = useState(null);
    const [me, setMe] = useState(null);
    useEffect(() => { topScores(50).then(setRows); if (user) myRank(user).then(setMe); }, [user]);
    if (!hasCloud) return <div className="pt-1"><ScreenHead onBack={onBack} title="All time" /><p className="mt-4 font-heading text-base text-textSecondary">The board is not switched on in this build.</p></div>;
    const mine = nameOf(user);
    return (
        <div className="pt-1">
            <ScreenHead onBack={onBack} title="All time" right={me && <span className="font-data text-[11px] uppercase tracking-[0.12em] text-accent">You · #{me.rank}</span>} />
            {!user && (
                <button type="button" onClick={onSignIn} className="mt-3 font-data text-[12px] uppercase tracking-[0.15em] text-textSecondary hover:text-accent">Sign in to get on it →</button>
            )}
            <ol className="mt-6 divide-y divide-surfaceLight border-y border-surfaceLight">
                {rows === null && <li className="py-4 font-data text-[11px] uppercase tracking-[0.12em] text-textSecondary">Loading</li>}
                {rows && rows.length === 0 && <li className="py-4 font-heading text-base text-textSecondary">No one yet. Be the first.</li>}
                {rows && rows.map((r, i) => {
                    const you = user && r.handle === mine && me && r.best === me.best;
                    return (
                        <li key={`${r.handle}-${i}`} className={`flex items-center gap-4 py-3 ${you ? 'text-accent' : ''}`}>
                            <span className="w-8 font-data text-[12px] tabular-nums text-textSecondary">{i + 1}</span>
                            <span className="min-w-0 flex-1 truncate font-heading text-lg">{r.handle}</span>
                            <span className="font-heading text-lg font-bold tabular-nums">{r.best.toLocaleString('en-GB')}</span>
                        </li>
                    );
                })}
            </ol>
        </div>
    );
}
