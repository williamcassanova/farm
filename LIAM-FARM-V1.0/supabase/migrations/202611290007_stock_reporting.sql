create view public.inventory_balances with (security_invoker=true) as
select i.id,i.farm_id,i.name,i.measure,i.minimum,
 coalesce(sum(case when m.kind='Masuk' then m.quantity else -m.quantity end),0) as balance
from public.inventory_items i
left join public.inventory_movements m on m.item_id=i.id and m.farm_id=i.farm_id and m.archived_at is null
where i.archived_at is null group by i.id;
grant select on public.inventory_balances to authenticated;

create function public.inventory_alerts(target uuid) returns integer language sql stable security invoker set search_path='' as $$
 select count(*)::integer from public.inventory_balances where farm_id=target and balance<=minimum;
$$;
revoke all on function public.inventory_alerts(uuid) from public;
grant execute on function public.inventory_alerts(uuid) to authenticated;

create function public.keep_cycle_origin() returns trigger language plpgsql set search_path='' as $$
begin
 if new.unit_id<>old.unit_id and (
 exists(select 1 from public.harvests where cycle_id=old.id) or
 exists(select 1 from public.transactions where cycle_id=old.id) or
 exists(select 1 from public.seedling_transfers where cycle_id=old.id)
 ) then raise exception 'Cannot change origin of recorded activity'; end if;
 return new;
end; $$;
create trigger keep_cycle_origin before update on public.planting_cycles for each row execute function public.keep_cycle_origin();
