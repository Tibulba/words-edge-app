/*
 * Switches a browser can flip.
 *
 * The tower: the Tower of Babel scene behind a run and Fool's mode (src/tower).
 * It is the game now, on for everyone. A browser can still ask for the older,
 * plain run: open the game once with ?tower=0 and it stays off there;
 * ?tower=1 brings the tower back.
 */
const KEY = 'we:tower';
export function towerOn() {
    try {
        const q = new URLSearchParams(window.location.search).get('tower');
        if (q === '0' || q === 'off') localStorage.setItem(KEY, 'off');
        else if (q === '1' || q === 'on') localStorage.removeItem(KEY);
        return localStorage.getItem(KEY) !== 'off';
    } catch { return true; }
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

/*
 * A right word enters itself, with nothing pressed: off unless the player turns it on (the home screen,
 * under Sound). Left on for everyone it was too quick - a word is often right before it is finished.
 * Kept on this device.
 */
const AUTO = 'we:auto-enter';
export const autoEnterOn = () => { try { return localStorage.getItem(AUTO) === 'on'; } catch { return false; } };
export const setAutoEnter = (on) => { try { if (on) localStorage.setItem(AUTO, 'on'); else localStorage.removeItem(AUTO); } catch { /* private mode: it stays off */ } };
