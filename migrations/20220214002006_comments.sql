-- migrate:down
drop table posts_comments;

-- migrate:up
create table posts_comments (
  comment_id uuid primary key default gen_random_uuid(),
  post_id text not null references posts on delete cascade,
  user_id uuid references users on delete set null,
  parent_id uuid references posts_comments on delete cascade,
  body text not null,
  search tsvector not null generated always as (to_tsvector('english', body)) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index on posts_comments (post_id);
create index on posts_comments (user_id);
create index on posts_comments (parent_id);
create index on posts_comments (created_at desc);

create trigger _100_timestamps
  before insert or update on posts_comments
  for each row
  execute procedure tg__update_timestamps();
