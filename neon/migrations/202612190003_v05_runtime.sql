-- Runtime privé V05 : règles versionnées et objets PDF en base, sans accès public.
create table if not exists v05.rules_state (
  owner_id uuid primary key,
  payload jsonb not null
);
create table if not exists v05.private_objects (
  owner_id uuid not null,
  path text not null,
  content_sha256 text not null check (content_sha256 ~ '^[a-f0-9]{64}$'),
  body bytea not null,
  created_at timestamptz not null default now(),
  primary key (owner_id,path)
);
create function v05.block_private_object_change() returns trigger language plpgsql as $$
begin raise exception 'Document signé immuable'; end $$;
create trigger private_objects_immutable before update or delete on v05.private_objects
  for each row execute function v05.block_private_object_change();
create function v05.block_signed_invitation_change() returns trigger language plpgsql as $$
begin
  if old.payload ? 'signed' and new.payload->'signed' is distinct from old.payload->'signed' then
    raise exception 'Signature immuable';
  end if;
  return new;
end $$;
create trigger signed_invitation_immutable before update on v05.invitations
  for each row execute function v05.block_signed_invitation_change();
alter table v05.rules_state enable row level security;
alter table v05.private_objects enable row level security;
revoke all on v05.rules_state, v05.private_objects from public;
