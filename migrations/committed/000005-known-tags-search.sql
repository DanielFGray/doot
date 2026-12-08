--! Previous: sha1:ed91a7fcb85b515afd6feed8c47e57d628b3fe73
--! Hash: sha1:497a2596abdeb928e8c2da02385587aba94bd354
--! Message: known-tags-search

--! split: 1-current.sql
-- Every tag that has been on a post, so a prefix search does not scan posts.
create table if not exists known_tags (
  tag tag primary key
);
create index if not exists known_tags_prefix on known_tags (lower(tag::text) text_pattern_ops);

insert into known_tags (tag)
  select distinct unnest(tags) from posts
  on conflict do nothing;

--! Included functions/tg__posts_known_tags.sql
-- Keeps known_tags in step with posts.tags. Tags are only added: a tag nobody uses any more
-- stays here and search_tags leaves it out.
create or replace function tg__posts_known_tags() returns trigger as $$
begin
  insert into known_tags (tag)
    select unnest(new.tags)
    on conflict do nothing;
  return new;
end;
$$ language plpgsql volatile;
--! EndIncluded functions/tg__posts_known_tags.sql

drop trigger if exists _200_known_tags on posts;
create trigger _200_known_tags
  after insert or update of tags on posts
  for each row
  execute procedure tg__posts_known_tags();

--! Included functions/search_tags.sql
-- Tags starting with `prefix` (case-insensitive; the empty prefix matches all), most used
-- first. Candidates come from the `known_tags_prefix` index; each one's post count comes from
-- the GIN index on posts.tags, so the cost follows the matches, not the posts table.
-- A tag whose posts were all deleted or retagged has no row in the result.
create or replace function search_tags(
  prefix text default '',
  max_results int default 10
) returns table (tag text, count bigint) as $$
  select
    k.tag::text,
    count(*) as count
  from known_tags k
  join posts p on p.tags @> array[k.tag]
  -- '!' escapes the wildcards in the prefix; a backslash would trip graphile-migrate's parser.
  where lower(k.tag::text) like
    replace(replace(replace(lower(search_tags.prefix), '!', '!!'), '%', '!%'), '_', '!_') || '%'
    escape '!'
  group by k.tag
  order by count desc, k.tag
  limit search_tags.max_results
$$ language sql stable;
--! EndIncluded functions/search_tags.sql
