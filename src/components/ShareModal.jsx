import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Mail, Link as LinkIcon, Share2 } from 'lucide-react';

// The services' marks, single-colour, drawn at 24 units.
const BRAND = {
    whatsapp: 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z',
    x: 'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z',
    linkedin: 'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z',
    telegram: 'M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z',
    facebook: 'M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z',
    reddit: 'M12 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm5.01 4.744c.688 0 1.25.561 1.25 1.249a1.25 1.25 0 0 1-2.498.056l-2.597-.547-.8 3.747c1.824.07 3.48.632 4.674 1.488.308-.309.73-.491 1.207-.491.968 0 1.754.786 1.754 1.754 0 .716-.435 1.333-1.01 1.614a3.111 3.111 0 0 1 .042.52c0 2.694-3.13 4.87-7.004 4.87-3.874 0-7.004-2.176-7.004-4.87 0-.183.015-.366.043-.534A1.748 1.748 0 0 1 4.028 12c0-.968.786-1.754 1.754-1.754.463 0 .898.196 1.207.49 1.207-.883 2.878-1.43 4.744-1.487l.885-4.182a.342.342 0 0 1 .14-.197.35.35 0 0 1 .238-.042l2.906.617a1.214 1.214 0 0 1 1.108-.701zM9.25 12C8.561 12 8 12.562 8 13.25c0 .687.561 1.248 1.25 1.248.687 0 1.248-.561 1.248-1.249 0-.688-.561-1.249-1.249-1.249zm5.5 0c-.687 0-1.248.561-1.248 1.25 0 .687.561 1.248 1.249 1.248.688 0 1.249-.561 1.249-1.249 0-.687-.562-1.249-1.25-1.249zm-5.466 3.99a.327.327 0 0 0-.231.094.33.33 0 0 0 0 .463c.842.842 2.484.913 2.961.913.477 0 2.105-.056 2.961-.913a.361.361 0 0 0 .029-.463.33.33 0 0 0-.464 0c-.547.533-1.684.73-2.512.73-.828 0-1.979-.196-2.512-.73a.326.326 0 0 0-.232-.095z',
};

const Brand = ({ id }) => (
    <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true"><path fill="currentColor" d={BRAND[id]} /></svg>
);

/*
 * A share sheet of our own, the way a video site does it: a preview of the
 * thing, a row of places to send it, and the link with a copy button. Each
 * destination opens that service's share page in a new tab with the link
 * and a line of text filled in; nothing needs an SDK. "More" hands over to
 * the phone's own sheet where one exists.
 *
 * The card being shared sits centred over the top edge, its lower half
 * fading into the sheet. Portalled to the body so no ancestor's stacking
 * context can trap it;
 * above the grain overlay; Escape or the backdrop closes it.
 */

