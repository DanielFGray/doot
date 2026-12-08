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
