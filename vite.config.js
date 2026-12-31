import { defineConfig } from 'vite';

export default defineConfig({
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
