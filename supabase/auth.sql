-- LUMA - Acceso del administrador. No lo ejecutes a mano: npm run password
-- lo copia junto con el hash de tu contrasena. Se puede repetir sin perder datos.
begin;

create table if not exists public.luma_auth (
  id integer primary key check (id = 1),
  password_hash text not null,
  updated_at timestamptz not null default now()
);
create table if not exists public.luma_sessions (
  token_hash text primary key,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create table if not exists public.luma_login_attempts (
  client text primary key,
  attempts integer not null default 1,
  started_at timestamptz not null default now()
);
alter table public.luma_auth enable row level security;
alter table public.luma_sessions enable row level security;
alter table public.luma_login_attempts enable row level security;
revoke all on public.luma_auth, public.luma_sessions, public.luma_login_attempts
  from anon, authenticated, service_role, public;
-- El servidor puede leer el hash, pero no cambiarlo.
grant select on public.luma_auth to service_role;
grant select, insert, delete on public.luma_sessions to service_role;
grant select, insert, update, delete on public.luma_login_attempts to service_role;

-- Maximo 5 intentos por conexion y 60 en total cada 15 minutos.
create or replace function public.luma_login_attempt(p_client text)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  n integer;
begin
  delete from public.luma_login_attempts where started_at < now() - interval '15 minutes';
  delete from public.luma_sessions where expires_at < now();
  insert into public.luma_login_attempts as a (client) values (p_client)
    on conflict (client) do update set attempts = a.attempts + 1
    returning a.attempts into n;
  if n > 5 then
    return false;
  end if;
  insert into public.luma_login_attempts as a (client) values ('total')
    on conflict (client) do update set attempts = a.attempts + 1
    returning a.attempts into n;
  return n <= 60;
end;
$$;
revoke all on function public.luma_login_attempt(text) from public, anon, authenticated;
grant execute on function public.luma_login_attempt(text) to service_role;

commit;
notify pgrst, 'reload schema';
