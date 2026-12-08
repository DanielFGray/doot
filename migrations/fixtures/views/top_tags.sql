drop view if exists top_tags cascade;
create or replace view top_tags as
  select
    unnest(tags) as tag,
    count(1) as count
  from posts
  group by tag
  order by count desc;
