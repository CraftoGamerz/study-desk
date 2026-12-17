create table public.desk_coursework (
 id uuid primary key default gen_random_uuid(),
 author text not null,
 routine text not null, subject text not null, label text not null,
 title text not null, kind text not null check(kind in ('Theory','Lab')),
 due text not null default '', link text not null default '',
 version integer not null default 1, updated timestamptz not null default now()
);
alter table public.desk_coursework enable row level security;
revoke all on public.desk_coursework from public,anon,authenticated;
grant select,insert,update,delete on public.desk_coursework to service_role;
