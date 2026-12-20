import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // The backend accepts requests only from CLIENT_URL, so fail instead of
  // silently moving to another port.
  server: { port: 5173, strictPort: true },
});
