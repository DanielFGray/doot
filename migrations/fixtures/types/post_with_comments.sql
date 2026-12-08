drop type if exists post_with_comments cascade;
create type post_with_comments as (
  "postId" text,
  tags tag[],
  title text,
  body text,
  username citext,
  score int,
  "createdAt" timestamptz,
  "updatedAt" timestamptz,
  "currentUserVoted" vote_type,
  saved boolean,
  "commentCount" int,
  comments json
);
