-- Aucun dossier ni séjour signé ne peut être réécrit par le rôle applicatif.
create or replace function v05.block_signed_invitation_change() returns trigger language plpgsql as $$
begin
  if old.payload ? 'signed' and new is distinct from old then
    raise exception 'Dossier signé immuable';
  end if;
  return new;
end $$;

create function v05.block_signed_booking_change() returns trigger language plpgsql as $$
begin
  if new is distinct from old and exists (
    select 1 from v05.invitations i
    join v05.contracts c on c.invitation_id = i.id
    where i.booking_id = old.id
  ) then
    raise exception 'Séjour signé immuable';
  end if;
  return new;
end $$;
create trigger bookings_signed_immutable before update on v05.bookings
  for each row execute function v05.block_signed_booking_change();
