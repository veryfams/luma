-- LUMA · Fotografías privadas. Ejecutar después de cloud.sql, solo con autorización.
-- Se puede repetir. No borra ni modifica invitaciones.
begin;

-- 1. Copia recuperable del documento, antes de mover ninguna foto.
create table if not exists public.luma_state_backup (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  reason text not null,
  revision integer not null,
  snapshot jsonb not null
);
alter table public.luma_state_backup enable row level security;
revoke all on public.luma_state_backup from anon, authenticated, service_role, public;

insert into public.luma_state_backup (reason, revision, snapshot)
select 'antes de Storage', s.revision, s.snapshot
from public.luma_state s
where not exists (
  select 1 from public.luma_state_backup b where b.reason = 'antes de Storage'
);

-- 2. Bucket privado. Sin políticas para anon ni authenticated: solo entra la función
--    de Netlify con la clave secreta, que entrega URLs firmadas temporales.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('luma-photos', 'luma-photos', false, 2000000,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

commit;

-- 3. Comprobación. "publico" debe ser false. En un proyecto dedicado, "politicas" debe ser 0:
--    una política amplia en storage.objects podría abrir también este bucket.
select b.public as publico,
       (select count(*) from pg_policies p
         where p.schemaname = 'storage' and p.tablename = 'objects') as politicas,
       (select count(*) from public.luma_state_backup) as respaldos
from storage.buckets b where b.id = 'luma-photos';
