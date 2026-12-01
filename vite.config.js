import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// "npm run build" çıktısı tek bir dist/index.html dosyasıdır: çift tıklayarak açılabilir.
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  base: './',
  server: { port: 5173, open: true }
});
