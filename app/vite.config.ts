// Vite build target must allow top-level await (main.ts awaits the
// Even Hub bridge at module scope). The esbuild default target rejects
// it ("Top-level await is not available in the configured target
// environment"). The glasses WebView (modern WebKit) supports TLA.
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    target: 'esnext',
  },
});
