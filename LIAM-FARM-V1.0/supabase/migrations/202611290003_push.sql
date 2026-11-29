create table public.push_subscriptions (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade default auth.uid(),
 endpoint text not null unique, p256dh text not null, auth_key text not null, created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
create policy own_devices on public.push_subscriptions for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create table public.notification_jobs(
 id uuid primary key default gen_random_uuid(), subscription_id uuid not null references public.push_subscriptions on delete cascade,
 occurrence_id uuid not null references public.schedule_occurrences on delete cascade, due_at timestamptz not null,
 next_at timestamptz not null, attempts int not null default 0, state text not null default 'queued',
 unique(subscription_id,occurrence_id)
);
alter table public.notification_jobs enable row level security;
create table public.notification_attempts(
 id uuid primary key default gen_random_uuid(), job_id uuid not null references public.notification_jobs on delete cascade,
 attempt int not null, outcome text not null, delivery_at timestamptz not null default now(), unique(job_id,attempt)
);
alter table public.notification_attempts enable row level security;
create index push_due_idx on public.notification_jobs(next_at) where state in ('queued','leased');
create function public.refresh_schedules() returns void language plpgsql security definer set search_path='' as $$
declare item uuid;
begin
 for item in select id from public.schedules where archived_at is null and kind<>'Sekali'
 and (end_date is null or end_date>=(now() at time zone 'Asia/Makassar')::date)
 loop perform public.materialize_schedule(item); end loop;
end; $$;
create function public.claim_push_jobs() returns table(job_id uuid,subscription_id uuid,occurrence_id uuid,attempt int,endpoint text,p256dh text,auth_key text,title text)
language plpgsql security definer set search_path='' as $$
begin
 update public.notification_jobs set state='failed' where state='leased' and attempts>=5 and next_at<=now();
 insert into public.notification_jobs(subscription_id,occurrence_id,due_at,next_at)
 select d.id,o.id, due.value,due.value
 from public.schedule_occurrences o join public.schedules s on s.id=o.schedule_id
 join public.farms f on f.id=s.farm_id
 join public.push_subscriptions d on (d.user_id=f.owner_id or exists(select 1 from public.farm_members m where m.farm_id=f.id and m.user_id=d.user_id))
 cross join lateral (select o.starts_at-make_interval(mins=>s.reminder) as value) due
 where o.status='Terjadwal' and s.archived_at is null and f.archived_at is null and s.reminder is not null
 and due.value between now()-interval '1 day' and now() and o.starts_at>=now()-interval '1 hour'
 on conflict on constraint notification_jobs_subscription_id_occurrence_id_key do nothing;
 return query
 with picked as (
  select j.id from public.notification_jobs j join public.schedule_occurrences o on o.id=j.occurrence_id
  join public.schedules s on s.id=o.schedule_id join public.farms f on f.id=s.farm_id
  join public.push_subscriptions d on d.id=j.subscription_id
  where j.state in ('queued','leased') and j.next_at<=now() and j.attempts<5 and o.status='Terjadwal'
  and s.archived_at is null and f.archived_at is null and (d.user_id=f.owner_id or exists(select 1 from public.farm_members m where m.farm_id=f.id and m.user_id=d.user_id))
  order by j.next_at limit 25 for update of j skip locked
 ), leased as (
  update public.notification_jobs j set attempts=j.attempts+1,state='leased',next_at=now()+interval '5 minutes'
  from picked p where j.id=p.id returning j.*
 )
 select j.id,j.subscription_id,j.occurrence_id,j.attempts,d.endpoint,d.p256dh,d.auth_key,s.name
 from leased j join public.push_subscriptions d on d.id=j.subscription_id
 join public.schedule_occurrences o on o.id=j.occurrence_id join public.schedules s on s.id=o.schedule_id;
end; $$;
create function public.finish_push_job(target uuid, seq int, outcome text) returns void language plpgsql security definer set search_path='' as $$
declare device uuid;
begin
 update public.notification_jobs set state=case when outcome='delivered' then 'delivered' when outcome='expired' or seq>=5 then 'failed' else 'queued' end,
 next_at=now()+make_interval(mins=>power(2,seq)::int)
 where id=target and state='leased' and attempts=seq returning subscription_id into device;
 if device is null then return; end if;
 insert into public.notification_attempts(job_id,attempt,outcome) values(target,seq,outcome);
 if outcome='expired' then delete from public.push_subscriptions where id=device; end if;
end; $$;
revoke all on function public.refresh_schedules(),public.claim_push_jobs(),public.finish_push_job(uuid,int,text) from public;
grant execute on function public.refresh_schedules(),public.claim_push_jobs(),public.finish_push_job(uuid,int,text) to service_role;
create table public.push_test_limits(user_id uuid primary key references auth.users on delete cascade,last_sent timestamptz not null default now());
alter table public.push_test_limits enable row level security;
create function public.reserve_push_test() returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then return false; end if;
 insert into public.push_test_limits(user_id) values(auth.uid()) on conflict(user_id) do update set last_sent=now()
 where public.push_test_limits.last_sent < now()-interval '1 minute';
 return found;
end; $$;
revoke all on function public.reserve_push_test() from public;
grant execute on function public.reserve_push_test() to authenticated;
