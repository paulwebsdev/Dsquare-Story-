create or replace function public.get_most_loved_stories(p_limit integer default 8)
returns table(
 id uuid,title text,slug text,synopsis text,cover_image_url text,
 completion_status text,author_display_name text,author_username text,likes bigint
)
language sql stable security invoker set search_path=''
as $$
 select s.id,s.title,s.slug,s.synopsis,s.cover_image_url,s.completion_status,
        p.display_name,p.username,count(l.user_id)::bigint
 from public.stories s
 join public.story_likes l on l.story_id=s.id
 left join public.profiles p on p.id=s.author_id
 where s.status='published'
 group by s.id,p.display_name,p.username
 order by count(l.user_id) desc,max(l.created_at) desc,s.published_at desc
 limit greatest(1,least(coalesce(p_limit,8),24));
$$;
grant execute on function public.get_most_loved_stories(integer) to anon,authenticated;
