drop type if exists comment_info cascade;
create type comment_info as (
  "commentId" uuid,
  "postId" text,
  body text,
  username citext,
  score int,
  depth int,
  "createdAt" timestamptz,
  "updatedAt" timestamptz,
  popularity float,
  "currentUserVoted" vote_type,
  saved boolean,
  children json
);
