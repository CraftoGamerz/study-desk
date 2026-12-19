begin;
create table public.desk_class (
 id integer primary key check (id=1),
 revision integer not null default 0,
 document jsonb not null
);
insert into public.desk_class(id,document) values(1,'{"resources":[],"policy":{},"profiles":{}}');
create table public.desk_checkins (
 id text primary key, seen timestamptz not null default now(),
 applied integer not null, status text not null
);
alter table public.desk_class enable row level security;
alter table public.desk_checkins enable row level security;
revoke all on public.desk_class,public.desk_checkins from public,anon,authenticated;
grant select,update on public.desk_class to service_role;
grant select,insert,update on public.desk_checkins to service_role;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('desk-class','desk-class',false,52428800,array['application/pdf','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
commit;
