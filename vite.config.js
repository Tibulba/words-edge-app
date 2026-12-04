import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Where the app is served from: the root on its own domain, a folder on slayer.studio
// (WE_BASE=/words-edge/ npm run build, which scripts/publish-slayer.sh does). See src/lib/base.js.
const base = process.env.WE_BASE || '/';

// What a link to the game shows when it is pasted into a message or a post: a title, a line and
// the picture (public/og.jpg, made by scripts/og-image.py). These must be full addresses, so they
// are written at build time for wherever this build will live. Without them the host fills in a
// picture of its own. WE_ORIGIN overrides; Netlify sets URL to the site's own address.
const origin = (process.env.WE_ORIGIN || (base === '/' ? process.env.URL || 'https://wordsedge.netlify.app' : 'https://slayer.studio')).replace(/\/$/, '');
const TITLE = 'Words Edge';
const LINE = 'Type fast. Think faster. A free word game with a deck of arcana to collect.';
const shareCard = () => ({
    name: 'words-edge-share-card',
    transformIndexHtml() {
        const page = `${origin}${base}`;
        const meta = (key, value, attr = 'property') => ({ tag: 'meta', attrs: { [attr]: key, content: value }, injectTo: 'head' });
        return [
            { tag: 'link', attrs: { rel: 'canonical', href: page }, injectTo: 'head' },
            meta('og:type', 'website'),
            meta('og:site_name', TITLE),
            meta('og:title', TITLE),
            meta('og:description', LINE),
            meta('og:url', page),
            meta('og:image', `${page}og.jpg`),
            meta('og:image:width', '1200'),
            meta('og:image:height', '630'),
            meta('og:image:alt', 'A crystal ball in red haze, over the Words Edge wordmark'),
            meta('twitter:card', 'summary_large_image', 'name'),
            meta('twitter:title', TITLE, 'name'),
            meta('twitter:description', LINE, 'name'),
            meta('twitter:image', `${page}og.jpg`, 'name'),
        ];
    },
});

export default defineConfig({
    base,
    plugins: [
        react(),
        shareCard(),
        VitePWA({
            registerType: 'autoUpdate',
            includeAssets: ['assets/arcana/*.webp', 'icons/*.png'],
            // The word books (the lexicon, the rhyme book) are fetched when first needed, not precached;
            // once fetched they are kept, so Fool's mode opens offline after its first visit.
            workbox: {
                runtimeCaching: [{ urlPattern: /\/words\/.*\.txt$/, handler: 'StaleWhileRevalidate', options: { cacheName: 'word-books' } }],
            },
            manifest: {
                name: TITLE,
                short_name: TITLE,
                description: LINE,
                theme_color: '#000000',
                background_color: '#000000',
                display: 'standalone',
                orientation: 'portrait',
                start_url: base,
                scope: base,
                icons: [
                    { src: `${base}icons/icon-192.png`, sizes: '192x192', type: 'image/png' },
                    { src: `${base}icons/icon-512.png`, sizes: '512x512', type: 'image/png' },
                    { src: `${base}icons/icon-512-maskable.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
                ],
            },
        }),
    ],
    server: { port: 5180 },
});
