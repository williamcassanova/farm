create table public.farms (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null default auth.uid() references auth.users on delete cascade,
 name text not null check (length(name) between 1 and 160), location text, notes text, archived_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.farm_members (
 farm_id uuid not null references public.farms on delete cascade, user_id uuid not null references auth.users on delete cascade,
 role text not null check(role in ('admin','worker','viewer')), primary key(farm_id,user_id)
);
create function public.farm_access(target uuid, write_access boolean default false) returns boolean
language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.farms f where f.id=target and f.owner_id=auth.uid())
 or exists(select 1 from public.farm_members m where m.farm_id=target and m.user_id=auth.uid()
 and (not write_access or m.role in ('admin','worker')));
$$;
revoke all on function public.farm_access(uuid,boolean) from public;
grant execute on function public.farm_access(uuid,boolean) to authenticated;
alter table public.farms enable row level security;
alter table public.farm_members enable row level security;
create policy farm_read on public.farms for select to authenticated using (public.farm_access(id));
create policy farm_insert on public.farms for insert to authenticated with check(owner_id=auth.uid());
create policy farm_update on public.farms for update to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
create policy members_read on public.farm_members for select to authenticated using (public.farm_access(farm_id));
create policy owner_members on public.farm_members for all to authenticated using (exists(select 1 from public.farms where id=farm_id and owner_id=auth.uid())) with check (exists(select 1 from public.farms where id=farm_id and owner_id=auth.uid()));
create function public.touch_updated_at() returns trigger language plpgsql set search_path='' as $$begin new.updated_at=clock_timestamp(); return new; end; $$;
create trigger farms_touch before update on public.farms for each row execute function public.touch_updated_at();

do $$
declare
 definitions jsonb := '{
 "agricultural_units":"code text, kind text not null, length numeric not null check(length >= 0), width numeric not null check(width >= 0), height numeric check(height >= 0), x numeric not null default 20, y numeric not null default 20",
 "crops":"scientific_name text, variety text, spacing numeric check(spacing >= 0)",
 "planting_cycles":"unit_id uuid not null, crop_id uuid not null, date date not null, population integer not null check(population >= 0), status text not null",
 "nursery_trays":"unit_id uuid not null, date date not null, capacity integer not null check(capacity between 1 and 10000), cells jsonb not null default ''{}''",
 "greenhouse_records":"unit_id uuid not null, date date not null, temperature numeric, humidity numeric check(humidity between 0 and 100)",
 "transactions":"unit_id uuid, cycle_id uuid, date date not null, amount bigint not null check(amount between 0 and 9007199254740991), kind text not null check(kind in (''Pengeluaran'',''Pemasukan'')), category text not null, status text not null",
 "budgets":"unit_id uuid, cycle_id uuid, date date not null, amount bigint not null check(amount between 0 and 9007199254740991)",
 "inventory_items":"kind text not null, measure text not null, minimum numeric not null check(minimum >= 0)",
 "inventory_movements":"item_id uuid not null, unit_id uuid, kind text not null check(kind in (''Masuk'',''Keluar'')), quantity numeric not null check(quantity > 0), date date not null",
 "schedules":"unit_id uuid, category text not null, date timestamptz not null, kind text not null check(kind in (''Sekali'',''Harian'',''Mingguan'',''Bulanan'',''Interval hari'')), interval_days integer check(interval_days > 0), end_date date, reminder integer check(reminder >= 0)",
 "harvests":"unit_id uuid not null, cycle_id uuid not null, date date not null, quantity numeric not null check(quantity > 0), rejected numeric check(rejected >= 0), measure text not null",
 "customers":"contact text",
 "sales":"harvest_id uuid not null, customer_id uuid, quantity numeric not null check(quantity > 0), amount bigint not null check(amount between 0 and 9007199254740991), date date not null, status text not null",
 "journal_entries":"unit_id uuid, cycle_id uuid, date date not null, category text",
 "formula_definitions":"category text not null, variables text not null, expression text not null, measure text not null"
 }';
 item record;
begin
 for item in select * from jsonb_each_text(definitions) loop
  execute format('create table public.%I (id uuid primary key default gen_random_uuid(), farm_id uuid not null references public.farms on delete cascade, name text not null check(length(name) between 1 and 160), notes text, archived_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(farm_id,id), %s)', item.key,item.value);
  execute format('create index on public.%I(farm_id, archived_at, created_at desc)',item.key);
  execute format('alter table public.%I enable row level security',item.key);
  execute format('create policy read_farm on public.%I for select to authenticated using(public.farm_access(farm_id))',item.key);
  execute format('create policy insert_farm on public.%I for insert to authenticated with check(public.farm_access(farm_id,true))',item.key);
  execute format('create policy update_farm on public.%I for update to authenticated using(public.farm_access(farm_id,true)) with check(public.farm_access(farm_id,true))',item.key);
  execute format('create trigger touch before update on public.%I for each row execute function public.touch_updated_at()',item.key);
 end loop;
end; $$;
do $$
declare item text[]; target text;
begin
 foreach item slice 1 in array array[
 ['planting_cycles','unit_id'],['planting_cycles','crop_id'],['nursery_trays','unit_id'],['greenhouse_records','unit_id'],
 ['transactions','unit_id'],['transactions','cycle_id'],['budgets','unit_id'],['budgets','cycle_id'],
 ['inventory_movements','unit_id'],['inventory_movements','item_id'],['schedules','unit_id'],['harvests','unit_id'],
 ['harvests','cycle_id'],['sales','harvest_id'],['sales','customer_id'],['journal_entries','unit_id'],['journal_entries','cycle_id']
 ] loop
 target := case item[2] when 'unit_id' then 'agricultural_units' when 'crop_id' then 'crops' when 'cycle_id' then 'planting_cycles' when 'item_id' then 'inventory_items' when 'harvest_id' then 'harvests' else 'customers' end;
 execute format('alter table public.%I add foreign key(farm_id,%I) references public.%I(farm_id,id)',item[1],item[2],target);
 execute format('create index on public.%I(farm_id,%I)',item[1],item[2]);
 end loop;
end; $$;
create unique index unit_code_unique on public.agricultural_units(farm_id,lower(code)) where code is not null;
create table public.schedule_occurrences(
 id uuid primary key default gen_random_uuid(), farm_id uuid not null references public.farms on delete cascade,
 schedule_id uuid not null, starts_at timestamptz not null, status text not null default 'Terjadwal' check(status in ('Terjadwal','Selesai','Dilewati')),
 unique(schedule_id,starts_at), foreign key(farm_id,schedule_id) references public.schedules(farm_id,id) on delete cascade
);
alter table public.schedule_occurrences enable row level security;
create policy occurrence_read on public.schedule_occurrences for select to authenticated using(public.farm_access(farm_id));
create policy occurrence_write on public.schedule_occurrences for all to authenticated using(public.farm_access(farm_id,true)) with check(public.farm_access(farm_id,true));
