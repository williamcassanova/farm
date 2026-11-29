create function public.unit_finances(target uuid) returns jsonb language sql stable security invoker set search_path='' as $$
 with entries as (
  select t.kind,t.amount from public.transactions t
  left join public.planting_cycles c on c.id=t.cycle_id and c.farm_id=t.farm_id
  where t.archived_at is null and t.status='Lunas' and coalesce(t.unit_id,c.unit_id)=target
  union all select 'Pemasukan',s.amount from public.sales s join public.harvests h on h.id=s.harvest_id and h.farm_id=s.farm_id
  where s.archived_at is null and s.status='Lunas' and h.unit_id=target
 )
 select jsonb_build_object(
  'revenue',coalesce(sum(amount) filter(where kind='Pemasukan'),0)::text,
  'expenses',coalesce(sum(amount) filter(where kind='Pengeluaran'),0)::text
 ) from entries;
$$;
revoke all on function public.unit_finances(uuid) from public;
grant execute on function public.unit_finances(uuid) to authenticated;

create function public.check_cycle_unit() returns trigger language plpgsql set search_path='' as $$
begin
 if new.cycle_id is not null and new.unit_id is not null and not exists (
  select 1 from public.planting_cycles c where c.farm_id=new.farm_id and c.id=new.cycle_id and c.unit_id=new.unit_id
 ) then raise exception 'Cycle does not belong to the unit'; end if;
 return new;
end; $$;
do $$
declare child text;
begin
 foreach child in array array['transactions','budgets','harvests','journal_entries'] loop
  execute format('create trigger check_cycle_unit before insert or update on public.%I for each row execute function public.check_cycle_unit()',child);
 end loop;
end; $$;

create function public.keep_farm() returns trigger language plpgsql set search_path='' as $$
begin
 if new.farm_id<>old.farm_id or new.id<>old.id then raise exception 'Cannot change identity or farm'; end if;
 return new;
end; $$;
do $$
declare child text;
begin
 foreach child in array array['agricultural_units','crops','planting_cycles','nursery_trays','greenhouse_records','transactions','budgets','inventory_items','inventory_movements','schedules','harvests','customers','sales','journal_entries','formula_definitions'] loop
  execute format('create trigger keep_farm before update on public.%I for each row execute function public.keep_farm()',child);
 end loop;
end; $$;

grant select,insert,update on public.farms,public.agricultural_units,public.crops,public.planting_cycles,public.nursery_trays,public.greenhouse_records,public.transactions,public.budgets,public.inventory_items,public.inventory_movements,public.schedules,public.harvests,public.customers,public.sales,public.journal_entries,public.formula_definitions to authenticated;
grant select,insert,update,delete on public.farm_members,public.push_subscriptions to authenticated;
revoke update,delete,insert on public.schedule_occurrences from authenticated;
grant select on public.schedule_occurrences to authenticated;
grant update(status) on public.schedule_occurrences to authenticated;
grant select on public.notification_jobs,public.notification_attempts to service_role;
