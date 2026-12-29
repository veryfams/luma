-- LUMA - Preparacion completa y enlace de acceso. Pegalo entero en el SQL Editor y pulsa Run.
-- Se puede repetir sin perder datos: cada vez entrega un enlace nuevo, util si pierdes el acceso.
-- Supabase avisa de una operacion destructiva: solo retira la contrasena y los enlaces anteriores.
begin;

-- 1. Documento de invitaciones y su respaldo.
create table if not exists public.luma_state (
  id integer primary key check (id = 1),
  revision integer not null default 1,
  snapshot jsonb not null
);
create table if not exists public.luma_state_backup (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  reason text not null,
  revision integer not null,
  snapshot jsonb not null
);
insert into public.luma_state_backup (reason, revision, snapshot)
select 'antes de Storage', s.revision, s.snapshot
from public.luma_state s
where not exists (
  select 1 from public.luma_state_backup b where b.reason = 'antes de Storage'
);

-- 2. Fotografias: bucket privado y sin politicas. Solo entra el servidor.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('luma-photos', 'luma-photos', false, 2000000,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- 3. Acceso: enlaces de un solo uso y dispositivos autorizados. Solo se guardan huellas.
create table if not exists public.luma_links (
  token_hash text primary key,
  expires_at timestamptz not null
);
create table if not exists public.luma_sessions (
  token_hash text primary key,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
alter table public.luma_sessions
  add column if not exists id uuid not null default gen_random_uuid(),
  add column if not exists device text not null default 'Dispositivo anterior',
  add column if not exists last_seen timestamptz not null default now();
create unique index if not exists luma_sessions_id_key on public.luma_sessions (id);

create or replace function public.luma_activate(p_link text, p_session text, p_device text)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  delete from public.luma_links where token_hash = p_link and expires_at > now();
  if not found then
    return false;
  end if;
  delete from public.luma_links where expires_at <= now();
  delete from public.luma_sessions where expires_at <= now();
  insert into public.luma_sessions (token_hash, device, expires_at)
  values (p_session, left(p_device, 60), now() + interval '180 days');
  return true;
end;
$$;

-- 4. Retira el acceso anterior por contrasena.
drop function if exists public.luma_login_attempt(text);
drop table if exists public.luma_login_attempts, public.luma_auth;

-- 5. Permisos: nada para visitantes, lo imprescindible para el servidor.
alter table public.luma_state enable row level security;
alter table public.luma_state_backup enable row level security;
alter table public.luma_links enable row level security;
alter table public.luma_sessions enable row level security;
revoke all on public.luma_state, public.luma_state_backup, public.luma_links, public.luma_sessions
  from anon, authenticated, service_role, public;
revoke all on function public.luma_activate(text, text, text) from public, anon, authenticated;
grant usage on schema public to service_role;
grant select, insert, update on public.luma_state to service_role;
grant select, insert, delete on public.luma_links to service_role;
grant select, insert, update, delete on public.luma_sessions to service_role;
grant execute on function public.luma_activate(text, text, text) to service_role;

commit;
notify pgrst, 'reload schema';

-- 6. Enlace de activacion: un solo uso, 30 minutos. Anula los pendientes.
with anulados as (
  delete from public.luma_links
), nuevo as materialized (
  select replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') as clave
), guardado as (
  insert into public.luma_links (token_hash, expires_at)
  select encode(sha256(convert_to(clave, 'UTF8')), 'hex'), now() + interval '30 minutes' from nuevo
)
select 'https://luma-es.netlify.app/panel#activar=' || clave as abre_este_enlace_en_tu_dispositivo
from nuevo;
