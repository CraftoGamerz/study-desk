import {spawn} from 'node:child_process';
import path from 'node:path';
import {safeRoot} from './paths.mjs';
const app=path.resolve(import.meta.dirname,'..'),alias=safeRoot(app);
const child=spawn(process.execPath,['--preserve-symlinks','--preserve-symlinks-main',path.join(alias,'server.mjs'),...process.argv.slice(2)],{stdio:'inherit',env:{...process.env,STUDY_APP_ROOT:app}});
child.on('exit',code=>process.exit(code||0));
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>child.kill(signal));
