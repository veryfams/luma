import { readFileSync, writeFileSync } from 'node:fs';
const path = 'dist/luma/browser/index.html';
const html = readFileSync(path, 'utf8').replace(
  '<head>',
  '<head><meta name="luma-cloud" content="true">',
);
if (!html.includes('luma-cloud')) throw Error('No se pudo activar la nube');
writeFileSync(path, html);
