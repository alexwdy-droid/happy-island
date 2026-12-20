import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png'],
      manifest: {
        name: '快乐学习岛-等等加油',
        short_name: '快乐学习岛',
        description: '汉字·拼音·作文·英文·数学·日语 · 边玩边学',
        theme_color: '#fbfbfd',
        background_color: '#fbfbfd',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        scope: '/',
        lang: 'zh-CN',
        icons: [
          {
            src: '/icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: '/icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: '/icons/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
          },
        ],
      },
      workbox: {
        // 仅预缓存入口壳子与图标，避免首次打开/更新时后台并发拉取全部 2.3MB 模块分包挤占跨境带宽
        globPatterns: ['index.html', 'manifest.webmanifest', 'icons/*.{svg,png}'],
        // 大体积静态数据、音频与绘本配图不放进首屏预缓存，而是按需首次加载后永久缓存（CacheFirst）
        globIgnores: ['data/**', 'audio/**', 'images/**'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/data\//, /^\/audio\//, /^\/images\//, /^\/__auth\//, /^\/api\//],
        runtimeCaching: [
          {
            // Vite 带哈希的 JS/CSS 分包按需加载后永久缓存（CacheFirst），访问哪个学习岛缓存哪个
            urlPattern: ({ url }) => url.pathname.startsWith('/assets/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'island-assets-v1',
              expiration: {
                maxEntries: 80,
                maxAgeSeconds: 60 * 60 * 24 * 90,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            // JSON 词库/字库/考级例句/笔顺包使用 StaleWhileRevalidate：秒开离线缓存，同时后台自动更新最新版
            urlPattern: ({ url }) => url.pathname.startsWith('/data/'),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'island-json-data-v2',
              expiration: {
                maxEntries: 80,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            // 静态音频与绘本插图体积较大且基本不变，保持 CacheFirst 省流量秒开
            urlPattern: ({ url }) =>
              url.pathname.startsWith('/audio/') ||
              url.pathname.startsWith('/images/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'island-media-v3',
              expiration: {
                maxEntries: 240,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: ({ url }) => url.hostname.includes('miaoda.feishu.cn'),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'island-fonts-v1',
              expiration: {
                maxEntries: 30,
                maxAgeSeconds: 60 * 60 * 24 * 90,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
    }),
  ],
  build: {
    target: 'es2020',
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
        },
      },
    },
  },
});
