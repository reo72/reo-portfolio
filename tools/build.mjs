import { mkdir, copyFile, cp, access } from 'node:fs/promises';
await mkdir('dist', {recursive: true});
for (const file of ['index.html', 'privacy.html']) await copyFile(file, `dist/${file}`);
await cp('assets', 'dist/assets', {recursive: true});
try { await access('works'); await cp('works', 'dist/works', {recursive:true}); } catch (e) { if (e.code !== 'ENOENT') throw e; }
console.log('Built public files into dist/');
