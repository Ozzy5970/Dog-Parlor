-- Add a separate diary for new work. Original tables and permissions are unchanged.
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

-- Only copy opening hours, operational settings, closures and the menu.
insert into parlour_private.snapshots
select b.id, jsonb_build_object(
 'rev',0,'entries','[]'::jsonb,'events','[]'::jsonb,'shifts','[]'::jsonb,
 'contact',jsonb_build_object('address','','phone','','email',''),
 'limit',coalesce(bs.max_concurrent_dogs,5),'paused',true,'launchLocked',true,'notice',30,
 'interval',greatest(coalesce(bs.slot_interval_minutes,30),5),'advance',coalesce(bs.max_advance_days,60),
 'wa','',
 'hours',coalesce((select jsonb_object_agg(h.day_of_week,jsonb_build_array(to_char(h.open_time,'HH24:MI'),to_char(h.close_time,'HH24:MI')))
 from public.business_opening_hours h where h.business_id=b.id and not h.is_closed),'{}'::jsonb),
 'blocks',coalesce((select jsonb_agg(jsonb_build_object('from',x.start_time,'to',x.end_time))
 from public.blocked_slots x where x.business_id=b.id),'[]'::jsonb),
 'services',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'price',s.price_cents,
 'size',coalesce(nullif(initcap(s.dog_size),''),'All'),'mins',s.duration_minutes,'active',s.is_active and lower(trim(s.name))<>'full was') order by s.sort_order)
 from public.services s where s.business_id=b.id),'[]'::jsonb),
 'visits','[]'::jsonb)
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
 where business=b 
 and (state->>'rev')::bigint=(next_state->>'rev')::bigint-1;
 if not found then return false; end if;
 insert into parlour_private.changes(business,request,actor,revision,changes)
 values(b,k,who,(next_state->>'rev')::bigint,delta);
 return true;
end $$;
revoke all on function public.diary_read(uuid,uuid), public.diary_commit(uuid,uuid,uuid,text,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.diary_read(uuid,uuid), public.diary_commit(uuid,uuid,uuid,text,jsonb,jsonb) to service_role;


