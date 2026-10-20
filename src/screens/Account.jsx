import React, { useEffect, useState } from 'react';
import { supabase, hasCloud, signInWithGoogle, signInWithEmail, signOut, nameOf, setHandle } from '../lib/supabase';
import { ScreenHead } from '../components/Nav';

/* Who you are, for the board: Google, or a link by email. No passwords. */
export function useUser() {
    const [user, setUser] = useState(null);
    useEffect(() => {
        if (!supabase) return undefined;
        supabase.auth.getSession().then(({ data }) => setUser(data.session?.user || null));
        const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => setUser(session?.user || null));
        return () => sub.subscription.unsubscribe();
    }, []);
    return user;
}

export default function Account({ user, onBack }) {
    const [email, setEmail] = useState('');
    const [sent, setSent] = useState(false);
    const [handle, setH] = useState(nameOf(user));
    useEffect(() => { setH(nameOf(user)); }, [user]);
    if (!hasCloud) return <div className="pt-1"><ScreenHead onBack={onBack} title="Account" /><p className="mt-4 font-heading text-base text-textSecondary">Accounts are not switched on in this build.</p></div>;
    if (user) {
        return (
            <div className="pt-1">
                <ScreenHead onBack={onBack} title="Your name on the board" />
                <div className="mt-4 flex gap-2">
                    <input value={handle} onChange={(e) => setH(e.target.value.slice(0, 20))} aria-label="Your name" className="min-w-0 flex-1 border border-surfaceLight bg-transparent px-3 py-3 font-heading text-lg outline-none focus:border-accent/60" />
                    <button type="button" onClick={() => setHandle(handle.trim() || nameOf(user))} className="monolithic-btn is-primary px-5 font-data text-[12px] uppercase tracking-[0.1em]">Save</button>
                </div>
                <p className="mt-3 font-data text-[11px] uppercase tracking-[0.12em] text-textSecondary">{user.email}</p>
                <button type="button" onClick={signOut} className="mt-8 font-data text-[12px] uppercase tracking-[0.15em] text-textSecondary hover:text-accent">Sign out</button>
            </div>
        );
    }
    return (
        <div className="pt-1">
            <ScreenHead onBack={onBack} title="Get on the board" />
            <p className="mt-2 font-heading text-base text-textSecondary">Sign in and your best run goes on the all-time leaderboard. No password: Google, or a link by email.</p>
            <button type="button" onClick={signInWithGoogle} className="monolithic-btn mt-6 w-full px-6 py-4 font-data text-[13px] uppercase tracking-[0.12em]">Continue with Google</button>
            <div className="my-4 text-center font-data text-[11px] uppercase tracking-[0.15em] text-textSecondary">or</div>
            {sent ? (
                <p className="font-heading text-base">Check your email for the link.</p>
            ) : (
                <form onSubmit={async (e) => { e.preventDefault(); const { error } = await signInWithEmail(email.trim()); if (!error) setSent(true); }} className="flex gap-2">
                    <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@email.com" aria-label="Email" className="min-w-0 flex-1 border border-surfaceLight bg-transparent px-3 py-3 font-heading text-base outline-none focus:border-accent/60 placeholder:text-textSecondary/40" />
                    <button type="submit" className="monolithic-btn is-primary px-5 font-data text-[12px] uppercase tracking-[0.1em]">Send link</button>
                </form>
            )}
        </div>
    );
}
