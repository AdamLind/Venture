-- =============================================================================
-- What an idea takes (#13), and the gear you have (#14)
--
-- 1. activities.requirements: from a fixed list, three kinds
--      need   CAR BIKE BOAT SKATES SKIS CAMPING_GEAR HAMMOCK (gear: the
--             builder skips the idea when you've said you don't have it)
--      bring  BLANKET WARM_LAYERS SWIMSUIT FLASHLIGHT CASH (a note)
--      book   TICKETS RESERVATION (a note)
--    activities.rentals: the gear the place rents out (never skips the idea)
-- 2. user_preferences.gear: one answer per piece of gear, {"CAR": true,
--    "BOAT": false}; an item that's missing hasn't been asked yet (no
--    guessing: answering about a car says nothing about a kayak)
-- 3. planning_gear(): yours and your partner's answers, for planning
--    together (your partner's preferences aren't readable otherwise)
--
-- The app's list: mobile-client/src/lib/requirements.ts (keep in step).
-- Additive only.
-- =============================================================================

-- 1. Ideas --------------------------------------------------------------------------
alter table public.activities
  add column if not exists requirements text[] not null default '{}',
  add column if not exists rentals text[] not null default '{}';

alter table public.activities drop constraint if exists activities_requirements_check;
alter table public.activities add constraint activities_requirements_check check (
  requirements <@ array[
    'CAR', 'BIKE', 'BOAT', 'SKATES', 'SKIS', 'CAMPING_GEAR', 'HAMMOCK',
    'BLANKET', 'WARM_LAYERS', 'SWIMSUIT', 'FLASHLIGHT', 'CASH',
    'TICKETS', 'RESERVATION'
  ]::text[]
);

-- Rentals: only gear, and only gear the idea needs
alter table public.activities drop constraint if exists activities_rentals_check;
alter table public.activities add constraint activities_rentals_check check (
  rentals <@ requirements
  and rentals <@ array['CAR', 'BIKE', 'BOAT', 'SKATES', 'SKIS', 'CAMPING_GEAR', 'HAMMOCK']::text[]
);

comment on column public.activities.requirements is
  'What it takes (#13): gear (CAR, BIKE, BOAT, SKATES, SKIS, CAMPING_GEAR, HAMMOCK), things to bring (BLANKET, WARM_LAYERS, SWIMSUIT, FLASHLIGHT, CASH), booking (TICKETS, RESERVATION)';
comment on column public.activities.rentals is
  'Gear the place rents out (a subset of requirements): the idea is never skipped for it';

-- 2. Your gear ---------------------------------------------------------------------------
alter table public.user_preferences
  add column if not exists gear jsonb not null default '{}'::jsonb;

create or replace function private.valid_gear(p_gear jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(p_gear) = 'object'
     and not exists (
       select 1 from jsonb_each(p_gear) e
       where e.key not in ('CAR', 'BIKE', 'BOAT', 'SKATES', 'SKIS', 'CAMPING_GEAR', 'HAMMOCK')
          or jsonb_typeof(e.value) <> 'boolean'
     );
$$;

alter table public.user_preferences drop constraint if exists user_preferences_gear_check;
alter table public.user_preferences add constraint user_preferences_gear_check
  check (private.valid_gear(gear));

comment on column public.user_preferences.gear is
  'Things we have (#14): {"CAR": true, "BOAT": false}; a missing item has not been asked yet';

-- (user_preferences only lets the app update the columns it lists)
grant update (gear) on public.user_preferences to authenticated;

-- 3. Yours and your partner's ----------------------------------------------------------------
create or replace function public.planning_gear()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'mine', coalesce((select gear from public.user_preferences where user_id = (select auth.uid())), '{}'::jsonb),
    'partner', (
      select up.gear
      from public.partners p
      join public.user_preferences up on up.user_id = p.partner_id
      where p.user_id = (select auth.uid())
    )
  );
$$;

revoke execute on function public.planning_gear() from public, anon;
grant execute on function public.planning_gear() to authenticated;
