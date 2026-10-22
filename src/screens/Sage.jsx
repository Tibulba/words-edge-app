import React, { useEffect, useState } from 'react';
import { ScreenHead } from '../components/Nav';
import { hasCloud } from '../lib/supabase';
import { sageTally, reviewPair, ENOUGH } from '../game/sage';

/*
 * The S.A.G.E. review: every word players have stood by, per card, with how
 * many different devices are behind it. Approve and it is accepted for
 * everyone at once; reject and it never will be, however many stand by it;
 * leave it and it is accepted on its own once ENOUGH devices agree. Only the
 * admin sees the way in (VITE_SAGE_ADMIN, a comma list of emails).
 */
const ADMINS = (import.meta.env.VITE_SAGE_ADMIN || 'tiberiu.capsali@gmail.com').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
export const isSageAdmin = (user) => !!user?.email && ADMINS.includes(user.email.toLowerCase());

const TABS = [['pending', 'Pending'], ['approved', 'Approved'], ['rejected', 'Rejected'], ['all', 'All']];

export default function Sage({ user, onBack }) {
    const [tab, setTab] = useState('pending');
    const [rows, setRows] = useState([]);
    const [busy, setBusy] = useState(false);
    const [filter, setFilter] = useState('');

    const load = async (t = tab) => {
        setBusy(true);
        setRows(await sageTally({ status: t }));
        setBusy(false);
    };
    useEffect(() => { if (isSageAdmin(user) && hasCloud) load(tab); }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps

    const decide = async (row, status) => {
        const ok = await reviewPair(row.prompt, row.word, status);
        if (ok) setRows((rs) => rs.map((r) => (r.prompt === row.prompt && r.word === row.word ? { ...r, status } : r)).filter((r) => tab === 'all' || r.status === tab));
    };

    const shown = rows.filter((r) => !filter || r.word.includes(filter.toLowerCase()) || (r.label || r.prompt).toLowerCase().includes(filter.toLowerCase()));

    return (
        <div className="pt-1">
            <ScreenHead
                onBack={onBack}
                title="S.A.G.E."
                hintLabel="The learning dictionary"
                hint={`Words players stood by, per card, with how many different devices are behind each. Approve and it is accepted for everyone now; reject and it never is; leave it and it is accepted on its own at ${ENOUGH} devices.`}
            />
            {!isSageAdmin(user) ? (
                <p className="mt-6 font-heading text-base text-textSecondary">This room is not for you.</p>
            ) : !hasCloud ? (
                <p className="mt-6 font-heading text-base text-textSecondary">The cloud is not switched on in this build, so there is nothing to review here yet. Stands are still kept on each device.</p>
            ) : (
                <>
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                        {TABS.map(([id, label]) => (
                            <button key={id} type="button" onClick={() => setTab(id)} className={`border px-3 py-2 font-data text-[11px] uppercase tracking-[0.15em] transition-colors ${tab === id ? 'border-accent text-accent' : 'border-surfaceLight text-textSecondary hover:border-accent/50'}`}>{label}</button>
                        ))}
                        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter" aria-label="Filter" className="ml-auto min-w-0 w-28 border border-surfaceLight bg-transparent px-3 py-2 font-data text-[11px] uppercase tracking-[0.15em] outline-none focus:border-accent/60 placeholder:text-textSecondary/40" />
                    </div>
                    <div className="mt-2 flex items-baseline justify-between font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">
                        <span>{busy ? 'Fetching…' : `${shown.length} ${shown.length === 1 ? 'word' : 'words'}`}</span>
                        <button type="button" onClick={() => load()} className="hover:text-accent">Refresh</button>
                    </div>
                    <ul className="mt-3 divide-y divide-surfaceLight border-y border-surfaceLight">
                        {shown.map((r) => (
                            <li key={`${r.prompt}:${r.word}`} className="flex items-center gap-3 py-3">
                                <div className="min-w-0 flex-1">
                                    <div className="truncate font-heading text-lg font-bold capitalize">{r.word}</div>
                                    <div className="font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">
                                        {r.label || r.prompt} · {r.devices} {r.devices === 1 ? 'device' : 'devices'} · {r.stands} {r.stands === 1 ? 'stand' : 'stands'}
                                        {r.status !== 'pending' && <span className={r.status === 'approved' ? ' text-accent' : ' text-textSecondary/60'}> · {r.status}</span>}
                                        {r.flagged && <span className="text-accent"> · flagged, needs you</span>}
                                        {r.status === 'pending' && !r.flagged && r.devices >= ENOUGH && <span className="text-accent"> · accepted at {ENOUGH}</span>}
                                    </div>
                                </div>
                                {r.status !== 'approved' && <button type="button" onClick={() => decide(r, 'approved')} className="border border-surfaceLight px-3 py-2 font-data text-[11px] uppercase tracking-[0.12em] text-accent hover:border-accent/50">Approve</button>}
                                {r.status !== 'rejected' && <button type="button" onClick={() => decide(r, 'rejected')} className="border border-surfaceLight px-3 py-2 font-data text-[11px] uppercase tracking-[0.12em] text-textSecondary hover:border-accent/50 hover:text-textPrimary">Reject</button>}
                                {r.status !== 'pending' && <button type="button" onClick={() => decide(r, 'pending')} className="font-data text-[11px] uppercase tracking-[0.12em] text-textSecondary/60 hover:text-textPrimary">Undo</button>}
                            </li>
                        ))}
                        {!busy && !shown.length && <li className="py-6 text-center font-heading text-base text-textSecondary">Nothing here.</li>}
                    </ul>
                </>
            )}
        </div>
    );
}
