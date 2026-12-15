create table public.desk_grants (
 owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
 recipient uuid not null references auth.users(id) on delete cascade,
 semester smallint not null check (semester between 1 and 8),
 primary key(owner,recipient,semester), check(owner<>recipient)
);
alter table public.desk_grants enable row level security;
revoke all on public.desk_grants from public, anon, authenticated;
grant select,insert,delete on public.desk_grants to authenticated;
create policy desk_read_grants on public.desk_grants for select to authenticated
 using (owner=auth.uid() or recipient=auth.uid());
create policy desk_grant on public.desk_grants for insert to authenticated with check(owner=auth.uid());
create policy desk_revoke on public.desk_grants for delete to authenticated using(owner=auth.uid());
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('desk-private','desk-private',false,52428800,array['application/pdf','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
create policy desk_download on storage.objects for select to authenticated using (
 bucket_id='desk-private' and ((storage.foldername(name))[1]=auth.uid()::text or exists(
 select 1 from public.desk_grants g where g.recipient=auth.uid() and g.owner::text=(storage.foldername(name))[1]
 and g.semester::text=(storage.foldername(name))[2])));
create policy desk_publish on storage.objects for insert to authenticated with check (
 bucket_id='desk-private' and (storage.foldername(name))[1]=auth.uid()::text and name ~* '^[0-9a-f-]+/[1-8]/[^/]+\.(xlsx|pdf)$');
create policy desk_remove on storage.objects for delete to authenticated using (
 bucket_id='desk-private' and (storage.foldername(name))[1]=auth.uid()::text);
