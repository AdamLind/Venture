-- =============================================================================
-- Supabase's security and performance checks (launch checklist, #91)
--
-- From `supabase db advisors` on 2026-12-09. Additive only: nothing dropped.
--
-- 1. Three access rules re-checked who you are for every row; wrapped in a
--    select they check once per query (same meaning)
-- 2. Indexes on 17 foreign keys that had none (joins, and deletes that
--    cascade through them, like deleting an account)
-- 3. PostGIS: st_estimatedextent() was callable by anyone, signed in or not
--    (the app never uses it), and its spatial_ref_sys table (map projections,
--    not our data) was readable through the API. Taken away where Supabase
--    lets us (they belong to its admin role, so it may not; a notice says so)
--
-- Left as they are, on purpose:
-- - The app's own functions callable when signed in (accept_terms,
--   review_idea, ...): each checks who's asking; the staff ones check for staff
-- - Several permissive rules for one action (an admin's extra rules on
--   official ideas): negligible at this size, and clearer apart
-- - Unused indexes: a young database (the map's index is used by Explore now)
-- - PostGIS and pg_trgm in the public schema: moving them would break every
--   place function
-- - Leaked-password protection: a setting in the dashboard, not SQL
-- =============================================================================

-- 1. Who you are, checked once per query ------------------------------------------
alter policy "Users can see their own drafts" on public.activities
  using ((select auth.uid()) = user_id);

alter policy "Users can delete own activities" on public.activities
  using ((select auth.uid()) = user_id);

alter policy "Users can tag their own activities" on public.activity_tags
  with check (exists (
    select 1 from public.activities
    where activities.idea_id = activity_tags.idea_id
      and activities.user_id = (select auth.uid())
  ));

-- 2. Foreign keys get an index ----------------------------------------------------------
create index if not exists account_suspensions_suspended_by_idx on public.account_suspensions (suspended_by);
create index if not exists activity_tags_tag_idx on public.activity_tags (tag_id);
create index if not exists blocked_users_blocked_idx on public.blocked_users (blocked_id);
create index if not exists comment_reads_itinerary_idx on public.comment_reads (itinerary_id);
create index if not exists connections_other_idx on public.connections (other_id);
create index if not exists forgotten_users_forgotten_idx on public.forgotten_users (forgotten_id);
create index if not exists itineraries_created_by_idx on public.itineraries (created_by);
create index if not exists itinerary_activities_activity_idx on public.itinerary_activities (activity_id);
create index if not exists itinerary_comments_stop_idx on public.itinerary_comments (stop_id);
create index if not exists itinerary_comments_user_idx on public.itinerary_comments (user_id);
create index if not exists moderation_actions_moderator_idx on public.moderation_actions (moderator_id);
create index if not exists moderation_actions_user_idx on public.moderation_actions (user_id);
create index if not exists notifications_actor_idx on public.notifications (actor_id);
create index if not exists notifications_idea_idx on public.notifications (idea_id);
create index if not exists notifications_itinerary_idx on public.notifications (itinerary_id);
create index if not exists saved_activities_activity_idx on public.saved_activities (activity_id);
create index if not exists staff_added_by_idx on public.staff (added_by);

-- 3. PostGIS's extras, out of the API (where Supabase allows) -------------------------------
do $$
begin
  revoke execute on function public.st_estimatedextent(text, text) from public, anon, authenticated;
  revoke execute on function public.st_estimatedextent(text, text, text) from public, anon, authenticated;
  revoke execute on function public.st_estimatedextent(text, text, text, boolean) from public, anon, authenticated;
exception when insufficient_privilege then
  raise notice 'st_estimatedextent belongs to Supabase''s admin role: left as it is';
end $$;

do $$
begin
  revoke select, insert, update, delete on public.spatial_ref_sys from anon, authenticated;
exception when insufficient_privilege then
  raise notice 'spatial_ref_sys belongs to Supabase''s admin role: left as it is';
end $$;
