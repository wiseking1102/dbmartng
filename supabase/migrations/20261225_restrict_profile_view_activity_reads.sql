-- Keep buyer profile-view history private while preserving public social-proof reads.
-- The restrictive policy is required because permissive policies are combined with OR.
DROP POLICY IF EXISTS dbmart_hide_profile_views ON public.social_activities;
CREATE POLICY dbmart_hide_profile_views
ON public.social_activities
AS RESTRICTIVE
FOR SELECT
TO anon, authenticated
USING (activity_type <> 'profile_view');
