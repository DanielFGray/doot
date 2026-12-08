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
