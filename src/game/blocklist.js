/*
 * Words the game will not learn and does not count as words: slurs and the
 * strongest profanity. The lexicon is built without them (scripts/lexicon.mjs),
 * `isWord` says no to them (so they are a typo-tier refusal, with nothing to
 * stand by), and S.A.G.E. never records a stand for one, however many players
 * try. A player can still type them; the game just does not keep them.
 */
const WORDS = [
    'fuck', 'fucker', 'fucking', 'motherfucker', 'shit', 'shite', 'cunt', 'bitch', 'bitches', 'whore', 'slut', 'slag',
    'nigger', 'nigga', 'negro', 'faggot', 'fag', 'dyke', 'tranny', 'retard', 'retarded', 'spastic', 'spaz', 'paki',
    'chink', 'gook', 'kike', 'yid', 'wop', 'dago', 'spic', 'wetback', 'raghead', 'towelhead', 'coon', 'darkie', 'gypo',
    'pikey', 'twat', 'wanker', 'bollocks', 'prick', 'cock', 'dick', 'pussy', 'arsehole', 'asshole', 'bastard', 'rapist',
    'rape', 'porn', 'porno', 'pornstar', 'hitler', 'nazi', 'kkk', 'isis', 'jihad', 'paedo', 'pedo', 'paedophile', 'pedophile',
];
const SET = new Set(WORDS);

/* True if the word, or any word in the phrase, is on the list. */
export function blocked(raw) {
    const w = String(raw).toLowerCase().replace(/[^a-z ]/g, ' ').trim();
    if (!w) return false;
    return w.split(/\s+/).some((p) => SET.has(p) || SET.has(p.replace(/s$/, '')));
}
export const BLOCKLIST = WORDS;
