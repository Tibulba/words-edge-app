import React, { useEffect, useState } from 'react';
import { ScreenHead } from '../components/Nav';
import { DailyShare, Trail } from '../components/DailyShare';
import { dateOf, streak, untilNext } from '../game/daily';
import { hasCloud, submitDaily, dailyTop, nameOf } from '../lib/supabase';

/*
 * A Daily already played: what it came to, the streak, the day's board, and
 * when the next one opens. The run itself is WordsEdge with `daily` set; this
 * is where the day's button leads once the run has ended.
 */
export default function Daily({ day, result, user, onBack, onSignIn }) {
    const [left, setLeft] = useState(untilNext);
    useEffect(() => { const id = setInterval(() => setLeft(untilNext()), 20000); return () => clearInterval(id); }, []);
    const [rows, setRows] = useState(null);
    useEffect(() => {
        if (!hasCloud) return;
        // a player who signed in after the run still gets on the day's board
        const put = user ? submitDaily(user, result) : Promise.resolve();
        put.then(() => dailyTop(day, 10)).then(setRows);
    }, [day, user, result]);
    const days = streak();
    const date = dateOf(day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    const mine = nameOf(user);
    return (
        <div className="pt-1 text-center">
            <ScreenHead
                onBack={onBack}
                title={`Daily #${day}`}
                hintLabel="The Daily"
                hint="One run a day, the same cards for everyone, one attempt. Your result stands until midnight, when the next one opens."
            />
            <p className="mt-4 font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">{date}{result.walked ? ' · walked away' : ''}</p>
            <div className="mt-3 font-heading text-7xl font-bold leading-none tracking-tight tabular-nums text-accent">{result.peak.toLocaleString('en-GB')}</div>
            <p className="mt-2 font-data text-[12px] uppercase tracking-[0.1em] text-textSecondary">Peak · {result.cleared} {result.cleared === 1 ? 'card' : 'cards'} cleared</p>
            <Trail trail={result.trail} className="mx-auto mt-4 max-w-[240px]" />
            {days > 1 && <p className="mt-4 font-data text-[11px] uppercase tracking-[0.15em] text-accent">{days} days running</p>}
            <div className="mt-8 flex justify-center"><DailyShare result={result} /></div>
            <p className="mt-6 font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">Next daily in {left}</p>

            {hasCloud && (
                <div className="mt-10 text-left">
                    <div className="mb-2 flex items-baseline justify-between font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">
                        <span>Today's board</span>
                        {!user && <button type="button" onClick={onSignIn} className="hover:text-accent">Sign in to put yours up →</button>}
                    </div>
                    <ol className="divide-y divide-surfaceLight border-y border-surfaceLight">
                        {rows === null && <li className="py-3 font-data text-[11px] uppercase tracking-[0.12em] text-textSecondary">Loading</li>}
                        {rows && rows.length === 0 && <li className="py-3 font-heading text-base text-textSecondary">No one on it yet today.</li>}
                        {rows && rows.map((r, i) => {
                            const you = user && r.handle === mine && r.peak === result.peak;
                            return (
                                <li key={`${r.handle}-${i}`} className={`flex items-center gap-4 py-2 ${you ? 'text-accent' : ''}`}>
                                    <span className="w-6 font-data text-[12px] tabular-nums text-textSecondary">{i + 1}</span>
                                    <span className="min-w-0 flex-1 truncate font-heading text-base">{r.handle}</span>
                                    <span className="font-data text-[11px] uppercase tracking-[0.1em] text-textSecondary">{r.cleared} {r.cleared === 1 ? 'card' : 'cards'}</span>
                                    <span className="font-heading text-base font-bold tabular-nums">{r.peak.toLocaleString('en-GB')}</span>
                                </li>
                            );
                        })}
                    </ol>
                </div>
            )}
        </div>
    );
}
