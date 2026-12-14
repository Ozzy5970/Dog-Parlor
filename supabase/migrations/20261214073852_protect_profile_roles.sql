-- Staff can correct their display name. Only the trusted backend can assign roles or businesses.
revoke update on table public.profiles from authenticated;
grant update (full_name) on table public.profiles to authenticated;

