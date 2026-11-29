create function public.farm_dashboard(target uuid default null) returns jsonb language sql stable security invoker set search_path='' as $$
 with units as (select * from public.agricultural_units where archived_at is null and (target is null or farm_id=target)),
 entries as (
 select kind,amount from public.transactions where archived_at is null and status='Lunas' and (target is null or farm_id=target)
 and date_trunc('month',date::timestamp)=date_trunc('month',now() at time zone 'Asia/Makassar')
 union all select 'Pemasukan',amount from public.sales where archived_at is null and status='Lunas' and (target is null or farm_id=target)
 and date_trunc('month',date::timestamp)=date_trunc('month',now() at time zone 'Asia/Makassar'))
 select jsonb_build_object('farms',(select count(*) from public.farms where archived_at is null),'units',(select count(*) from units),
 'beds',(select count(*) from units where kind='Bedengan'),'area',(select coalesce(sum(length*width),0)::text from units),
 'cycles',(select count(*) from public.planting_cycles where archived_at is null and status not in ('Selesai','Gagal','Direncanakan') and (target is null or farm_id=target)),
 'schedules',(select count(*) from public.schedule_occurrences o join public.schedules s on s.id=o.schedule_id where o.status='Terjadwal' and o.starts_at>=now() and s.archived_at is null and (target is null or o.farm_id=target)),
 'expenses',(select coalesce(sum(amount),0)::text from entries where kind='Pengeluaran'),
 'revenue',(select coalesce(sum(amount),0)::text from entries where kind='Pemasukan'));
$$;
revoke all on function public.farm_dashboard(uuid) from public;
grant execute on function public.farm_dashboard(uuid) to authenticated;

create function public.guard_stock() returns trigger language plpgsql security definer set search_path='' as $$
declare parent uuid; available numeric;
begin
 if tg_op='UPDATE' then
  if new.farm_id<>old.farm_id or
     (to_jsonb(new)->>tg_argv[1]) is distinct from (to_jsonb(old)->>tg_argv[1]) then
    raise exception 'Cannot change stock source';
  end if;
 end if;
 parent=(to_jsonb(new)->>tg_argv[1])::uuid;
 if tg_argv[0]='inventory' then
  perform 1 from public.inventory_items where id=parent and farm_id=new.farm_id for update;
  select coalesce(sum(case when kind='Masuk' then quantity else -quantity end),0) into available
  from public.inventory_movements where item_id=parent and id<>new.id and archived_at is null;
  if new.archived_at is null then available=available+case when new.kind='Masuk' then new.quantity else -new.quantity end; end if;
 else
  select quantity into available from public.harvests where id=parent and farm_id=new.farm_id and archived_at is null for update;
  available=coalesce(available,0)-(select coalesce(sum(quantity),0) from public.sales where harvest_id=parent and id<>new.id and archived_at is null);
  if new.archived_at is null then available=available-new.quantity; end if;
 end if;
 if available<0 then raise exception 'Insufficient stock'; end if;
 return new;
end; $$;
create trigger inventory_stock before insert or update on public.inventory_movements for each row execute function public.guard_stock('inventory','item_id');
create trigger harvest_stock before insert or update on public.sales for each row execute function public.guard_stock('sale','harvest_id');
create function public.guard_harvest_update() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if coalesce((select sum(quantity) from public.sales where harvest_id=old.id and archived_at is null),0) >
 (case when new.archived_at is null then new.quantity else 0 end) then raise exception 'Harvest already sold'; end if;
 return new;
end; $$;
create trigger sold_harvest before update on public.harvests for each row execute function public.guard_harvest_update();

create function public.materialize_schedule(target uuid) returns void language plpgsql security definer set search_path='' as $$
declare s public.schedules%rowtype; anchor timestamp; candidate timestamp; stride integer; i integer; first_i integer; last_i integer; boundary timestamp;
begin
 select * into s from public.schedules where id=target;
 if s.id is null or s.archived_at is not null then return; end if;
 anchor=s.date at time zone 'Asia/Makassar';
 boundary=least(coalesce(s.end_date+time '23:59:59','infinity'::timestamp),greatest(anchor,now() at time zone 'Asia/Makassar')+interval '60 days');
 stride=case s.kind when 'Mingguan' then 7 when 'Interval hari' then coalesce(s.interval_days,1) else 1 end;
 if s.kind='Bulanan' then
 first_i=greatest(0,(extract(year from age((now() at time zone 'Asia/Makassar')-interval '7 days',anchor))*12+extract(month from age((now() at time zone 'Asia/Makassar')-interval '7 days',anchor)))::integer);
 last_i=first_i+4;
 else
 first_i=case when s.kind='Sekali' then 0 else greatest(0,((now() at time zone 'Asia/Makassar')::date-7-anchor::date)/stride) end;
 last_i=case when s.kind='Sekali' then 0 else first_i+70 end;
 end if;
 for i in first_i..last_i loop
  candidate=case when s.kind='Bulanan' then anchor+make_interval(months=>i) else anchor+make_interval(days=>i*stride) end;
  exit when candidate>boundary;
  insert into public.schedule_occurrences(farm_id,schedule_id,starts_at) values(s.farm_id,s.id,candidate at time zone 'Asia/Makassar') on conflict do nothing;
 end loop;
end; $$;
revoke all on function public.materialize_schedule(uuid) from public;
create function public.schedule_changed() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' then delete from public.schedule_occurrences where schedule_id=new.id and starts_at>=now() and status='Terjadwal'; end if;
 perform public.materialize_schedule(new.id);
 return new;
end; $$;
create trigger schedule_materialize after insert or update on public.schedules for each row execute function public.schedule_changed();
create index schedule_due on public.schedule_occurrences(starts_at) where status='Terjadwal';
