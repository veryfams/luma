-- Almacén privado de una instalación personal, compatible con la instantánea v1.
create table if not exists public.luma_state (
 id integer primary key check (id=1),
 revision integer not null default 1,
 snapshot jsonb not null
);
alter table public.luma_state enable row level security;
revoke all on public.luma_state from anon, authenticated, public;
grant select,insert,update on public.luma_state to service_role;
