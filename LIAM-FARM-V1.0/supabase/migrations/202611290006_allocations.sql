create table public.transaction_allocations(
 id uuid primary key default gen_random_uuid(), farm_id uuid not null references public.farms on delete cascade,
 transaction_id uuid not null, unit_id uuid not null, amount bigint not null check(amount>=0),
 method text not null check(method in ('equal','area','population','usage','percent','amount')),
 created_at timestamptz not null default now(), unique(transaction_id,unit_id),
 foreign key(farm_id,transaction_id) references public.transactions(farm_id,id) on delete cascade,
 foreign key(farm_id,unit_id) references public.agricultural_units(farm_id,id)
);
alter table public.transaction_allocations enable row level security;
create policy read_allocations on public.transaction_allocations for select to authenticated using(public.farm_access(farm_id));
grant select on public.transaction_allocations to authenticated;

create function public.allocate_expense(target uuid, allocation_method text, weights jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare source public.transactions%rowtype; complete bigint;
begin
 select * into source from public.transactions where id=target and archived_at is null for update;
 if source.id is null or not public.farm_access(source.farm_id,true) or source.kind<>'Pengeluaran' or source.unit_id is not null or source.cycle_id is not null then
  raise exception 'Expense unavailable for allocation';
 end if;
 if allocation_method not in ('equal','area','population','usage','percent','amount') or allocation_method is null or jsonb_typeof(weights) is distinct from 'object' then raise exception 'Invalid allocation'; end if;
 if (select count(*) from jsonb_each(weights)) not between 1 and 1000 then raise exception 'Invalid number of units'; end if;
 if exists(select 1 from jsonb_each_text(weights) w left join public.agricultural_units u
    on u.id=w.key::uuid and u.farm_id=source.farm_id and u.archived_at is null
    where u.id is null or w.value is null or w.value !~ '^[0-9]{1,16}(\.[0-9]{1,8})?$') then raise exception 'Invalid unit or weight'; end if;
 if allocation_method='percent' and (select sum(value::numeric) from jsonb_each_text(weights))<>100 then raise exception 'Percent must sum to 100'; end if;
 if allocation_method='amount' and ((select sum(value::numeric) from jsonb_each_text(weights))<>source.amount or exists(select 1 from jsonb_each_text(weights) where value::numeric<>trunc(value::numeric))) then
  raise exception 'Amount must equal expense';
 end if;
 delete from public.transaction_allocations where transaction_id=target;
 with basis as (
  select u.id,case allocation_method when 'equal' then 1 when 'area' then u.length*u.width
    when 'population' then coalesce((select sum(population) from public.planting_cycles c where c.unit_id=u.id and c.archived_at is null and c.status not in ('Selesai','Gagal')),0)
    else w.value::numeric end as weight
  from jsonb_each_text(weights) w join public.agricultural_units u on u.id=w.key::uuid
 ), proportions as (
  select id,case when allocation_method='amount' then weight else source.amount::numeric*weight/nullif(sum(weight) over(),0) end as ideal from basis
 ), ranked as (
  select id,trunc(ideal) as base,row_number() over(order by ideal-trunc(ideal) desc,id) as rank,source.amount-sum(trunc(ideal)) over() as remainder
  from proportions where ideal is not null
 )
 insert into public.transaction_allocations(farm_id,transaction_id,unit_id,amount,method)
 select source.farm_id,target,id,(base+case when rank<=remainder then 1 else 0 end)::bigint,allocation_method from ranked;
 select coalesce(sum(amount),0) into complete from public.transaction_allocations where transaction_id=target;
 if not found or complete<>source.amount or not exists(select 1 from public.transaction_allocations where transaction_id=target) then raise exception 'Allocation total does not match expense'; end if;
end; $$;
revoke all on function public.allocate_expense(uuid,text,jsonb) from public;
grant execute on function public.allocate_expense(uuid,text,jsonb) to authenticated;

create function public.keep_allocated_expense() returns trigger language plpgsql set search_path='' as $$
begin
 if (new.amount,new.kind,new.unit_id,new.cycle_id) is distinct from (old.amount,old.kind,old.unit_id,old.cycle_id) and exists
 (select 1 from public.transaction_allocations where transaction_id=old.id) then raise exception 'Clear allocation before changing expense'; end if;
 return new;
end; $$;
create trigger keep_allocated_expense before update on public.transactions for each row execute function public.keep_allocated_expense();
create function public.clear_expense_allocation(target uuid) returns void language plpgsql security definer set search_path='' as $$
declare farm uuid;
begin
 select farm_id into farm from public.transactions where id=target for update;
 if farm is null or not public.farm_access(farm,true) then raise exception 'Expense unavailable'; end if;
 delete from public.transaction_allocations where transaction_id=target;
end; $$;
revoke all on function public.clear_expense_allocation(uuid) from public;
grant execute on function public.clear_expense_allocation(uuid) to authenticated;

create or replace function public.unit_finances(target uuid) returns jsonb language sql stable security invoker set search_path='' as $$
 with entries as (
  select t.kind,t.amount from public.transactions t left join public.planting_cycles c on c.id=t.cycle_id and c.farm_id=t.farm_id
  where t.archived_at is null and t.status='Lunas' and coalesce(t.unit_id,c.unit_id)=target
  union all select 'Pengeluaran',a.amount from public.transaction_allocations a join public.transactions t on t.id=a.transaction_id
  where t.archived_at is null and t.status='Lunas' and a.unit_id=target
  union all select 'Pemasukan',s.amount from public.sales s join public.harvests h on h.id=s.harvest_id and h.farm_id=s.farm_id
  where s.archived_at is null and s.status='Lunas' and h.unit_id=target
 )
 select jsonb_build_object(
  'revenue',coalesce(sum(amount) filter(where kind='Pemasukan'),0)::text,
  'expenses',coalesce(sum(amount) filter(where kind='Pengeluaran'),0)::text
 ) from entries;
$$;
