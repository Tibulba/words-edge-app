/*
 * Where the app lives. On its own domain that is the root ("/"); on
 * slayer.studio it is a folder ("/words-edge/"). Vite's `base` (WE_BASE at
 * build time, see vite.config.js) decides, and rewrites what it bundles; a
 * path written out as a string - a word book to fetch, a card's picture, a
 * link to share - has to be put under it by hand, with these.
 *
 * Guarded for Node: the build scripts import game files that import this.
 */
export const BASE = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) || '/';

/* A file of the app's own (from public/), wherever the app lives: asset('/words/english.txt'). */
export const asset = (path) => BASE + String(path).replace(/^\//, '');

/* The app's address, for links that leave it (a share, a sign-in that comes back): home('?daily'). */
export const home = (rest = '') => (typeof window !== 'undefined' ? window.location.origin : 'https://slayer.studio') + BASE + rest;
