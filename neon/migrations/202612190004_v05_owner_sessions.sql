-- Sessions propriétaire persistantes pour plusieurs processus HTTP.
-- Les jetons sont hachés ; aucun secret brut n'est stocké en base.
create table if not exists v05.owner_sessions (
  token_hash text primary key check (token_hash ~ '^[a-f0-9]{64}$'),
  owner_id uuid not null,
  idle_until timestamptz not null,
  absolute_until timestamptz not null,
  fresh_until timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists owner_sessions_owner on v05.owner_sessions(owner_id);
create table if not exists v05.owner_login_gate (
  owner_id uuid primary key,
  failure_count integer not null check (failure_count >= 0),
  blocked_until timestamptz not null
);
alter table v05.owner_sessions enable row level security;
alter table v05.owner_login_gate enable row level security;
revoke all on v05.owner_sessions, v05.owner_login_gate from public;
