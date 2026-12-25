import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import fs from 'node:fs';
import {defineConfig, type Plugin} from 'vite';

// Excalidraw resolves font subsets by URL at runtime. Include them in static builds
// and serve the same paths in development without committing generated assets.
function excalidrawFonts(): Plugin {
  const root = path.resolve('node_modules/@excalidraw/excalidraw/dist/prod/fonts');
  const prefix = '/excalidraw-assets/fonts/';
  function files(dir: string): string[] {
    return fs.readdirSync(dir, {withFileTypes: true}).flatMap((entry) => {
      const file = path.join(dir, entry.name);
      return entry.isDirectory() ? files(file) : [file];
    });
  }
  return {
    name: 'excalidraw-local-fonts',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = (req.url || '').split('?')[0];
        if (!url.startsWith(prefix)) return next();
        const file = path.resolve(root, url.slice(prefix.length));
        if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return next();
        res.setHeader('Content-Type', file.endsWith('.woff2') ? 'font/woff2' : 'application/octet-stream');
        fs.createReadStream(file).pipe(res);
      });
    },
    generateBundle() {
      for (const file of files(root)) {
        this.emitFile({type: 'asset', fileName: 'excalidraw-assets/fonts/' + path.relative(root, file).split(path.sep).join('/'), source: fs.readFileSync(file)});
      }
    },
  };
}

export default defineConfig(() => {
  return {
    // base: "narendra101.github.io", 
    base: "/", 
    plugins: [react(), tailwindcss(), excalidrawFonts()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
    },
  };
});
