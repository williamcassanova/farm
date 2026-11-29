create table public.farm_layouts(
 id uuid primary key default gen_random_uuid(), farm_id uuid not null references public.farms on delete cascade,
 name text not null check(length(btrim(name)) between 1 and 100), unique(farm_id,name),
 positions jsonb not null default '{}' check(jsonb_typeof(positions)='object' and pg_column_size(positions)<=256000),
 updated_at timestamptz not null default clock_timestamp()
);
alter table public.farm_layouts enable row level security;
create policy layouts_read on public.farm_layouts for select to authenticated using(public.farm_access(farm_id));
create policy layouts_write on public.farm_layouts for all to authenticated using(public.farm_access(farm_id,true)) with check(public.farm_access(farm_id,true));
grant select,insert,delete on public.farm_layouts to authenticated;
grant update(name) on public.farm_layouts to authenticated;
create trigger touch_layout before update on public.farm_layouts for each row execute function public.touch_updated_at();
create function public.save_layout_position(target uuid, unit_id uuid, version timestamptz, shape jsonb)
returns public.farm_layouts language plpgsql security definer set search_path='' as $$
declare item public.farm_layouts;
begin
 select * into item from public.farm_layouts where id=target for update;
 if item.id is null or not public.farm_access(item.farm_id,true) or item.updated_at<>version then return null; end if;
 if not exists(select 1 from public.agricultural_units where id=unit_id and farm_id=item.farm_id and archived_at is null) then return null; end if;
 if jsonb_typeof(shape) is distinct from 'object' or not (shape ?& array['x','y','map_width','map_height','rotation'])
  or exists(select 1 from jsonb_each(shape) p where p.key not in ('x','y','map_width','map_height','rotation') or jsonb_typeof(p.value)<>'number')
  or (shape->>'x')::numeric not between 0 and 100000 or (shape->>'y')::numeric not between 0 and 100000
  or (shape->>'rotation')::numeric<0 or (shape->>'rotation')::numeric>=360
  or (shape->>'map_width')::numeric not between 24 and 1200 or (shape->>'map_height')::numeric not between 24 and 1200 then raise exception 'Geometri tidak valid'; end if;
 update public.farm_layouts set positions=jsonb_set(positions,array[unit_id::text],shape) where id=target returning * into item;
 return item;
end; $$;
revoke all on function public.save_layout_position(uuid,uuid,timestamptz,jsonb) from public;
grant execute on function public.save_layout_position(uuid,uuid,timestamptz,jsonb) to authenticated;

create function public.update_sale_order(target uuid, payment text default null, archive boolean default null)
returns integer language plpgsql security definer set search_path='' as $$
declare order_farm uuid; affected integer;
begin
 select farm_id into order_farm from public.sale_orders where id=target for update;
 if order_farm is null or not public.farm_access(order_farm,true) then raise exception 'Izin kebun diperlukan'; end if;
 if payment is not null and payment not in ('Lunas','Belum lunas') then raise exception 'Pembayaran tidak valid'; end if;
 if payment is null and archive is null then raise exception 'Perubahan tidak valid'; end if;
 perform h.id from public.harvests h where h.farm_id=order_farm and h.id in
 (select s.harvest_id from public.sales s where s.order_id=target)
 order by h.id for update;
 update public.sales set status=coalesce(payment,status),
 archived_at=case when archive is null then archived_at when archive then coalesce(archived_at,clock_timestamp()) else null end
 where order_id=target;
 get diagnostics affected = row_count;
 return affected;
end; $$;
revoke all on function public.update_sale_order(uuid,text,boolean) from public;
grant execute on function public.update_sale_order(uuid,text,boolean) to authenticated;

create or replace function public.farm_dashboard(target uuid default null) returns jsonb language sql stable security invoker set search_path='' as $$
 with units as (select * from public.agricultural_units where archived_at is null and (target is null or farm_id=target)),
 entries as (
 select kind,amount from public.transactions where archived_at is null and status='Lunas' and (target is null or farm_id=target)
 and date_trunc('month',date::timestamp)=date_trunc('month',now() at time zone 'Asia/Makassar')
 union all select 'Pemasukan',amount from public.sales where archived_at is null and status='Lunas' and (target is null or farm_id=target)
 and date_trunc('month',date::timestamp)=date_trunc('month',now() at time zone 'Asia/Makassar'))
 select jsonb_build_object('farms',(select count(*) from public.farms where archived_at is null),'units',(select count(*) from units),
 'beds',(select count(*) from units where kind='Bedengan'),'area',(select coalesce(sum(length*width),0)::text from units),
 'cycles',(select count(*) from public.planting_cycles where archived_at is null and status not in ('Selesai','Gagal','Direncanakan') and (target is null or farm_id=target)),
 'schedules',(select count(*) from public.schedule_occurrences o join public.schedules s on s.id=o.schedule_id where o.status='Terjadwal' and o.effective_at>=now() and s.archived_at is null and (target is null or o.farm_id=target)),
 'expenses',(select coalesce(sum(amount),0)::text from entries where kind='Pengeluaran'),
 'revenue',(select coalesce(sum(amount),0)::text from entries where kind='Pemasukan'));
$$;

revoke insert,update on public.farm_layouts from authenticated;
grant insert(farm_id,name),update(name) on public.farm_layouts to authenticated;

create function public.protect_sale_lines() returns trigger language plpgsql set search_path='' as $$
begin
 if current_user in ('authenticated','anon') then
  if new.order_id is not null then raise exception 'Ubah penjualan melalui pesanan'; end if;
  if tg_op='UPDATE' and old.order_id is not null then raise exception 'Ubah penjualan melalui pesanan'; end if;
 end if;
 return new;
end; $$;
create trigger protect_sales_order before insert or update on public.sales for each row execute function public.protect_sale_lines();
