alter table public.agricultural_units add column rotation numeric not null default 0 check(rotation>=0 and rotation<360);
alter table public.agricultural_units add column map_width numeric check(map_width between 24 and 1200);
alter table public.agricultural_units add column map_height numeric check(map_height between 24 and 1200);

create table public.sale_orders(
 id uuid primary key, farm_id uuid not null references public.farms on delete cascade,
 created_at timestamptz not null default now(), request jsonb not null, unique(farm_id,id)
);
alter table public.sale_orders enable row level security;
create policy order_read on public.sale_orders for select to authenticated using(public.farm_access(farm_id));
grant select on public.sale_orders to authenticated;
alter table public.sales add column order_id uuid, add foreign key(farm_id,order_id) references public.sale_orders(farm_id,id) on delete cascade;
create index sales_order on public.sales(farm_id,order_id);
create function public.create_sale_order(target uuid, order_uuid uuid, label text, buyer uuid, sold_on date, payment text, lines jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare line record; order_inserted uuid; request_data jsonb;
begin
 if not public.farm_access(target,true) then raise exception 'Izin kebun diperlukan'; end if;
 if label is null or length(btrim(label)) not between 1 and 160 or sold_on is null or payment is null or payment not in ('Lunas','Belum lunas')
 or jsonb_typeof(lines) is distinct from 'array' then raise exception 'Data penjualan tidak valid'; end if;
 if jsonb_array_length(lines) not between 1 and 50 then raise exception 'Jumlah baris tidak valid'; end if;
 request_data=jsonb_build_object('label',btrim(label),'buyer',buyer,'sold_on',sold_on,'payment',payment,'lines',lines);
 insert into public.sale_orders(id,farm_id,request) values(order_uuid,target,request_data) on conflict(id) do nothing returning id into order_inserted;
 if order_inserted is null then
  if exists(select 1 from public.sale_orders where id=order_uuid and farm_id=target and request=request_data) then return order_uuid; end if;
  raise exception 'Identitas penjualan sudah digunakan';
 end if;
 perform h.id from public.harvests h where h.farm_id=target and h.id in
 (select x.harvest_id from jsonb_to_recordset(lines) x(harvest_id uuid))
 order by h.id for update;
 for line in select * from jsonb_to_recordset(lines) x(harvest_id uuid, quantity numeric, unit_price numeric)
 loop
  if line.quantity is null or line.quantity<=0 or line.quantity>1000000000 or line.unit_price is null or line.unit_price<0
   or line.unit_price<>trunc(line.unit_price) or line.quantity*line.unit_price>9007199254740991
   or line.quantity*line.unit_price<>trunc(line.quantity*line.unit_price) then raise exception 'Jumlah atau harga tidak valid'; end if;
  insert into public.sales(farm_id,order_id,name,harvest_id,customer_id,quantity,amount,date,status)
  values(target,order_inserted,btrim(label),line.harvest_id,buyer,line.quantity,(line.quantity*line.unit_price)::bigint,sold_on,payment);
 end loop;
 return order_inserted;
end; $$;
revoke all on function public.create_sale_order(uuid,uuid,text,uuid,date,text,jsonb) from public;
grant execute on function public.create_sale_order(uuid,uuid,text,uuid,date,text,jsonb) to authenticated;

create view public.harvest_balances with (security_invoker=true) as
select h.id,h.farm_id,h.name,h.measure,h.quantity-coalesce(sum(s.quantity) filter(where s.archived_at is null),0) as available
from public.harvests h left join public.sales s on s.farm_id=h.farm_id and s.harvest_id=h.id
where h.archived_at is null group by h.id;
grant select on public.harvest_balances to authenticated;

alter table public.schedule_occurrences add column moved_to timestamptz, add column snoozed_until timestamptz,
 add column reminder_revision integer not null default 0, add column custom_title text check(length(custom_title) between 1 and 160), add column updated_at timestamptz not null default clock_timestamp(),
 add column effective_at timestamptz generated always as (coalesce(moved_to,starts_at)) stored;
create index occurrence_calendar on public.schedule_occurrences(farm_id,effective_at);
create trigger touch_occurrence before update on public.schedule_occurrences for each row execute function public.touch_updated_at();
create or replace function public.schedule_changed() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' then
  delete from public.schedule_occurrences where schedule_id=new.id and starts_at>=now() and status='Terjadwal'
   and moved_to is null and custom_title is null and snoozed_until is null;
 end if;
 perform public.materialize_schedule(new.id);
 return new;
end; $$;
create function public.edit_occurrence(target uuid, version timestamptz, action text, at_time timestamptz default null, label text default null)
returns public.schedule_occurrences language plpgsql security definer set search_path='' as $$
declare item public.schedule_occurrences;
begin
 select o.* into item from public.schedule_occurrences o join public.schedules s on s.id=o.schedule_id
 where o.id=target and s.archived_at is null for update of o;
 if item.id is null or not public.farm_access(item.farm_id,true) then return null; end if;
 if item.updated_at is distinct from version then return null; end if;
 if action='snooze' and (item.status<>'Terjadwal' or at_time is null or at_time<=now() or at_time>now()+interval '30 days') then raise exception 'Waktu tunda tidak valid'; end if;
 if action='move' and (item.status<>'Terjadwal' or at_time is null) then raise exception 'Waktu pengganti wajib diisi'; end if;
 if action not in ('move','snooze','rename','restore','complete','skip') or action is null then raise exception 'Aksi tidak valid'; end if;
 if action in ('complete','skip') and item.status<>'Terjadwal' then return null; end if;
 update public.schedule_occurrences set
 moved_to=case when action='move' then at_time when action='restore' then null else moved_to end,
 snoozed_until=case when action='snooze' then at_time when action in ('move','restore') then null else snoozed_until end,
 custom_title=case when action='rename' then nullif(btrim(label),'') when action='restore' then null else custom_title end,
 reminder_revision=reminder_revision+case when action in ('move','snooze','restore') then 1 else 0 end,
 status=case action when 'complete' then 'Selesai' when 'skip' then 'Dilewati' when 'restore' then 'Terjadwal' else status end
 where id=target returning * into item;
 return item;
end; $$;
revoke all on function public.edit_occurrence(uuid,timestamptz,text,timestamptz,text) from public;
grant execute on function public.edit_occurrence(uuid,timestamptz,text,timestamptz,text) to authenticated;

alter table public.push_subscriptions add column reminders_enabled boolean not null default true;
alter table public.notification_jobs drop constraint notification_jobs_subscription_id_occurrence_id_key,
 add column revision integer not null default 0, add constraint notification_job_revision unique(subscription_id,occurrence_id,revision);
revoke update(status) on public.schedule_occurrences from authenticated;
revoke update on public.schedule_occurrences from authenticated;

create or replace function public.claim_push_jobs() returns table(job_id uuid,subscription_id uuid,occurrence_id uuid,attempt int,endpoint text,p256dh text,auth_key text,title text)
language plpgsql security definer set search_path='' as $$
begin
 update public.notification_jobs j set state='failed' from public.schedule_occurrences o where j.occurrence_id=o.id and j.revision<>o.reminder_revision and j.state in ('queued','leased');
 update public.notification_jobs set state='failed' where state='leased' and attempts>=5 and next_at<=now();
 insert into public.notification_jobs(subscription_id,occurrence_id,due_at,next_at,revision)
 select d.id,o.id, due.value,due.value,o.reminder_revision
 from public.schedule_occurrences o join public.schedules s on s.id=o.schedule_id
 join public.farms f on f.id=s.farm_id
 join public.push_subscriptions d on (d.user_id=f.owner_id or exists(select 1 from public.farm_members m where m.farm_id=f.id and m.user_id=d.user_id))
 cross join lateral (select coalesce(o.snoozed_until,o.effective_at-make_interval(mins=>s.reminder)) as value) due
 where o.status='Terjadwal' and s.archived_at is null and f.archived_at is null and d.reminders_enabled and (s.reminder is not null or o.snoozed_until is not null)
 and due.value between now()-interval '1 day' and now() and greatest(o.effective_at,coalesce(o.snoozed_until,o.effective_at))>=now()-interval '1 hour'
 on conflict on constraint notification_job_revision do nothing;
 return query
 with picked as (
  select j.id from public.notification_jobs j join public.schedule_occurrences o on o.id=j.occurrence_id
  join public.schedules s on s.id=o.schedule_id join public.farms f on f.id=s.farm_id
  join public.push_subscriptions d on d.id=j.subscription_id
  where j.state in ('queued','leased') and j.next_at<=now() and d.reminders_enabled and j.revision=o.reminder_revision and j.attempts<5 and o.status='Terjadwal'
  and s.archived_at is null and f.archived_at is null and (d.user_id=f.owner_id or exists(select 1 from public.farm_members m where m.farm_id=f.id and m.user_id=d.user_id))
  order by j.next_at limit 25 for update of j skip locked
 ), leased as (
  update public.notification_jobs j set attempts=j.attempts+1,state='leased',next_at=now()+interval '5 minutes'
  from picked p where j.id=p.id returning j.*
 )
 select j.id,j.subscription_id,j.occurrence_id,j.attempts,d.endpoint,d.p256dh,d.auth_key,coalesce(o.custom_title,s.name)
 from leased j join public.push_subscriptions d on d.id=j.subscription_id
 join public.schedule_occurrences o on o.id=j.occurrence_id join public.schedules s on s.id=o.schedule_id;
end; $$;
