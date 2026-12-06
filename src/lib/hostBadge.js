/*
 * The host writes an "Edit with Lovable" badge into every page it serves: an <aside id="lovable-badge"> at the
 * end of the body, and a <style> for it in the head. Neither is in this repo or its build, so they are taken
 * out here, in the page. (index.css hides the badge as well, for the moment before this runs.)
 */
const BADGE = '#lovable-badge, [id^="lovable-badge"]';

function remove() {
    document.querySelectorAll(BADGE).forEach((node) => node.remove());
    document.querySelectorAll('style').forEach((style) => {
        if (style.textContent.includes('#lovable-badge {')) style.remove();
    });
}

export function removeHostBadge() {
    if (typeof document === 'undefined') return;
    remove();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', remove, { once: true });
}
