DROP POLICY IF EXISTS "Public can view basic therapist info"
  ON public.therapist_profiles;

REVOKE SELECT ON public.therapist_profiles FROM anon;

ALTER VIEW public.therapist_profiles_public
  RESET (security_invoker);
