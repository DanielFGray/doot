-- migrate:down
drop table posts_votes;
drop table comments_votes;
drop type vote_type;

-- migrate:up
create type vote_type as enum ('down', 'up');
create table comments_votes (
  comment_id uuid not null references posts_comments on delete cascade,
  user_id uuid not null references users,
  vote vote_type not null,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);

create table posts_votes (
  post_id text not null references posts on delete cascade,
  user_id uuid not null references users,
  vote vote_type not null,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
