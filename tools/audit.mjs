// Detiene el despliegue si hay secretos o archivos ajenos. Nunca imprime valores.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
const publish = 'dist/luma/browser';
const problems = [];
const SECRETS = ['TMDB_READ_TOKEN', 'SUPABASE_SECRET_KEY', 'LUMA_OWNER_TOKEN'];
const RULES = {
  'clave secreta de Supabase': /sb_secret_[\w-]{16,}/,
  'token JWT': /eyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{10,}/,
  'clave privada': /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  'token de GitHub o Netlify': /\b(gh[pousr]_\w{30,}|github_pat_\w{30,}|nfp_\w{30,})/,
  'hash de contraseña': /scrypt:\d+:\d+:\d+:[0-9a-f]{32}/,
  'variable privada con valor': new RegExp(
    '\\b(' + SECRETS.join('|') + ')\\b["\']?[ \\t]*[=:][ \\t]*["\']?[\\w-]{20,}',
  ),
};
const PUBLIC = new Set('.html .js .css .svg .ico .png .jpg .webp .avif .woff2'.split(' '));
const SKIP = new Set(
  'node_modules .angular .agents .codex .git .netlify dist referencias'.split(' '),
);
const TEXT = /\.(ts|js|mjs|cjs|json|html|css|scss|sql|md|toml|txt|svg|example|yml|yaml)$/;
function walk(dir, skip) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (skip?.has(e.name)) return [];
    const path = join(dir, e.name);
    return e.isDirectory() ? walk(path, skip) : [path];
  });
}
function scan(path) {
  const text = readFileSync(path, 'utf8');
  for (const [name, rule] of Object.entries(RULES))
    if (rule.test(text)) problems.push(path + ' · ' + name);
  for (const name of SECRETS) {
    const value = process.env[name];
    if (value?.length >= 12 && text.includes(value)) problems.push(path + ' · valor de ' + name);
  }
  return text;
}
const sources = walk('.', SKIP).filter((path) => TEXT.test(path));
sources.forEach(scan);
if (existsSync('.env.example') && /^\s*\w+\s*=[ \t]*\S/m.test(readFileSync('.env.example', 'utf8')))
  problems.push('.env.example · contiene un valor');
let published = [];
if (!existsSync(join(publish, 'index.html'))) problems.push(publish + ' · falta compilar');
else {
  published = walk(publish);
  for (const path of published) {
    if (/[\\/]\./.test(path) || !PUBLIC.has(extname(path)))
      problems.push(path + ' · archivo no permitido en la publicación');
    const text = scan(path);
    if (SECRETS.some((name) => text.includes(name)))
      problems.push(path + ' · menciona una variable privada');
  }
}
if (problems.length) {
  console.error('Revisión de credenciales: ' + problems.length + ' problema(s)');
  for (const p of problems) console.error(' - ' + p);
  process.exit(1);
}
console.log(
  `Revisión de credenciales correcta · ${sources.length} fuentes y ${published.length} archivos publicables`,
);
