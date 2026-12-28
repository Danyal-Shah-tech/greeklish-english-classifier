-- Someone's own spellings: what they type, in small letters, and what it should become.
create table own_word (
  user_id text not null references "user" ("id") on delete cascade,
  typed text not null check (length(typed) between 1 and 40),
  written text not null check (length(written) between 1 and 60),
  changed_at timestamptz not null default now(),
  primary key (user_id, typed)
);
