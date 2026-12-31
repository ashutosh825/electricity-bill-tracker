import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

const { version: appVersion } = JSON.parse(
 readFileSync(new URL('./package.json', import.meta.url), 'utf8')
);

export default defineConfig({
 define: {
  __APP_VERSION__: JSON.stringify(appVersion)
 },
 build: {
  modulePreload: {
   resolveDependencies(_filename, deps) {
    // Keep heavy lazy-loaded export & PDF-parsing libraries strictly on-demand.
    return deps.filter(
     dep => !/(exportPdf|exportXlsx|jspdf|fflate|html2canvas|purify|pdf-|\.es-)/i.test(dep)
    );
   }
  },
  rollupOptions: {
   output: {
    manualChunks(id) {
     if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) {
      return 'vendor-react';
     }
    }
   }
  }
 }
});
