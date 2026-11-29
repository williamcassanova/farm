insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('liam-private','liam-private',false,10485760,array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

create function public.attachment_access(object_key text, write_access boolean)
returns boolean language plpgsql stable security definer set search_path='' as $$
declare parts text[]; record_farm uuid; table_name text; present boolean;
begin
 parts=string_to_array(object_key,'/');
 if cardinality(parts)<>4 or parts[1]!~'^[0-9a-f-]{36}$' or parts[3]!~'^[0-9a-f-]{36}$'
 or parts[4]!~'^[0-9a-f-]{36}-[A-Za-z0-9_-]{1,70}\.(jpg|png|webp|pdf)$' then return false; end if;
 if parts[1]!~'^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' or parts[3]!~'^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then return false; end if;
 record_farm=parts[1]::uuid;
 if not public.farm_access(record_farm,write_access) then return false; end if;
 table_name=parts[2];
 if table_name not in ('agricultural_units','journal_entries','transactions','harvests','planting_cycles','greenhouse_records','nursery_trays','schedules','sales') then return false; end if;
 execute format('select exists(select 1 from public.%I where id=$1 and farm_id=$2)',table_name)
 into present using parts[3]::uuid, record_farm;
 return present;
end; $$;
revoke all on function public.attachment_access(text,boolean) from public;
grant execute on function public.attachment_access(text,boolean) to authenticated;
create policy liam_attachment_read on storage.objects for select to authenticated
using(bucket_id='liam-private' and public.attachment_access(name,false));
create policy liam_attachment_insert on storage.objects for insert to authenticated
with check(bucket_id='liam-private' and public.attachment_access(name,true));
create policy liam_attachment_delete on storage.objects for delete to authenticated
using(bucket_id='liam-private' and public.attachment_access(name,true));
