/*
 * The flagged list: slurs and the strongest profanity, kept only as hashes so
 * the words themselves appear nowhere in the code. They are real words and the
 * game treats them as such (isWord says yes, and a player may stand by one for
 * themselves). What the flag changes is S.A.G.E.: a flagged word is recorded
 * with its flag and never becomes everyone's on its own at ENOUGH devices -
 * only if Tiberiu approves it by hand in the review. To add one: fnv(word), add the hash.
 */
const fnv = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); };
const HASHES = new Set(["0bd38908","1414e96a","177c8489","1d016fdd","20e05780","21e8e371","312d9805","36c9c3b0","37c91463","41ecf2d2","45bd3c79","50ce0758","50d874f6","56d47862","5e70e3f3","635b1b38","6537d094","6cd5e87b","6da44d42","71f345e8","7c9ae63f","7df6521e","7e8dde33","81602170","853febae","8814611d","883eef41","893dcdb6","90e6aff9","91b887d3","91e43548","92a4ff90","948002a1","955b3ec5","970e8106","99231a9c","a38c0fc5","a4705559","a49a9c69","a856eb33","b1f8089d","b312c8d3","b90aa4f5","b99bf986","d13fac65","d4ba268c","d7337605","d95c3b1f","d9eb56dd","da97b6a4","dc08ae09","e00925c8","e1fab5d9","e6774d4a","e8e7a15a","f23e2de2","f6a4b84e","f729446a","f9603045","fd442f20","fd6086e9","fd84968f"]);

/* True if the word, or any word in the phrase, is on the list. */
export function blocked(raw) {
    const w = String(raw).toLowerCase().replace(/[^a-z ]/g, ' ').trim();
    if (!w) return false;
    return w.split(/\s+/).some((p) => HASHES.has(fnv(p)) || HASHES.has(fnv(p.replace(/s$/, ''))));
}
export const BLOCKLIST_SIZE = HASHES.size;
