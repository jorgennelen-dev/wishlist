import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

const root = (p: string) => fileURLToPath(new URL(p, import.meta.url));

// base: './' makes the build work from any path: a GitHub Pages project
// site (/wishlist/), a custom domain, Cloudflare Pages or Netlify.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    target: 'es2020',
    rollupOptions: {
      input: { main: root('./index.html'), admin: root('./admin/index.html') },
    },
  },
});
