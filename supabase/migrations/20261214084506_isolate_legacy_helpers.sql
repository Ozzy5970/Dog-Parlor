-- Only the server maintains business records. The separate public read policies stay in force.
alter policy "Admin full access on businesses" on public.businesses to service_role;
alter policy "Admin full access on settings" on public.business_settings to service_role;
alter function public.normalize_sa_phone(text) set search_path='';
alter function public.set_updated_at() set search_path='';
create or replace function public.get_user_business_id() returns uuid language sql stable security definer set search_path='' as $$
 select business_id from public.profiles where id=auth.uid() limit 1
$$;
revoke execute on function public.get_user_business_id(),public.normalize_sa_phone(text),public.set_updated_at() from anon,authenticated,public;
