do $$
declare
  retired_slug text := 'watch' || 'list-started';
  retired_table text := 'watch' || 'list_items';
begin
  delete from public.user_achievements
  where achievement_id in (
    select id
    from public.achievements
    where slug = retired_slug
  );

  delete from public.achievements
  where slug = retired_slug;

  execute format('drop table if exists public.%I', retired_table);
end;
$$;

update public.achievements
set display_order = case slug
  when 'challenge-accepted' then 4
  when 'challenge-trader' then 5
  when 'above-water' then 6
  else display_order
end
where slug in ('challenge-accepted', 'challenge-trader', 'above-water');
