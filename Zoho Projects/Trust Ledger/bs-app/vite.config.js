import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  // Relative asset paths, so the build works from any folder (GitHub Pages, Slate).
  base: './',
  server: {
    middlewareMode: true,
    headers: {
      'X-Frame-Options': 'SAMEORIGIN',
      'Content-Security-Policy': "frame-ancestors 'self' https://books.zoho.com https://*.zoho.com;",
    },
    middleware: [(req, res, next) => {
      res.setHeader('X-Frame-Options', 'SAMEORIGIN');
      res.setHeader('Content-Security-Policy', "frame-ancestors 'self' https://books.zoho.com https://*.zoho.com;");
      next();
    }],
  },
})
