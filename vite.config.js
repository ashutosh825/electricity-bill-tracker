import { defineConfig } from 'vite';

export default defineConfig({
 build: {
  rollupOptions: {
   output: {
    manualChunks(id) {
     if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) return 'vendor-react';
     if (id.includes('node_modules/jspdf') || id.includes('node_modules/jspdf-autotable')) return 'export-pdf-lib';
     if (id.includes('node_modules/fflate')) return 'export-xlsx-lib';
    }
   }
  }
 }
});
