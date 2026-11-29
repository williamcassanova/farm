create table public.seedling_transfers(
 id uuid primary key default gen_random_uuid(), farm_id uuid not null references public.farms on delete cascade,
 tray_id uuid not null, cycle_id uuid not null, quantity integer not null check(quantity>0),
 created_by uuid references auth.users on delete set null, created_at timestamptz not null default now(),
 foreign key(farm_id,tray_id) references public.nursery_trays(farm_id,id),
 foreign key(farm_id,cycle_id) references public.planting_cycles(farm_id,id)
);
alter table public.seedling_transfers enable row level security;
create policy read_transfers on public.seedling_transfers for select to authenticated using(public.farm_access(farm_id));
grant select on public.seedling_transfers to authenticated;
create function public.transfer_seedlings(tray uuid,target_cycle uuid,quantity integer,mutation_id uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare source public.nursery_trays%rowtype; picked text[]; item text;
begin
 if quantity is null or quantity<1 or quantity>10000 or mutation_id is null then raise exception 'Invalid quantity'; end if;
 select * into source from public.nursery_trays where id=tray and archived_at is null for update;
 if source.id is null or not public.farm_access(source.farm_id,true) then raise exception 'Transfer not authorized'; end if;
 if exists(select 1 from public.seedling_transfers t where t.id=mutation_id and t.tray_id=tray and t.cycle_id=target_cycle and t.quantity=transfer_seedlings.quantity) then return mutation_id; end if;
 select array_agg(cell.key) into picked from
  (select key from jsonb_each_text(source.cells) where value='Bibit sehat' and key~'^\d{1,5}$'
   and key::int<source.capacity order by key::int limit quantity) cell;
 if coalesce(cardinality(picked),0)<quantity then raise exception 'Not enough healthy seedlings'; end if;
 update public.planting_cycles set population=population+quantity where id=target_cycle and farm_id=source.farm_id and archived_at is null;
 if not found then raise exception 'Cycle unavailable'; end if;
 foreach item in array picked loop source.cells=jsonb_set(source.cells,array[item],'"Dipindah tanam"'); end loop;
 update public.nursery_trays set cells=source.cells where id=tray;
 insert into public.seedling_transfers(id,farm_id,tray_id,cycle_id,quantity,created_by) values(mutation_id,source.farm_id,tray,target_cycle,quantity,auth.uid());
 return mutation_id;
end; $$;
revoke all on function public.transfer_seedlings(uuid,uuid,int,uuid) from public;
grant execute on function public.transfer_seedlings(uuid,uuid,int,uuid) to authenticated;