const targets = (url, text) => {
    const u = encodeURIComponent(url);
    const t = encodeURIComponent(text);
    return [
        { id: 'whatsapp', label: 'WhatsApp', href: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}` },
        { id: 'x', label: 'X', href: `https://twitter.com/intent/tweet?text=${t}&url=${u}` },
        { id: 'linkedin', label: 'LinkedIn', href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
        { id: 'telegram', label: 'Telegram', href: `https://t.me/share/url?url=${u}&text=${t}` },
        { id: 'facebook', label: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
        { id: 'reddit', label: 'Reddit', href: `https://www.reddit.com/submit?url=${u}&title=${t}` },
        { id: 'email', label: 'Email', icon: Mail, href: `mailto:?subject=${encodeURIComponent(text)}&body=${encodeURIComponent(`${text}\n\n${url}`)}` },
    ];
};

// The site stays where it is: a service opens in a share window of its own
// (a new tab on phones, which ignore the window size). Cmd/Ctrl/Shift/middle
// click is left to the browser, which opens a tab as asked. If the window is
// blocked, a plain new tab.
function openShare(e, href) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    const w = 640, h = 720;
    const left = Math.round(window.screenX + (window.outerWidth - w) / 2);
    const top = Math.round(window.screenY + (window.outerHeight - h) / 2);
    const win = window.open(href, 'words-edge-share', `popup,width=${w},height=${h},left=${left},top=${top}`);
    if (win) { try { win.opener = null; } catch { /* cross-origin already */ } }
    else window.open(href, '_blank', 'noopener,noreferrer');
}

async function copy(url) {
    try {
        await navigator.clipboard.writeText(url);
        return true;
    } catch {
        try {
            const ta = document.createElement('textarea');
            ta.value = url; ta.setAttribute('readonly', '');
            ta.style.position = 'fixed'; ta.style.opacity = '0';
            document.body.appendChild(ta); ta.select();
            const ok = document.execCommand('copy');
            ta.remove();
            return ok;
        } catch {
            return false;
        }
    }
}

const tile = 'hover-target group flex flex-col items-center gap-2 w-[76px] shrink-0';
const square = 'cut-btn flex items-center justify-center w-14 h-14 text-textPrimary group-hover:text-accent transition-colors';
const tag = 'font-data text-[10px] tracking-[0.12em] uppercase text-textSecondary group-hover:text-textPrimary transition-colors text-center';

export default function ShareModal({ open, onClose, url, text, title, preview }) {
    const [copied, setCopied] = useState(false);
    const inputRef = useRef(null);

    // Escape closes the sheet and nothing else: caught first (capture) and
    // stopped, so the game it was opened from (the idle modal, the office TV)
    // stays open underneath.
    useEffect(() => {
        if (!open) return undefined;
        const onKey = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose(); } };
        document.addEventListener('keydown', onKey, true);
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => { document.removeEventListener('keydown', onKey, true); document.body.style.overflow = prev; };
    }, [open, onClose]);

    useEffect(() => { if (!open) setCopied(false); }, [open]);

    if (!open) return null;

    const doCopy = async () => {
        const ok = await copy(url);
        if (ok) { setCopied(true); setTimeout(() => setCopied(false), 2200); }
        else inputRef.current?.select();
    };
    const canNative = typeof navigator !== 'undefined' && !!navigator.share;
    const native = async () => {
        try { await navigator.share({ title, text, url }); onClose(); } catch { /* cancelled */ }
    };

    return createPortal(
        // z-[100]: above every overlay that can open it, the office TV's
        // included (z 90), which used to hide the sheet behind the game.
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4 pt-36 md:pt-44" role="presentation">
            <div className="absolute inset-0 bg-black/70" onClick={onClose} aria-hidden="true" />
            {/* The box has cut corners (a clip-path), so the card that pops
                out of it and the close on its corner live beside the box, not
                inside it. The glitch-in stays on the box too: it ends in a
                clip-path that would cut the card off. */}
            <div className="relative w-full max-w-[560px]">
                {preview && (
                    <div className="share-card absolute -top-28 md:-top-36 left-1/2 -translate-x-1/2 z-10 w-[210px] md:w-[250px] pointer-events-none">
                        {preview}
                    </div>
                )}
                {/* .cut-btn sets position: relative, so the corner placement
                    lives on a holder around it. */}
                <span className="absolute -top-4 -right-4 z-20">
                    <button type="button" onClick={onClose} aria-label="Close" className="hover-target cut-btn flex items-center justify-center w-10 h-10 text-textPrimary hover:text-accent transition-colors">
                        <X className="w-4 h-4" strokeWidth={1.5} />
                    </button>
                </span>
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label={title}
                    className="slot-note-box w-full glitch-in"
                >
                <div className="slot-note-box-inner p-6 md:p-8">
                    {/* What is being shared, under the card, centred. The card
                        above fades into the sheet (.share-card). The margin
                        keeps the old spacing now the close row is gone. */}
                    {preview && (
                        <div className="mt-[168px] md:mt-[192px] text-center">
                            <div className="font-heading font-bold text-xl text-textPrimary tracking-tight">{title}</div>
                            <div className="mx-auto mt-1 max-w-md font-heading text-sm text-textSecondary">{text}</div>
                        </div>
                    )}

                    {/* Where to send it. */}
                    <div className="mt-6 -mx-2 px-2 flex gap-3 overflow-x-auto pb-2">
                        {targets(url, text).map((tg) => (
                            <a
                                key={tg.id}
                                href={tg.href}
                                // email hands over to the mail app and never leaves the page;
                                // a new tab for it only leaves an empty tab behind
                                {...(tg.id === 'email' ? {} : { target: '_blank', rel: 'noopener noreferrer', onClick: (e) => openShare(e, tg.href) })}
                                className={tile}
                            >
                                <span className={square}>
                                    {tg.icon ? <tg.icon className="w-5 h-5" strokeWidth={1.5} /> : <Brand id={tg.id} />}
                                </span>
                                <span className={tag}>{tg.label}</span>
                            </a>
                        ))}
                        {canNative && (
                            <button type="button" onClick={native} className={tile}>
                                <span className={square}><Share2 className="w-5 h-5" strokeWidth={1.5} /></span>
                                <span className={tag}>More</span>
                            </button>
                        )}
                    </div>

                    {/* The link itself. */}
                    <div className="mt-5 flex items-stretch gap-2">
                        <input
                            ref={inputRef}
                            readOnly
                            value={url}
                            onFocus={(e) => e.target.select()}
                            aria-label="Link"
                            className="min-w-0 flex-1 border border-surfaceLight bg-transparent px-3 py-3 font-data text-[11px] tracking-[0.08em] text-textPrimary"
                        />
                        <button type="button" onClick={doCopy} className="hover-target monolithic-btn !border-accent hover:!border-accent px-5 font-data text-[12px] uppercase tracking-[0.1em] inline-flex items-center gap-2">
                            <LinkIcon className="w-4 h-4" strokeWidth={1.5} />
                            {copied ? 'Copied' : 'Copy'}
                        </button>
                    </div>
                </div>
                </div>
            </div>
        </div>,
        document.body,
    );
}
