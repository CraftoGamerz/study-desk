insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('desk-masters','desk-masters',false,52428800,array['application/pdf','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
create index desk_grants_recipient_idx on public.desk_grants(recipient,semester);
