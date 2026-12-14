-- One work browser per business. No private key or customer data in device registration.
alter table parlour_private.runtime add column tablet_key jsonb, add column paired_at timestamptz;
create table parlour_private.device_requests (
 device uuid not null, nonce uuid not null, seen timestamptz not null default now(), primary key(device,nonce)
);
create table parlour_private.device_history (
 business uuid not null, device uuid not null, actor uuid not null, action text not null, recorded timestamptz not null default now()
);
alter table parlour_private.device_requests enable row level security;
alter table parlour_private.device_history enable row level security;
revoke all on parlour_private.device_requests,parlour_private.device_history from anon,authenticated,public;

create or replace function public.diary_runtime() returns jsonb language sql security definer set search_path='' as $$
 select jsonb_build_object('business',r.business,'pepper',k.decrypted_secret,'device',r.device,'tablet',r.tablet_key,'paired',r.paired_at)
 from parlour_private.runtime r join vault.decrypted_secrets k on k.id=r.key_id
$$;

create function public.diary_owner(b uuid, who uuid, sid uuid, operation text, device_id uuid, pub jsonb)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.profiles p
 join auth.sessions s on s.user_id=p.id
 join auth.mfa_factors f on f.id=s.factor_id and f.user_id=p.id
 where p.id=who and p.business_id=b and p.role='owner' and s.id=sid and s.aal='aal2'
 and (s.not_after is null or s.not_after>now()) and s.created_at>now()-interval '1 hour'
 and f.status='verified' and f.factor_type='totp';
 if not found then return false; end if;
 if operation='check' then return true; end if;
 if operation='pair' and pub is not null then
   update parlour_private.runtime set tablet_key=pub,paired_at=now()
   where business=b and device=device_id and tablet_key is null;
 elsif operation='revoke' then
   update parlour_private.runtime set tablet_key=null,paired_at=null,device=gen_random_uuid()
   where business=b and device=device_id and tablet_key is not null;
 else return false;
 end if;
 if not found then return false; end if;
 insert into parlour_private.device_history(business,device,actor,action) values(b,device_id,who,operation);
 return true;
end $$;

create function public.diary_nonce(b uuid, device_id uuid, challenge uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 perform 1 from parlour_private.runtime r where r.device=device_id and r.business=b and r.tablet_key is not null for share;
 if not found then return false; end if;
 delete from parlour_private.device_requests where seen<now()-interval '4 minutes';
 insert into parlour_private.device_requests(device,nonce) values(device_id,challenge) on conflict do nothing;
 return found;
end $$;
revoke all on function public.diary_nonce(uuid,uuid,uuid),public.diary_owner(uuid,uuid,uuid,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.diary_nonce(uuid,uuid,uuid),public.diary_owner(uuid,uuid,uuid,text,uuid,jsonb) to service_role;

create or replace function public.diary_commit(b uuid,k uuid,who uuid,expected_role text,next_state jsonb,delta jsonb)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if expected_role='staff' then
  perform 1 from parlour_private.runtime where business=b and device=who and tablet_key is not null for share;
  if not found then raise exception 'Device revoked'; end if;
 elsif expected_role='owner' then
  perform 1 from public.profiles where id=who and business_id=b and role='owner' for share;
  if not found then raise exception 'Owner required'; end if;
 elsif who is not null or expected_role is distinct from 'public' then raise exception 'Unknown role';
 end if;
 update parlour_private.snapshots set state=next_state
 where business=b and (state->>'rev')::bigint=(next_state->>'rev')::bigint-1;
 if not found then return false; end if;
 insert into parlour_private.changes(business,request,actor,revision,changes)
 values(b,k,who,(next_state->>'rev')::bigint,delta);
 return true;
end $$;

-- Retire old direct admin access. Retain the fields displayed on the original customer pages.
revoke all on public.bookings, public.customers, public.pets, public.customer_pets, public.households,
 public.profiles,public.services,public.business_opening_hours,public.blocked_slots,
 public.businesses,public.business_settings from public,anon,authenticated;
revoke update(full_name) on public.profiles from authenticated;
grant select(id,name,email,phone,address_line_1,suburb,city,province,postal_code,country)
 on public.businesses to anon,authenticated;
grant select(business_id,terms_extra_notes,terms_of_service_text,booking_policy_extra_notes,booking_policy_text)
 on public.business_settings to anon,authenticated;
do $$
declare fn regprocedure;
begin
 for fn in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace
 and proname in ('admin_submit_booking','merge_customer_pets','resolve_booking_pet','create_pet_for_booking_and_assign',
 'link_customer_to_household','merge_customer_households','get_admin_available_slots','check_slot_capacity',
 'get_public_available_slots','my_diary_device')
 loop execute format('revoke execute on function %s from public,anon,authenticated',fn); end loop;
end $$;
