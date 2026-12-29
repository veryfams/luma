-- LUMA · Restaura el documento anterior a Storage. Ejecutar solo con autorización.
-- Vuelve al estado del respaldo: los cambios y respuestas posteriores salen del documento
-- activo, pero antes se guardan en luma_state_backup. No borra ninguna foto del bucket.
begin;

lock table public.luma_state in share row exclusive mode;

insert into public.luma_state_backup (reason, revision, snapshot)
select 'antes de restaurar', revision, snapshot from public.luma_state;

update public.luma_state s
set snapshot = b.snapshot, revision = s.revision + 1
from (
  select snapshot from public.luma_state_backup
  where reason = 'antes de Storage' order by id limit 1
) b
where s.id = 1;

commit;
