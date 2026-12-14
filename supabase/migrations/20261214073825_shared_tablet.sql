-- Private receipt storage, staff credentials and runtime configuration.
create table parlour_private.operators (
 business uuid references public.businesses(id), id uuid default gen_random_uuid(),
 name text not null, code_hash text not null, primary key(business,id),unique(business,code_hash)
);
create table parlour_private.limits (
 business uuid primary key references public.businesses(id),
 misses int default 0, since timestamptz default now()
);
alter table parlour_private.operators enable row level security;
alter table parlour_private.limits enable row level security;
revoke all on parlour_private.operators, parlour_private.limits from anon,authenticated,public;

create function public.tablet_staff(b uuid, admin_id uuid, staff_id uuid, display_name text, digest text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare person jsonb;
begin
 if admin_id is not null then
  perform 1 from public.profiles where id=admin_id and business_id=b and role='owner' for share;
  if not found then raise exception 'Owner required'; end if;
  if digest is not null then
   if staff_id is null then
    insert into parlour_private.operators(business,name,code_hash) values(b,display_name,digest);
   else
    update parlour_private.operators set name=display_name,code_hash=digest where business=b and id=staff_id;
    if not found then raise exception 'Employee missing'; end if;
   end if;
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('name',name,'id',id) order by name) from parlour_private.operators where business=b),'[]'::jsonb);
 end if;
 insert into parlour_private.limits(business) values(b) on conflict do nothing;
 perform 1 from parlour_private.limits where business=b for update;
 update parlour_private.limits set misses=0,since=now() where business=b and since<now()-interval '5 minutes';
 if exists(select from parlour_private.limits where business=b and misses>=6) then return null;end if;
 select jsonb_build_object('name',name,'id',id) into person from parlour_private.operators where business=b and code_hash=digest;
 update parlour_private.limits set misses=case when person is null then misses+1 else 0 end where business=b;
 return person;
end $$;
revoke all on function public.tablet_staff(uuid,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.tablet_staff(uuid,uuid,uuid,text,text) to service_role;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('parlour-receipts','parlour-receipts',false,500000,array['image/jpeg']);
update parlour_private.snapshots set state=state||'{"requiresOpening":true}'::jsonb;



create table parlour_private.runtime(
 business uuid primary key references public.businesses(id), key_id uuid not null,
 device uuid not null default gen_random_uuid()
);
alter table parlour_private.runtime enable row level security;
revoke all on parlour_private.runtime from public,anon,authenticated;
insert into parlour_private.runtime(business,key_id)
 select id,vault.create_secret(gen_random_uuid()::text||gen_random_uuid()::text,'parlour-pin-'||id::text)
 from public.businesses;
create function public.diary_runtime() returns jsonb language sql security definer set search_path='' as $$
 select jsonb_build_object('business',r.business,'pepper',k.decrypted_secret,'device',r.device)
 from parlour_private.runtime r join vault.decrypted_secrets k on k.id=r.key_id
$$;
revoke all on function public.diary_runtime() from public,anon,authenticated;
grant execute on function public.diary_runtime() to service_role;
