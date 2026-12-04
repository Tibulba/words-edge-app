import { variants } from './spelling';
import { blocked } from './blocklist';
import { asset } from '../lib/base';

/*
 * The lexicon: a plain list of English words, British and American spellings
 * alike (public/words/english.txt, built by scripts/lexicon.mjs), fetched
 * once after the gate and kept in memory. It answers one question - is this
 * a word at all? - which is what separates a real answer the game lacks
 * ("Not in our book for Movies", and you may stand by it) from a typo or
 * nothing ("Not a word we know", and you may not).
 *
 * Until it has loaded, every word is given the benefit of the doubt.
 */
const SRC = asset('/words/english.txt');
let words = null;
let loading = null;

export function loadLexicon() {
    if (words) return Promise.resolve(words);
    if (!loading) {
        loading = fetch(SRC)
            .then((r) => (r.ok ? r.text() : ''))
            .then((t) => { words = new Set(t.split('\n')); return words; })
            .catch(() => { words = null; loading = null; return null; });
    }
    return loading;
}

export const lexiconReady = () => !!words;

/* Stricter than isWord: the word itself, or its plural's stem, in the lexicon - no other spellings (which
   can land on an obscure entry: "potatoe" is not a word because "potate" is). Benefit of the doubt until loaded. */
export function inLexicon(raw) {
    if (!words) return true;
    const w = squash(raw);
    return !!w && (words.has(w) || (w.endsWith('s') && words.has(w.slice(0, -1))) || (w.endsWith('es') && words.has(w.slice(0, -2))));
}

const squash = (w) => w.toLowerCase().replace(/[^a-z' ]/g, '').replace(/'/g, '').trim();

/* True if the word (or one of its spellings) is in the lexicon; a phrase counts if every word in it does. */
export function isWord(raw) {
    if (!words) return true; // not loaded yet: benefit of the doubt
    const w = squash(raw);
    if (!w) return false;
    // a word on the flagged list is still a word: it exists, and the game says so
    const one = (x) => blocked(x) || words.has(x) || variants(x).some((v) => words.has(v)) || (x.endsWith('s') && words.has(x.slice(0, -1))) || (x.endsWith('es') && words.has(x.slice(0, -2)));
    if (!w.includes(' ')) return one(w);
    return w.split(' ').every((p) => !p || one(p));
}
