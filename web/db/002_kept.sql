-- A message someone kept: what they typed and the Greek they were happy with.
create table kept (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references "user" ("id") on delete cascade,
  typed text not null check (length(typed) between 1 and 2000),
  greek text not null check (length(greek) between 1 and 4000),
  created_at timestamptz not null default now()
);

create index kept_by_user on kept (user_id, created_at desc);
