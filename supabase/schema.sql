-- =====================================================================
-- LUMA · Esquema PostgreSQL inicial para Supabase (opcional)
-- Permite persistencia real compartida entre dispositivos por internet.
-- Ejecuta este script en el SQL Editor de tu proyecto Supabase.
-- =====================================================================

create extension if not exists pgcrypto;

create table if not exists public.invitations (
  id text primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  category text not null default 'Otro',
  template_id text not null default 'CINEMA',
  recipient_name text not null default '',
  organizer_name text not null default '',
  people_count integer not null default 2 check (people_count >= 1),
  event_date date not null,
  start_time text not null default '',
  end_time text not null default '',
  timezone text not null default 'America/Guayaquil',
  venue_name text not null default '',
  address text not null default '',
  map_url text not null default '',
  description text not null default '',
  recommendations text not null default '',
  status text not null default 'DRAFT',
  theme jsonb not null default '{}'::jsonb,
  copy jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.invitation_media (
  id text primary key,
  invitation_id text not null references public.invitations(id) on delete cascade,
  storage_path text not null,
  alt text not null default '',
  is_primary boolean not null default false,
  focal_x integer not null default 50,
  focal_y integer not null default 50,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.invitation_links (
  id text primary key,
  invitation_id text not null references public.invitations(id) on delete cascade,
  token text not null unique,
  active boolean not null default true,
  revoked_at timestamptz null,
  expires_at timestamptz null,
  created_at timestamptz not null default now()
);

create table if not exists public.invitation_responses (
  id text primary key,
  invitation_id text not null references public.invitations(id) on delete cascade,
  idempotency_key text not null unique,
  choice text not null check (choice in ('ACCEPT', 'CHANGE_TIME', 'CHANGE_DAY', 'DECLINE')),
  proposed_time text null,
  proposed_date date null,
  comment text null,
  responder_name text null,
  responded_at timestamptz not null default now()
);

create table if not exists public.theme_presets (
  id text primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text not null default '',
  theme jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.memories (
  id text primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  invitation_id text null references public.invitations(id) on delete set null,
  title text not null,
  event_date date not null,
  category text not null default 'Otro',
  note text not null default '',
  created_at timestamptz not null default now()
);

-- RLS: todo es privado por defecto para el propietario
alter table public.invitations enable row level security;
alter table public.invitation_media enable row level security;
alter table public.invitation_links enable row level security;
alter table public.invitation_responses enable row level security;
alter table public.theme_presets enable row level security;
alter table public.memories enable row level security;

create policy "owner_manage_invitations"
  on public.invitations for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create policy "owner_manage_media"
  on public.invitation_media for all
  using (exists (select 1 from public.invitations i where i.id = invitation_id and i.owner_id = auth.uid()))
  with check (exists (select 1 from public.invitations i where i.id = invitation_id and i.owner_id = auth.uid()));

create policy "owner_manage_links"
  on public.invitation_links for all
  using (exists (select 1 from public.invitations i where i.id = invitation_id and i.owner_id = auth.uid()))
  with check (exists (select 1 from public.invitations i where i.id = invitation_id and i.owner_id = auth.uid()));

create policy "owner_read_responses"
  on public.invitation_responses for select
  using (exists (select 1 from public.invitations i where i.id = invitation_id and i.owner_id = auth.uid()));

create policy "owner_manage_presets"
  on public.theme_presets for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create policy "owner_manage_memories"
  on public.memories for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

-- Nota: para el acceso anónimo por token (/i/:token) expón únicamente
-- dos funciones RPC SECURITY DEFINER (get_public_invitation_by_token y
-- submit_public_invitation_response) que validen token activo, no revocado
-- y no expirado, devolviendo SOLO los datos de esa invitación.
