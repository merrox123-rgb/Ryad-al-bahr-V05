-- Candidat V05, non appliqué. Créer un projet V05 distinct avant toute exécution autorisée.
create schema if not exists v05;
revoke all on schema v05 from public, anon, authenticated;
grant usage on schema v05 to authenticated;

create table if not exists v05.properties (
  id text primary key check (id in ('harhoura','marchica')),
  owner_id uuid not null,
  name text not null,
  unique (id, owner_id)
);
create table if not exists v05.bookings (
  id uuid primary key,
  owner_id uuid not null,
  property_id text not null,
  reference text not null unique,
  arrival date not null,
  departure date not null check (departure > arrival),
  status text not null check (status in ('pending','confirmed','cancelled')),
  payload jsonb not null,
  created_at timestamptz not null default now(),
  unique (id, owner_id, property_id),
  foreign key (property_id, owner_id) references v05.properties(id, owner_id)
);
create table if not exists v05.invitations (
  id uuid primary key,
  booking_id uuid not null,
  owner_id uuid not null,
  property_id text not null,
  token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
  code_hash text not null check (code_hash ~ '^[a-f0-9]{64}$'),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  payload jsonb not null,
  unique (id, owner_id, property_id),
  foreign key (booking_id, owner_id, property_id) references v05.bookings(id, owner_id, property_id)
);
create table if not exists v05.contracts (
  id uuid primary key,
  invitation_id uuid not null unique,
  owner_id uuid not null,
  property_id text not null,
  reference text not null unique,
  signed_at timestamptz not null,
  receipt_sha256 text not null check (receipt_sha256 ~ '^[a-f0-9]{64}$'),
  pdf_sha256 text not null check (pdf_sha256 ~ '^[a-f0-9]{64}$'),
  pdf_object_path text not null unique,
  proof_object_path text not null unique,
  exact_snapshot jsonb not null,
  created_at timestamptz not null default now(),
  foreign key (invitation_id, owner_id, property_id) references v05.invitations(id, owner_id, property_id)
);
create table if not exists v05.events (
  id bigint generated always as identity primary key,
  invitation_id uuid not null,
  owner_id uuid not null,
  property_id text not null,
  event_type text not null,
  occurred_at timestamptz not null default now(),
  payload_hash text not null check (payload_hash ~ '^[a-f0-9]{64}$'),
  foreign key (invitation_id, owner_id, property_id) references v05.invitations(id, owner_id, property_id)
);

create function v05.block_contract_change() returns trigger language plpgsql as $$
begin raise exception 'Contrat signé immuable'; end $$;
create trigger contracts_immutable before update or delete on v05.contracts
  for each row execute function v05.block_contract_change();
create function v05.block_event_change() returns trigger language plpgsql as $$
begin raise exception 'Journal immuable'; end $$;
create trigger events_immutable before update or delete on v05.events
  for each row execute function v05.block_event_change();

alter table v05.properties enable row level security;
alter table v05.bookings enable row level security;
alter table v05.invitations enable row level security;
alter table v05.contracts enable row level security;
alter table v05.events enable row level security;
revoke all on all tables in schema v05 from public, anon, authenticated;
grant select on all tables in schema v05 to authenticated;

create policy owner_read on v05.properties for select to authenticated using (owner_id = (select auth.uid()));
create policy owner_read on v05.bookings for select to authenticated using (owner_id = (select auth.uid()));
create policy owner_read on v05.invitations for select to authenticated using (owner_id = (select auth.uid()));
create policy owner_read on v05.contracts for select to authenticated using (owner_id = (select auth.uid()));
create policy owner_read on v05.events for select to authenticated using (owner_id = (select auth.uid()));
create policy require_aal2 on v05.properties as restrictive for select to authenticated using ((select auth.jwt()->>'aal') = 'aal2');
create policy require_aal2 on v05.bookings as restrictive for select to authenticated using ((select auth.jwt()->>'aal') = 'aal2');
create policy require_aal2 on v05.invitations as restrictive for select to authenticated using ((select auth.jwt()->>'aal') = 'aal2');
create policy require_aal2 on v05.contracts as restrictive for select to authenticated using ((select auth.jwt()->>'aal') = 'aal2');
create policy require_aal2 on v05.events as restrictive for select to authenticated using ((select auth.jwt()->>'aal') = 'aal2');

-- Les accès voyageurs, les écritures propriétaire et le bucket privé restent fermés.
-- Ajouter leurs fonctions et politiques seulement après tests locaux de concurrence et restauration.
