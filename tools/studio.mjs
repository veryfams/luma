// Desarrollo local con catálogo opcional. Las invitaciones siguen en localStorage.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { catalog } from '../netlify/catalog.mjs';
const host = '127.0.0.1:4210';
const types = {
  '.js': 'text/javascript',
  '.html': 'text/html',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};
createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const fail = (status) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end('{}');
  };
  if (req.headers.host !== host) return fail(403);
  try {
    const path = req.url.split('?')[0];
    if (path === '/.netlify/functions/luma') {
      if (
        req.method !== 'POST' ||
        req.headers.origin !== 'http://' + host ||
        req.headers['content-type'] !== 'application/json'
      )
        return fail(403);
      let input = '';
      for await (const chunk of req) {
        input += chunk;
        if (input.length > 4096) return fail(413);
      }
      const body = JSON.parse(input);
      if (!['search', 'movie', 'places'].includes(body.action)) return fail(404);
      return await catalog(body, (data, status = 200) => {
        res.writeHead(status, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(data));
      });
    }
    const file = /^\/(?:panel(?:\/.*)?|i\/[\w-]+)?$/.test(path) ? '/index.html' : path;
    if (!/^\/[\w-]+\.[a-z]+$/.test(file) || !types[extname(file)]) return fail(404);
    const data = await readFile(new URL('../dist/luma/browser' + file, import.meta.url));
    res.setHeader('Content-Type', types[extname(file)]);
    res.end(data);
  } catch {
    return fail(502);
  }
}).listen(4210, '127.0.0.1', () => console.log('LUMA · http://' + host + '/panel/crear'));
