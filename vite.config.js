// vite.config.js — settings for Vite, the dev server that shows our game in the browser.
// The React plugin teaches Vite to understand JSX (HTML-like code inside .jsx files).

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
});
