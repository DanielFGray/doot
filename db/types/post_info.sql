-- drop-code drop type post_info
create type post_info as (
  "postId" text,
  title text,
  body text,
  username citext,
  tags tag[],
  score int,
  "commentCount" int,
  "createdAt" timestamptz,
  "updatedAt" timestamptz,
  popularity float,
  "currentUserVoted" vote_type
);
