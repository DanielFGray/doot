-- drop-code drop type comment_info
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
  children json
);
