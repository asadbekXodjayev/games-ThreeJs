import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    target: 'es2020',
    rollupOptions: {
      output: {
        // Split three into its own chunk so it caches independently of app code.
        manualChunks: {
          three: ['three'],
        },
      },
    },
  },
});
