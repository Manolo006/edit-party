import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3000',
      '/ws': {
        target: 'ws://localhost:3000',
        ws: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'transport', test: /webchannel-wrapper/, priority: 3 },
            { name: 'firestore', test: /node_modules\/@firebase\/firestore\//, priority: 2 },
            { name: 'firebase', test: /node_modules\/@firebase\//, priority: 1 },
            { name: 'react', test: /node_modules\/(react|react-dom|scheduler)\// },
            { name: 'categories', test: /src\/shared\/data\// },
          ],
        },
      },
    },
  },
});
