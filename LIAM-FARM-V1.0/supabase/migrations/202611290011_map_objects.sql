alter table public.farm_layouts add unique(farm_id,id);
create table public.layout_objects (
 id uuid primary key default gen_random_uuid(), farm_id uuid not null references public.farms on delete cascade,
 layout_id uuid, name text not null check(length(btrim(name)) between 1 and 100),
 kind text not null check(kind in ('Batas lahan','Jalur','Drainase','Tandon','Objek lain')),
 x numeric not null default 60 check(x between 0 and 100000),
 y numeric not null default 60 check(y between 0 and 100000),
 map_width numeric not null default 130 check(map_width between 24 and 1200),
 map_height numeric not null default 45 check(map_height between 24 and 1200),
 rotation numeric not null default 0 check(rotation>=0 and rotation<360),
 updated_at timestamptz not null default clock_timestamp(),
 foreign key(farm_id,layout_id) references public.farm_layouts(farm_id,id) on delete cascade
);
create index layout_objects_farm on public.layout_objects(farm_id,layout_id);
alter table public.layout_objects enable row level security;
create policy objects_read on public.layout_objects for select to authenticated using(public.farm_access(farm_id));
create policy objects_write on public.layout_objects for all to authenticated using(public.farm_access(farm_id,true)) with check(public.farm_access(farm_id,true));
grant select,insert,delete on public.layout_objects to authenticated;
revoke update on public.layout_objects from authenticated;
grant update(name,kind,x,y,map_width,map_height,rotation) on public.layout_objects to authenticated;
create trigger touch_object before update on public.layout_objects for each row execute function public.touch_updated_at();
