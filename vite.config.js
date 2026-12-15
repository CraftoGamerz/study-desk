import { defineConfig } from 'vite';
import {safeRoot,cacheRoot} from './scripts/paths.mjs';
import {realpathSync,cpSync,mkdirSync} from 'node:fs';
const app=realpathSync(import.meta.dirname);
export default defineConfig({
  plugins:[{name:'local-pdf-assets',buildStart(){for(const folder of ['cmaps','standard_fonts','wasm']){mkdirSync(app+'/public/pdf-assets',{recursive:true});cpSync(app+'/node_modules/pdfjs-dist/'+folder,app+'/public/pdf-assets/'+folder,{recursive:true});}}}],
  root: app,
  cacheDir: cacheRoot(app),
  resolve: { preserveSymlinks: true },
  server: { host: '127.0.0.1', fs: { strict: true }, allowedHosts: ['localhost','127.0.0.1'] },
  build: { outDir: app + '/dist', emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 1000 },
});
