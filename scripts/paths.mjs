import fs from 'node:fs';
import path from 'node:path';
export function safeRoot(app){
 return path.resolve(app);
}
export function cacheRoot(app){const dir=path.join(app,'.cache','vite');fs.mkdirSync(dir,{recursive:true});return dir;}
