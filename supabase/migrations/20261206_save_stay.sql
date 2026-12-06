-- Enregistre un séjour (création ou modification) en UNE transaction.
-- Avant : 4 à 5 requêtes séparées depuis le navigateur ; un échec au milieu laissait
-- un séjour à moitié enregistré. Ici, toute erreur annule tout.
--
-- SECURITY INVOKER : les règles RLS existantes s'appliquent comme avant.
-- Les types des colonnes viennent des tables (jsonb_populate_record), donc la
-- fonction ne suppose ni uuid ni enum particulier.
--
-- À exécuter dans l'éditeur SQL de Supabase AVANT de déployer le front qui l'appelle.

create or replace function public.save_stay(
  p_stay      jsonb,  -- { "id"?, "house_id", "start_date", "end_date", "notes" }
  p_rooms     jsonb,  -- [ { "room_id" } ]
  p_attendees jsonb,  -- [ { "household_member_id", "attendee_name", "member_type" } ]
  p_meals     jsonb   -- [ { "meal_date", "lunch_count", "dinner_count" } ]
) returns text
language plpgsql
security invoker
set search_path = public
as $$
declare
  s    public.stays;
  v_id public.stays.id%type;
begin
  if auth.uid() is null then
    raise exception 'Non connecté';
  end if;

  s := jsonb_populate_record(null::public.stays, p_stay);

  if s.house_id is null or s.start_date is null or s.end_date is null then
    raise exception 'Maison et dates obligatoires';
  end if;
  if s.end_date < s.start_date then
    raise exception 'La date de départ doit être postérieure ou égale à la date d''arrivée.';
  end if;
  if jsonb_array_length(coalesce(p_rooms, '[]'::jsonb)) = 0 then
    raise exception 'Sélectionne au moins une chambre pour ce séjour.';
  end if;
  if jsonb_array_length(coalesce(p_attendees, '[]'::jsonb)) = 0 then
    raise exception 'Merci de sélectionner au moins une personne présente sur ce séjour.';
  end if;

  if s.id is null then
    insert into public.stays (house_id, profile_id, start_date, end_date, notes)
    values (s.house_id, auth.uid(), s.start_date, s.end_date, s.notes)
    returning id into v_id;
  else
    -- On ne modifie que ses propres séjours (en plus de la RLS).
    update public.stays
       set house_id = s.house_id, start_date = s.start_date, end_date = s.end_date, notes = s.notes
     where id = s.id and profile_id = auth.uid()
    returning id into v_id;
    if v_id is null then
      raise exception 'Séjour introuvable';
    end if;
    delete from public.stay_rooms     where stay_id = v_id;
    delete from public.stay_attendees where stay_id = v_id;
    delete from public.stay_meals     where stay_id = v_id;
  end if;

  insert into public.stay_rooms (stay_id, room_id)
  select v_id, r.room_id
    from jsonb_populate_recordset(null::public.stay_rooms, p_rooms) r;

  insert into public.stay_attendees (stay_id, household_member_id, attendee_name, member_type)
  select v_id, a.household_member_id, a.attendee_name, a.member_type
    from jsonb_populate_recordset(null::public.stay_attendees, p_attendees) a;

  insert into public.stay_meals (stay_id, meal_date, lunch_count, dinner_count)
  select v_id, m.meal_date, m.lunch_count, m.dinner_count
    from jsonb_populate_recordset(null::public.stay_meals, coalesce(p_meals, '[]'::jsonb)) m;

  return v_id::text;
end;
$$;

grant execute on function public.save_stay(jsonb, jsonb, jsonb, jsonb) to authenticated;
