import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Where the app is served from: the root on its own domain, a folder on slayer.studio
// (WE_BASE=/words-edge/ npm run build, which scripts/publish-slayer.sh does). See src/lib/base.js.
const base = process.env.WE_BASE || '/';

export default defineConfig({
    base,
    plugins: [
        react(),
        VitePWA({
            registerType: 'autoUpdate',
            includeAssets: ['assets/arcana/*.webp', 'icons/*.png'],
            // The word books (the lexicon, the rhyme book) are fetched when first needed, not precached;
            // once fetched they are kept, so Fool's mode opens offline after its first visit.
            workbox: {
                runtimeCaching: [{ urlPattern: /\/words\/.*\.txt$/, handler: 'StaleWhileRevalidate', options: { cacheName: 'word-books' } }],
            },
            manifest: {
                name: 'Words Edge',
                short_name: 'Words Edge',
                description: 'Type fast. Think faster. A free word game with a deck of arcana to collect.',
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
