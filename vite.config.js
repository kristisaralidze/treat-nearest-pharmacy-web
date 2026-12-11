var _a;
/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
// Base path is configurable so the same build works on GitHub Pages
// (/<repo>/) and on a root domain. Set VITE_BASE at build time.
var base = (_a = process.env.VITE_BASE) !== null && _a !== void 0 ? _a : '/';
export default defineConfig({
    base: base,
    plugins: [
        react(),
        VitePWA({
            registerType: 'autoUpdate',
            includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
            manifest: {
                name: 'Nearest Pharmacy',
                short_name: 'Pharmacy',
                description: 'Find the nearest open pharmacy to you.',
                theme_color: '#1f5f4a',
                background_color: '#fbfaf7',
                display: 'standalone',
                start_url: '.',
                icons: [
                    { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
                    { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
                    { src: 'icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
                ],
            },
            workbox: {
                // Cache the app shell; runtime-cache map tiles and API responses so a
                // previously loaded area keeps working offline.
                runtimeCaching: [
                    {
                        urlPattern: function (_a) {
                            var url = _a.url;
                            return url.host.endsWith('tile.openstreetmap.org');
                        },
                        handler: 'CacheFirst',
                        options: {
                            cacheName: 'osm-tiles',
                            expiration: { maxEntries: 500, maxAgeSeconds: 60 * 60 * 24 * 14 },
                        },
                    },
                    {
                        urlPattern: function (_a) {
                            var url = _a.url;
                            return url.host.includes('overpass') || url.host.includes('nominatim');
                        },
                        handler: 'NetworkFirst',
                        options: {
                            cacheName: 'geo-api',
                            networkTimeoutSeconds: 8,
                            expiration: { maxEntries: 60, maxAgeSeconds: 60 * 30 },
                        },
                    },
                ],
            },
        }),
    ],
    test: {
        globals: true,
        environment: 'jsdom',
        setupFiles: ['./src/test/setup.ts'],
        css: false,
    },
});
