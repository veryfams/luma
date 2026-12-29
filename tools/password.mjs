// Pide la contraseña sin mostrarla y copia el SQL que la activa. No guarda ni imprime nada privado.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { hashPassword, weakness } from '../netlify/auth.mjs';

/** SQL completo y repetible: datos, fotos y acceso. Al cambiar la contraseña cierra las sesiones. */
export function buildSql(hash) {
  if (!/^scrypt(:\w+){5}$/.test(hash)) throw Error('Hash no válido');
  const file = (name) => readFileSync(new URL('../supabase/' + name, import.meta.url), 'utf8');
  return [
    file('cloud.sql'),
    file('storage.sql'),
    file('auth.sql'),
    `begin;
insert into public.luma_auth (id, password_hash) values (1, '${hash}')
on conflict (id) do update set password_hash = excluded.password_hash, updated_at = now();
delete from public.luma_sessions;
delete from public.luma_login_attempts;
commit;
select 'LUMA lista: ya puedes entrar con tu nueva contrasena' as resultado;
`,
  ]
    .join('\n')
    .normalize('NFD')
    .replace(/[^\x00-\x7f]/g, ''); // Solo ASCII: el portapapeles de Windows altera las tildes de los comentarios.
}
function ask(label) {
  const { stdin, stdout } = process;
  stdout.write(label);
  stdin.setRawMode(true);
  stdin.setEncoding('utf8');
  stdin.resume();
  return new Promise((resolve) => {
    let text = '';
    const onData = (chunk) => {
      for (const c of chunk) {
        if (c === '\u0003') {
          stdin.setRawMode(false);
          stdout.write('\nCancelado.\n');
          process.exit(1);
        }
        if (c === '\r' || c === '\n') {
          stdin.off('data', onData);
          stdin.setRawMode(false);
          stdin.pause();
          stdout.write('\n');
          return resolve(text);
        }
        if (c === '\b' || c === '\u007f') {
          if (text) stdout.write('\b \b');
          text = [...text].slice(0, -1).join('');
        } else if (c >= ' ') {
          text += c;
          stdout.write('*');
        }
      }
    };
    stdin.on('data', onData);
  });
}
function copy(text) {
  const [command, args, input] =
    process.platform === 'win32'
      ? ['clip', [], text]
      : process.platform === 'darwin'
        ? ['pbcopy', [], text]
        : ['xclip', ['-selection', 'clipboard'], text];
  return spawnSync(command, args, { input }).status === 0;
}
async function main() {
  if (!process.stdin.isTTY) {
    console.error('Ejecuta npm run password en una terminal interactiva.');
    process.exit(1);
  }
  console.log('Contraseña del panel de LUMA. Mínimo 12 caracteres; puede ser una frase con espacios.');
  let password;
  for (;;) {
    password = await ask('Contraseña: ');
    const problem = weakness(password);
    if (problem) console.log(problem);
    else if ((await ask('Repítela:   ')) !== password) console.log('No coinciden. Inténtalo de nuevo.');
    else break;
  }
  if (!copy(buildSql(await hashPassword(password)))) {
    console.error('No se pudo usar el portapapeles. No se cambió nada.');
    process.exit(1);
  }
  console.log(`
Listo. El SQL está en el portapapeles; contiene el hash, no la contraseña.
1. Abre https://supabase.com/dashboard/project/_/sql/new y elige el proyecto de LUMA.
2. Pega con Ctrl+V y pulsa Run. Debe aparecer "LUMA lista".`);
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
