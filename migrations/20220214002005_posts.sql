-- migrate:down
drop table posts;
drop domain tag;

-- migrate:up
create domain tag as citext check(length(value) between 1 and 64 and value ~ '^[^-, ][^, ]+$');
create table posts (
  post_id text primary key generated always as (id_encode(post_num_id)) stored,
  user_id uuid not null references users,
  post_num_id int generated always as identity (start 1000),
  title text check (length(title) between 1 and 140),
  body text check (length (body) between 1 and 2000),
  tags tag[] not null check(array_length(tags, 1) between 1 and 5),
  search tsvector not null generated always as (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(body, '')), 'B')
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index on posts (user_id);
create index on posts using gin (tags);
create index on posts (created_at desc);
create trigger _100_timestamps
  before insert or update on posts
  for each row
  execute procedure tg__update_timestamps();
