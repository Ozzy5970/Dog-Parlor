-- Coordinated cutover only. Run in a sandbox first. Freeze intake and reconcile
-- legacy arrived/completed bookings before enabling traffic (see docs/diary.md).
create schema if not exists parlour_private;
revoke all on schema parlour_private from public, anon, authenticated;
create table parlour_private.snapshots (
 business uuid primary key references public.businesses(id), state jsonb not null
);
create table parlour_private.changes (
 business uuid references public.businesses(id), request uuid, actor uuid,
 revision bigint not null, changes jsonb not null, recorded timestamptz default now(),
 primary key(business,request), unique(business,revision)
);
alter table parlour_private.snapshots enable row level security;
alter table parlour_private.changes enable row level security;
revoke all on all tables in schema parlour_private from public,anon,authenticated;

-- Retire writes via the previous API. Browser sessions retain read-only profile
-- and public information access. The authenticated handler resolves identity.
revoke insert,update,delete,truncate,references,trigger on public.profiles,public.business_settings,
 public.services,public.businesses,public.business_opening_hours from public,anon,authenticated;
revoke all on public.bookings,public.blocked_slots,public.pets,public.households,
 public.customers,public.customer_pets from public,anon,authenticated;
do $$
declare target regprocedure;
begin
 for target in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace
 and proname in ('submit_booking_request','admin_submit_booking','get_admin_available_slots',
 'get_public_available_slots','check_slot_capacity','resolve_booking_pet','link_customer_to_household',
 'merge_customer_pets','merge_customer_households','create_pet_for_booking_and_assign')
 loop
  execute format('revoke execute on function %s from public,anon,authenticated,service_role',target);
 end loop;
end $$;

-- Cutover snapshot. Preserve the old tables as read-only evidence. Historic
-- prices and collections are unresolved, never manufacture a receipt.
insert into parlour_private.snapshots
select b.id, jsonb_build_object(
 'rev',0,'entries','[]'::jsonb,'events','[]'::jsonb,'shifts','[]'::jsonb,
 'contact',jsonb_build_object('address',concat_ws(', ',b.address_line_1,b.suburb,b.city,b.postal_code),'phone',b.phone,'email',b.email),
 'limit',coalesce(bs.max_concurrent_dogs,5),'paused',false,'notice',30,
 'interval',greatest(coalesce(bs.slot_interval_minutes,30),5),'advance',coalesce(bs.max_advance_days,60),
 'wa',coalesce(nullif(bs.whatsapp_number,''),b.phone,''),
 'hours',coalesce((select jsonb_object_agg(h.day_of_week,jsonb_build_array(to_char(h.open_time,'HH24:MI'),to_char(h.close_time,'HH24:MI')))
 from public.business_opening_hours h where h.business_id=b.id and not h.is_closed),'{}'::jsonb),
 'blocks',coalesce((select jsonb_agg(jsonb_build_object('from',x.start_time,'to',x.end_time))
 from public.blocked_slots x where x.business_id=b.id),'[]'::jsonb),
 'services',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'price',s.price_cents,
 'size',coalesce(nullif(initcap(s.dog_size),''),'All'),'mins',s.duration_minutes,'active',s.is_active) order by s.sort_order)
 from public.services s where s.business_id=b.id),'[]'::jsonb),
 'visits',coalesce((select jsonb_agg(jsonb_build_object(
 'id',v.id,'group',v.id,'client',concat_ws(' ',c.full_name,c.surname),'phone',c.phone,'email',coalesce(c.email,''),
 'name',p.name,'breed',coalesce(p.breed,''),'size',coalesce(p.size,''),'pet',p.id,
 'note',concat_ws(' • ',v.customer_notes,v.admin_notes),'care',coalesce(nullif(p.notes,''),'Unknown'),
 'service',s.id,'title',s.name,'price',0,'legacy',true,'transport','None','address','','cut','',
 'date',to_char(v.start_time at time zone 'Africa/Johannesburg','YYYY-MM-DD'),
 'time',to_char(v.start_time at time zone 'Africa/Johannesburg','HH24:MI'),
 'mins',extract(epoch from (v.end_time-v.start_time))/60,'created',v.created_at,
 'arrival',v.arrived_at,'status',case v.status when 'confirmed' then 'Booked' when 'arrived' then 'Here'
 when 'pending' then 'Request' when 'completed' then 'Collected' when 'no_show' then 'No show' else 'Cancelled' end
 ) order by v.start_time)
 from public.bookings v join public.customers c on c.id=v.customer_id and c.business_id=b.id
 join public.pets p on p.id=v.pet_id and p.business_id=b.id
 join public.services s on s.id=v.service_id and s.business_id=b.id
 where v.business_id=b.id),'[]'::jsonb))
from public.businesses b join public.business_settings bs on bs.business_id=b.id;

create function public.diary_read(b uuid,k uuid) returns jsonb language sql security definer set search_path='' as $$
 select jsonb_build_object('state',state,'seen',exists(select from parlour_private.changes where business=b and request=k))
 from parlour_private.snapshots where business=b
$$;
create function public.diary_commit(b uuid,k uuid,who uuid,expected_role text,next_state jsonb,delta jsonb)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if who is not null then
  perform 1 from public.profiles where id=who and business_id=b and role=expected_role for share;
  if not found then raise exception 'Session changed'; end if;
 elsif expected_role is distinct from 'public' then raise exception 'Missing user';
 end if;
 update parlour_private.snapshots set state=next_state
 where business=b and (state->>'rev')::bigint=(next_state->>'rev')::bigint-1;
 if not found then return false; end if;
 insert into parlour_private.changes(business,request,actor,revision,changes)
 values(b,k,who,(next_state->>'rev')::bigint,delta);
 return true;
end $$;
revoke all on function public.diary_read(uuid,uuid), public.diary_commit(uuid,uuid,uuid,text,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.diary_read(uuid,uuid), public.diary_commit(uuid,uuid,uuid,text,jsonb,jsonb) to service_role;
