-- Candidat V05, non appliqué. Verrou transactionnel par propriétaire et logement.
-- L'intervalle est semi-ouvert : un départ et une arrivée le même jour sont autorisés.
create function v05.prevent_active_booking_overlap() returns trigger language plpgsql as $$
begin
  if new.status = 'cancelled' then return new; end if;
  perform pg_advisory_xact_lock(hashtext(new.owner_id::text || ':' || new.property_id));
  if exists (
    select 1 from v05.bookings b
    where b.owner_id = new.owner_id
      and b.property_id = new.property_id
      and b.id <> new.id
      and b.status <> 'cancelled'
      and daterange(b.arrival,b.departure,'[)') && daterange(new.arrival,new.departure,'[)')
  ) then
    raise exception 'Réservations actives chevauchantes' using errcode = '23P01';
  end if;
  return new;
end $$;

create trigger bookings_no_active_overlap
  before insert or update of owner_id, property_id, arrival, departure, status on v05.bookings
  for each row execute function v05.prevent_active_booking_overlap();
