/*
 * Things that are built but not yet on for everyone.
 *
 * The tower: the Tower of Babel scene behind a run and Fool's mode (src/tower).
 * Off unless this browser has asked for it. Open the game once with ?tower=1
 * and it stays on here; ?tower=0 turns it off again.
 */
const KEY = 'we:tower';
export function towerOn() {
    try {
        const q = new URLSearchParams(window.location.search).get('tower');
        if (q === '1' || q === 'on') localStorage.setItem(KEY, 'on');
        else if (q === '0' || q === 'off') localStorage.removeItem(KEY);
        return localStorage.getItem(KEY) === 'on';
    } catch { return false; }
}

/*
 * The look the builder wears on the tower: the id of an arcana card
 * (src/tower/builders.js), or 'mason' - the plain builder everyone starts as.
 * A card you hold can be worn from Your Arcana, or from the game-over screen
 * the moment it is dealt (WearLook, in components/ArcanaCard.jsx). It is kept
 * on this device, like the collection. (?look=wordsmith sets one by hand, once
 * per page load, for trying looks you have not earned.)
 */
const LOOK = 'we:look';
let fromUrl = false;
export function builderLook() {
    try {
        if (!fromUrl) {
            fromUrl = true;
            const q = new URLSearchParams(window.location.search).get('look');
            if (q) localStorage.setItem(LOOK, q);
        }
        return localStorage.getItem(LOOK) || 'mason';
    } catch { return 'mason'; }
}
/* Wear a card's look, or (null, or 'mason') take it off. */
export function setBuilderLook(id) {
    try { if (id && id !== 'mason') localStorage.setItem(LOOK, id); else localStorage.removeItem(LOOK); } catch { /* private mode: this visit only */ }
}
