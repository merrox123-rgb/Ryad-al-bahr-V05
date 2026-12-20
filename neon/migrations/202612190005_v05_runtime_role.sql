-- Rôle applicatif V05 fermé, sans LOGIN tant que le secret privé n'est pas établi.
-- UUID exclusivement fictif pour ce projet de test indépendant.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'v05_runtime') then
    create role v05_runtime nologin;
  end if;
end $$;
create table if not exists v05.runtime_owners (
  role_name name primary key,
  owner_id uuid not null unique
);
revoke all on v05.runtime_owners from public, v05_runtime;
insert into v05.runtime_owners(role_name,owner_id)
values ('v05_runtime','05000000-0000-4000-8000-000000000005')
on conflict (role_name) do nothing;

create function v05.runtime_owner_id() returns uuid language sql stable security definer
set search_path = pg_catalog, v05 as $$
  select owner_id from v05.runtime_owners where role_name = session_user
$$;
revoke all on function v05.runtime_owner_id() from public;
grant execute on function v05.runtime_owner_id() to v05_runtime;
grant usage on schema v05 to v05_runtime;

create policy v05_runtime_properties on v05.properties to v05_runtime
  using (owner_id = v05.runtime_owner_id()) with check (owner_id = v05.runtime_owner_id());
create policy v05_runtime_bookings on v05.bookings to v05_runtime
  using (owner_id = v05.runtime_owner_id()) with check (owner_id = v05.runtime_owner_id());
create policy v05_runtime_invitations on v05.invitations to v05_runtime
  using (owner_id = v05.runtime_owner_id()) with check (owner_id = v05.runtime_owner_id());
create policy v05_runtime_contracts on v05.contracts to v05_runtime
  using (owner_id = v05.runtime_owner_id()) with check (owner_id = v05.runtime_owner_id());
create policy v05_runtime_events on v05.events to v05_runtime
  using (owner_id = v05.runtime_owner_id()) with check (owner_id = v05.runtime_owner_id());
create policy v05_runtime_rules on v05.rules_state to v05_runtime
  using (owner_id = v05.runtime_owner_id()) with check (owner_id = v05.runtime_owner_id());
create policy v05_runtime_objects on v05.private_objects to v05_runtime
  using (owner_id = v05.runtime_owner_id()) with check (owner_id = v05.runtime_owner_id());
create policy v05_runtime_sessions on v05.owner_sessions to v05_runtime
  using (owner_id = v05.runtime_owner_id()) with check (owner_id = v05.runtime_owner_id());
create policy v05_runtime_gate on v05.owner_login_gate to v05_runtime
  using (owner_id = v05.runtime_owner_id()) with check (owner_id = v05.runtime_owner_id());

grant select, insert on v05.properties to v05_runtime;
grant select, insert, update on v05.bookings, v05.invitations, v05.rules_state to v05_runtime;
grant select, insert on v05.contracts, v05.events, v05.private_objects to v05_runtime;
grant select, insert, update, delete on v05.owner_sessions, v05.owner_login_gate to v05_runtime;
grant usage on sequence v05.events_id_seq to v05_runtime;
