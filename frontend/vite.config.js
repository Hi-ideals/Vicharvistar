import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const api = env.VITE_DEV_API_TARGET || 'http://localhost:5000';
  return {
    plugins: [react()],
    server: {
      port: 5173,
      proxy: { '/api': api, '/uploads': api, '/rss': api, '/sitemap.xml': api, '/news-sitemap.xml': api, '/robots.txt': api },
    },
    build: {
      chunkSizeWarningLimit: 700,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('@tiptap') || id.includes('prosemirror')) return 'editor';
            if (id.includes('node_modules/react') || id.includes('react-router') || id.includes('@tanstack')) return 'vendor';
          },
        },
      },
    },
  };
});
