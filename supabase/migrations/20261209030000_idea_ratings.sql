-- =============================================================================
-- Ratings after a date (#19), for suggestions that don't repeat (#16)
--
-- On the wrap-up, each stop gets an optional Loved it / Fine / Not again.
-- They're personal: they shape your own suggestions (and your partner's,
-- when you plan together), never shown to anyone else as stars or counts.
--
-- 1. idea_ratings: your latest rating of each idea (rating it again on a
--    later date replaces it). Readable by you and your partner
-- 2. rate_stop(): the only way in. Only for a stop on a date you're on
--    (its owner, or you accepted), once it has started (live or finished):
--    nobody rates a place they never went. null clears your rating
-- 3. idea_rating_boosts(): the quiet boost. Per published idea, how people
--    who went felt, pulled hard toward neutral until there are many
--    ratings: (loved - not again) / (ratings + 10), from -1 to 1. The
--    builder adds a little of it to its ranking; nobody sees it. The idea's
--    creator's own rating doesn't count
--
-- Additive only.
-- =============================================================================

-- 1. Ratings ------------------------------------------------------------------------
create table if not exists public.idea_ratings (
  user_id      uuid not null default auth.uid() references public.users (user_id) on delete cascade,
  idea_id      bigint not null references public.activities (idea_id) on delete cascade,
  -- The date it was rated on (gone if that date is deleted)
  itinerary_id bigint references public.itineraries (itinerary_id) on delete set null,
  rating       text not null check (rating in ('LOVED', 'FINE', 'NOT_AGAIN')),
  rated_at     timestamptz not null default now(),
  primary key (user_id, idea_id)
);

create index if not exists idea_ratings_idea_idx on public.idea_ratings (idea_id);
create index if not exists idea_ratings_itinerary_idx on public.idea_ratings (itinerary_id);

alter table public.idea_ratings enable row level security;

revoke all on public.idea_ratings from anon, authenticated;
grant select on public.idea_ratings to authenticated;
-- (writes only through rate_stop)

drop policy if exists "Your ratings and your partner's" on public.idea_ratings;
create policy "Your ratings and your partner's"
  on public.idea_ratings for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.partners p
      where p.user_id = (select auth.uid()) and p.partner_id = idea_ratings.user_id
    )
  );

comment on table public.idea_ratings is
  'Loved it / Fine / Not again after a date (#19): personal, shapes your suggestions (#16). Written by rate_stop()';

-- 2. Rating a stop ------------------------------------------------------------------------
create or replace function public.rate_stop(p_itinerary_id bigint, p_idea_id bigint, p_rating text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
begin
  if v_me is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  if p_rating is not null and p_rating not in ('LOVED', 'FINE', 'NOT_AGAIN') then
    raise exception 'Not a rating' using errcode = 'check_violation';
  end if;

  -- A stop on a date you're on, once it has started
  if not exists (
    select 1
    from public.itineraries i
    join public.itinerary_activities ia on ia.itinerary_id = i.itinerary_id
    where i.itinerary_id = p_itinerary_id
      and ia.activity_id = p_idea_id
      and i.status in ('ACTIVE', 'COMPLETED')
      and (
        i.created_by = v_me
        or exists (
          select 1 from public.itinerary_users iu
          where iu.itinerary_id = i.itinerary_id and iu.user_id = v_me and iu.invite_status = 'ACCEPTED'
        )
      )
  ) then
    raise exception 'You can rate the stops of a date you went on' using errcode = '42501';
  end if;

  if p_rating is null then
    delete from public.idea_ratings where user_id = v_me and idea_id = p_idea_id;
  else
    insert into public.idea_ratings (user_id, idea_id, itinerary_id, rating, rated_at)
    values (v_me, p_idea_id, p_itinerary_id, p_rating, now())
    on conflict (user_id, idea_id) do update
      set rating = excluded.rating, itinerary_id = excluded.itinerary_id, rated_at = now();
  end if;
end;
$$;

revoke execute on function public.rate_stop(bigint, bigint, text) from public, anon;
grant execute on function public.rate_stop(bigint, bigint, text) to authenticated;

-- 3. The quiet boost ------------------------------------------------------------------------
create or replace function public.idea_rating_boosts()
returns table (idea_id bigint, boost double precision)
language sql
stable
security definer
set search_path = ''
as $$
  select r.idea_id,
         (count(*) filter (where r.rating = 'LOVED') - count(*) filter (where r.rating = 'NOT_AGAIN'))::double precision
           / (count(*) + 10)
  from public.idea_ratings r
  join public.activities a on a.idea_id = r.idea_id
  where a.visibility = 'PUBLISHED'
    and r.user_id is distinct from a.user_id
  group by r.idea_id;
$$;

revoke execute on function public.idea_rating_boosts() from public, anon;
grant execute on function public.idea_rating_boosts() to authenticated;
