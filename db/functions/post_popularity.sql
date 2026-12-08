-- drop-code drop function post_popularity
create or replace function post_popularity(
  score bigint,
  created_at timestamptz,
  comments int default 0
) returns float as $$
  -- https://medium.com/hacking-and-gonzo/how-hacker-news-ranking-algorithm-works-1d9b0cf2c08d
  select
    (1.2 * comments + score + 1) /
    pow((extract(epoch from (now() - created_at)) / 3600) + 2, 1.8)
$$ language sql stable;
