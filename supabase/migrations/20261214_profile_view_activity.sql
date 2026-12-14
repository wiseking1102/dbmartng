-- Allow buyer view history to be recorded.
alter table public.social_activities drop constraint if exists social_activities_activity_type_check;
alter table public.social_activities add constraint social_activities_activity_type_check
  check (activity_type in ('purchase','review','signup','listing_added','vendor_joined','inquiry_sent','badge_earned','profile_view'));
alter table public.social_activities drop constraint if exists social_activities_target_type_check;
alter table public.social_activities add constraint social_activities_target_type_check
  check (target_type in ('vendor','listing','review','vendor_profile'));
-- View history names the buyer, so it must never be publicly readable.
drop policy if exists dbmart_hide_profile_views on public.social_activities;
create policy dbmart_hide_profile_views on public.social_activities
  as restrictive for select using (activity_type <> 'profile_view');
