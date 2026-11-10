import { createClient } from '@supabase/supabase-js';

/*
 * Accounts and the leaderboard live in Supabase. Without the two env
 * variables the client is null and the app runs exactly as before, with no
 * sign-in and no board: nothing in the game depends on it.
 *
 *   VITE_SUPABASE_URL=https://<project>.supabase.co
 *   VITE_SUPABASE_ANON_KEY=<anon key>
 *
 * The table and its rules are in README.md.
 */
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const supabase = url && key ? createClient(url, key) : null;
export const hasCloud = !!supabase;

export async function signInWithGoogle() {
    if (!supabase) return;
    await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } });
}
export async function signInWithEmail(email) {
    if (!supabase) return { error: new Error('No cloud') };
    return supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin } });
}
export async function signOut() { if (supabase) await supabase.auth.signOut(); }

/* The player's display name: their chosen one, else the first part of the email. */
export function nameOf(user) {
    return user?.user_metadata?.handle || user?.user_metadata?.full_name || (user?.email ? user.email.split('@')[0] : 'Player');
}
export async function setHandle(handle) {
    if (!supabase) return;
    await supabase.auth.updateUser({ data: { handle } });
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
        await supabase.from('scores').upsert({ user_id: user.id, handle }, { onConflict: 'user_id' });
        await supabase.from('daily_scores').update({ handle }).eq('user_id', user.id);
    }
}

/* The Daily's board (supabase/daily.sql): one row a player a day. A day is one attempt, so the row is simply written. */
export async function submitDaily(user, { day, peak = 0, cleared = 0 }) {
    if (!supabase || !user) return;
    await supabase.from('daily_scores').upsert({ user_id: user.id, day, handle: nameOf(user), peak, cleared, played_at: new Date().toISOString() }, { onConflict: 'user_id,day' });
}
export async function dailyTop(day, limit = 10) {
    if (!supabase) return [];
    const { data } = await supabase.from('daily_scores').select('handle,peak,cleared').eq('day', day).order('peak', { ascending: false }).limit(limit);
    return data || [];
}
export async function myDailyRank(user, day) {
    if (!supabase || !user) return null;
    const { data } = await supabase.from('daily_scores').select('peak').eq('user_id', user.id).eq('day', day).maybeSingle();
    if (!data) return null;
    const { count } = await supabase.from('daily_scores').select('*', { count: 'exact', head: true }).eq('day', day).gt('peak', data.peak);
    return { rank: (count || 0) + 1, peak: data.peak };
}

/* Keep the all-time best; the table holds one row a player, highest peak wins. */
export async function submitBest(user, peak, cleared) {
    if (!supabase || !user) return;
    const { data } = await supabase.from('scores').select('best').eq('user_id', user.id).maybeSingle();
    if (data && data.best >= peak) return;
    await supabase.from('scores').upsert({ user_id: user.id, handle: nameOf(user), best: peak, cleared, played_at: new Date().toISOString() }, { onConflict: 'user_id' });
}

export async function topScores(limit = 50) {
    if (!supabase) return [];
    const { data } = await supabase.from('scores').select('handle,best,cleared,played_at').order('best', { ascending: false }).limit(limit);
    return data || [];
}
/* Where the player stands on the all-time board: { rank, best, of } - `of` is how many are on it. */
export async function myRank(user) {
    if (!supabase || !user) return null;
    const { data } = await supabase.from('scores').select('best').eq('user_id', user.id).maybeSingle();
    if (!data) return null;
    const [{ count: above }, { count: of }] = await Promise.all([
        supabase.from('scores').select('*', { count: 'exact', head: true }).gt('best', data.best),
        supabase.from('scores').select('*', { count: 'exact', head: true }),
    ]);
    return { rank: (above || 0) + 1, best: data.best, of: of || 0 };
}
