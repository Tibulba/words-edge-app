/*
 * The daily: one run a day, the same cards for everyone. The seed is the
 * date, so the engine deals the same sequence on every phone; the number
 * counts days since the first daily. One go a day, the result kept.
 */
const EPOCH = Date.UTC(2026, 9, 14); // 14 October 2026, daily #1
const KEY = 'we:daily';

const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const write = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private mode */ } };

export function todaysDaily() {
    const now = new Date();
    const dayUTC = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const number = Math.floor((dayUTC - EPOCH) / 86400000) + 1;
    const key = new Date(dayUTC).toISOString().slice(0, 10);
    const label = now.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    let seed = 0; for (const ch of key) seed = (seed * 31 + ch.charCodeAt(0)) % 1000003;
    const played = read()[key] || null;
    return { number, key, label, seed: seed + 7, played, record: (r) => { const all = read(); all[key] = r; write(all); } };
}

/* How many days in a row, counting back from today (or yesterday, if today is not played yet). */
export function streak() {
    const all = read(); let n = 0; const d = new Date();
    if (!all[d.toISOString().slice(0, 10)]) d.setDate(d.getDate() - 1);
    while (all[d.toISOString().slice(0, 10)]) { n += 1; d.setDate(d.getDate() - 1); }
    return n;
}
