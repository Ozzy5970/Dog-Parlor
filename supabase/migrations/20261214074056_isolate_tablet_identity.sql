-- Keep a device out of legacy profiles and their customer-management policies.
create function public.my_diary_device() returns table(id uuid,business_id uuid,role text,full_name text)
language sql stable security definer set search_path='' as $$
 select u.id,r.business,'staff'::text,'Work tablet'::text
 from auth.users u join parlour_private.runtime r on u.email='desk-'||r.device::text||'@tablet.invalid'
 where u.id=auth.uid() and u.email_confirmed_at is not null and u.deleted_at is null
 and not exists(select from public.profiles p where p.id=u.id)
$$;
revoke all on function public.my_diary_device() from public,anon;
grant execute on function public.my_diary_device() to authenticated;
create or replace function public.diary_commit(b uuid,k uuid,who uuid,expected_role text,next_state jsonb,delta jsonb)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if who is not null then
  perform 1 from public.profiles where id=who and business_id=b and role=expected_role for share;
  if not found and not (expected_role is not distinct from 'staff' and exists(
   select from auth.users u join parlour_private.runtime r on u.email='desk-'||r.device::text||'@tablet.invalid'
   where u.id=who and r.business=b and u.email_confirmed_at is not null and u.deleted_at is null
   and not exists(select from public.profiles p where p.id=u.id)
  )) then raise exception 'Session changed'; end if;
 elsif expected_role is distinct from 'public' then raise exception 'Missing user';
 end if;
 update parlour_private.snapshots set state=next_state
 where business=b 
 and (state->>'rev')::bigint=(next_state->>'rev')::bigint-1;
 if not found then return false; end if;
 insert into parlour_private.changes(business,request,actor,revision,changes)
 values(b,k,who,(next_state->>'rev')::bigint,delta);
 return true;
end $$;

