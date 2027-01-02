create table if not exists admin (
  id int primary key default 1 check (id = 1),
  email text not null,
  password_hash text not null,
  updated_at timestamptz not null default now()
);
create table if not exists session (
  token_hash bytea primary key,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create table if not exists content_draft (
  id int primary key default 1 check (id = 1),
  data jsonb not null,
  revision bigint not null default 1,
  updated_at timestamptz not null default now()
);
create table if not exists content_version (
  id bigserial primary key,
  data jsonb not null,
  published_at timestamptz not null default now()
);
create table if not exists media (
  id bigserial primary key,
  name text not null,
  file text not null unique,
  mime text not null,
  size bigint not null,
  created_at timestamptz not null default now()
);
-- Only for browsers that refuse to keep an identifier: one random salt per day,
-- erased after two days, so that visitor is counted without being recognised.
create table if not exists visit_salt (
  day date primary key,
  salt bytea not null
);
create table if not exists visitor (
  id bigserial primary key,
  key bytea not null unique,
  name text not null default '',
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  visits int not null default 0
);
create index if not exists visitor_last on visitor (last_at desc);
create table if not exists visit (
  id bigserial primary key,
  visitor_id bigint not null references visitor (id) on delete cascade,
  number int not null,
  day date not null,
  started_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  lang text not null default '',
  referrer text not null default '',
  country text not null default '',
  device text not null default '',
  browser text not null default '',
  os text not null default '',
  unique (visitor_id, number)
);
create index if not exists visit_day on visit (day);
create table if not exists event (
  id bigserial primary key,
  at timestamptz not null default now(),
  day date not null,
  visitor_id bigint not null references visitor (id) on delete cascade,
  visit_id bigint not null references visit (id) on delete cascade,
  kind text not null,
  target text not null default '',
  path text not null default ''
);
create index if not exists event_day_kind on event (day, kind);
create index if not exists event_visit on event (visit_id, id);
create index if not exists event_visitor on event (visitor_id, kind);
create table if not exists github_day (
  day date primary key,
  count int not null
);
-- Whose calendar github_day holds, and from which year.
create table if not exists github_account (
  id int primary key default 1 check (id = 1),
  username text not null,
  since int not null
);
-- CVs and letters written in the back office, in the format of Reactive Resume.
create table if not exists resume (
  id bigserial primary key,
  name text not null,
  lang text not null,
  data jsonb not null,
  revision bigint not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
