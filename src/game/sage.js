import { supabase, hasCloud } from '../lib/supabase';
import { blocked } from './blocklist';

/*
 * S.A.G.E. - the dictionary that learns. When a player stands by a word the
 * book does not have for a card ("Not in our book for Movies" - "I don't
 * care, I'm right"), the pair (prompt, word) is kept:
 *
 *   - on this device, so the same player is never asked twice: from then on
 *     the word is simply accepted for that prompt, at full value;
 *   - in the cloud, when there is one, as one voice from one anonymous device
 *     (table sage_stands). A view tallies how many different devices stand
 *     behind each pair; Tiberiu reviews that tally (screens/Sage.jsx) and
 *     approves or rejects by hand (table sage_review); a pair ENOUGH devices
 *     have stood by is accepted on its own unless he has rejected it. What is
 *     accepted (view sage_accepted) is fetched at start-up and the shipped
 *     lists are folded from it now and then. The SQL is in supabase/sage.sql.
 *
 * Nothing here decides a word's fate alone: checkWord asks `learned` after
 * the shipped lists have said no.
 */
const KEY = 'we:sage';
const DEVICE_KEY = 'we:device';
export const ENOUGH = 15;             // different devices that must agree before a word is everyone's
export const STANDS_PER_RUN = 3;      // how many times one run may stand by a word

const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const write = (m) => { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* full or private */ } };
const norm = (w) => w.trim().toLowerCase();

let mine = read();                      // { [prompt]: [word] } - this device's stands
let everyone = {};                      // { [prompt]: Set(word) } - what the cloud has accepted

export function deviceId() {
    try {
        let id = localStorage.getItem(DEVICE_KEY);
        if (!id) { id = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`; localStorage.setItem(DEVICE_KEY, id); }
        return id;
    } catch { return 'anon'; }
}

/* Is this (prompt, word) accepted by the learning dictionary? */
export function learned(promptVal, word) {
    const w = norm(word);
    return (mine[promptVal] || []).includes(w) || !!everyone[promptVal]?.has(w);
}

/* The player stands by a word for a prompt. Kept here; sent to the cloud as one voice. */
export function stand(promptVal, promptLabel, word) {
    const w = norm(word);
    if (!w) return;
    const list = mine[promptVal] || [];
    if (!list.includes(w)) { mine = { ...mine, [promptVal]: [...list, w] }; write(mine); }
    if (hasCloud) {
        // a word on the flagged list is recorded like any other, but marked: it
        // never becomes everyone's on its own, only if Tiberiu approves it by hand
        supabase.from('sage_stands').insert({ prompt: promptVal, label: promptLabel, word: w, device: deviceId(), flagged: blocked(w) }).then(() => {}, () => {});
    }
}

/* All the pairs this device has stood by. */
export const myStands = () => Object.entries(mine).flatMap(([p, ws]) => ws.map((w) => ({ prompt: p, word: w })));

/* Fetch what the cloud has accepted (approved by hand, or ENOUGH devices, not rejected and not flagged). Quiet on failure. */
export async function syncSage() {
    if (!hasCloud) return;
    try {
        const { data } = await supabase.from('sage_accepted').select('prompt, word');
        if (!data) return;
        const next = {};
        for (const { prompt, word } of data) {
            if (!next[prompt]) next[prompt] = new Set();
            next[prompt].add(norm(word));
        }
        everyone = next;
    } catch { /* offline */ }
}

// ── the review, for the admin screen ────────────────────────────────────────
/* The tally: every pair with how many devices and stands are behind it, and its status. Newest first. */
export async function sageTally({ status = 'pending', limit = 200 } = {}) {
    if (!hasCloud) return [];
    let q = supabase.from('sage_tally').select('prompt, label, word, devices, stands, flagged, first_seen, last_seen, status').order('devices', { ascending: false }).order('last_seen', { ascending: false }).limit(limit);
    if (status !== 'all') q = q.eq('status', status);
    const { data, error } = await q;
    return error ? [] : data;
}

/* Approve or reject a pair by hand; 'pending' clears a decision. */
export async function reviewPair(promptVal, word, status) {
    if (!hasCloud) return false;
    const { error } = await supabase.from('sage_review').upsert({ prompt: promptVal, word: norm(word), status, decided_at: new Date().toISOString() }, { onConflict: 'prompt,word' });
    return !error;
}
