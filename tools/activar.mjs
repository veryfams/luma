// Activa el primer dispositivo o recupera el acceso. No pide contraseñas ni claves y no guarda nada.
// La prueba de que eres el administrador es poder ejecutar SQL en tu proyecto de Supabase.
import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { pathToFileURL } from 'node:url';
const source = readFileSync(new URL('../supabase/luma.sql', import.meta.url), 'utf8');
export const SITE = /https:\/\/[\w.-]+(?=\/panel#activar=)/.exec(source)[0];
const NETLIFY = 'https://app.netlify.com/projects/' + new URL(SITE).hostname.split('.')[0];
const SQL_EDITOR = 'https://supabase.com/dashboard/project/_/sql/new';
const SECRET = 'SUPABASE_SECRET_KEY debe ser la clave que empieza por sb_secret_ (Supabase, Settings, API Keys).';
const ADDRESS = 'SUPABASE_URL debe ser la dirección de tu proyecto: https://….supabase.co';
/** Fallos que se corrigen en Netlify. Los de tablas y permisos los resuelve el SQL. */
const FIXES = {
  'sin-configurar': 'Faltan variables. ' + SECRET + ' ' + ADDRESS,
  'clave-publica': 'Netlify tiene la clave pública de Supabase. ' + SECRET,
  clave: 'Supabase rechazó la clave. ' + SECRET,
  url: ADDRESS,
  conexion: 'No hay conexión con el proyecto. Comprueba que no esté pausado. ' + ADDRESS,
};

/** SQL completo y repetible con la huella del enlace. El enlace no sale de esta computadora. */
export function buildSql(link) {
  const setup = source.slice(0, source.indexOf('-- 6.'));
  const hash = createHash('sha256').update(link).digest('hex');
  return `${setup}begin;
delete from public.luma_links;
insert into public.luma_links (token_hash, expires_at) values ('${hash}', now() + interval '30 minutes');
commit;
select 'LISTO: vuelve a la terminal y pulsa Enter' as resultado;
`;
}
/** Pregunta al sitio publicado si llega a Supabase, con un enlace inventado que no autoriza nada. */
export async function probe() {
  try {
    const response = await fetch(SITE + '/.netlify/functions/luma', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: SITE },
      body: JSON.stringify({ action: 'activate', link: randomBytes(32).toString('base64url') }),
      signal: AbortSignal.timeout(20000),
    });
    if (response.status === 410) return 'listo';
    return (await response.json()).reason ?? 'sitio';
  } catch {
    return 'sitio';
  }
}
export async function run({ check, ask, copy, open, wait, say }) {
  say('Comprobando la conexión entre LUMA y Supabase…');
  let state = await check();
  if (FIXES[state]) {
    say(`
Falta un ajuste en Netlify:
  ${FIXES[state]}

  1. Corrígelo en ${NETLIFY}/configuration/env
  2. En Deploys pulsa Trigger deploy, Deploy project.

Deja esta ventana abierta: continuará sola cuando esté listo. Ctrl+C para salir.`);
    for (let last = state; FIXES[state] || state === 'sitio'; ) {
      await wait(10);
      state = await check();
      if (FIXES[state] && state !== last) say('\nAhora falla otra cosa:\n  ' + FIXES[(last = state)]);
    }
  }
  if (!['listo', 'tablas', 'permisos'].includes(state)) {
    say('El sitio o Supabase no responden ahora. Vuelve a intentarlo en unos minutos.');
    return false;
  }
  const link = randomBytes(32).toString('base64url');
  if (!copy(buildSql(link))) {
    say('No se pudo usar el portapapeles. No se cambió nada.');
    return false;
  }
  open(SQL_EDITOR);
  say(`Conexión correcta.

Se abrió Supabase y el SQL ya está copiado:
  1. Elige el proyecto de LUMA, pega con Ctrl+V y pulsa Run.
     Acepta el aviso: no borra invitaciones ni fotos.
  2. Cuando aparezca LISTO, vuelve aquí.
`);
  await ask('Pulsa Enter cuando aparezca LISTO: ');
  for (let i = 0; (state = await check()) !== 'listo'; i++) {
    if (i === 4) {
      say(
        state === 'tablas' || state === 'permisos'
          ? 'Netlify no ve el cambio. Seguramente ejecutaste el SQL en otro proyecto: usa el mismo de SUPABASE_URL y repite el comando.'
          : 'No se pudo comprobar. Repite el comando en unos minutos.',
      );
      return false;
    }
    await wait(3);
  }
  const url = SITE + '/panel#activar=' + link;
  const answer = await ask('Enter para entrar en esta computadora, o C y Enter para usar tu celular: ');
  if (answer.trim().toLowerCase() === 'c' && copy(url))
    say('Enlace copiado. Envíatelo y ábrelo en tu celular. Sirve una vez y vence en 30 minutos.');
  else {
    open(url);
    say('Abriendo LUMA. Para añadir tu celular: Configuración, Autorizar otro dispositivo.');
  }
  return true;
}
const byPlatform = (options) => options[process.platform] ?? options.linux;
function copy(text) {
  const [command, ...args] = byPlatform({
    win32: ['clip'],
    darwin: ['pbcopy'],
    linux: ['xclip', '-selection', 'clipboard'],
  });
  return spawnSync(command, args, { input: text }).status === 0;
}
function open(url) {
  const [command, ...args] = byPlatform({
    win32: ['rundll32', 'url.dll,FileProtocolHandler'],
    darwin: ['open'],
    linux: ['xdg-open'],
  });
  spawn(command, [...args, url], { detached: true, stdio: 'ignore' })
    .on('error', () => console.log('Abre esta dirección: ' + url))
    .unref();
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  const ok = await run({
    check: probe,
    ask: (text) => terminal.question(text),
    copy,
    open,
    wait: (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000)),
    say: console.log,
  });
  terminal.close();
  process.exitCode = ok ? 0 : 1;
}
