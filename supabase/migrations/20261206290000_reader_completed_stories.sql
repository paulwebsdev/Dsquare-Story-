create or replace function private.reader_completed_stories_internal(p_limit integer default 50)
returns table(story_id uuid,title text,slug text,cover_image_url text,completed_at timestamptz,chapter_count integer)
language plpgsql stable security definer set search_path=''
as $$
declare v_user uuid:=auth.uid();
begin
 if v_user is null then raise exception 'Sign in to view completed stories.' using errcode='28000'; end if;
 return query
 select s.id,s.title,s.slug,s.cover_image_url,max(rh.completed_at),count(distinct c.id)::integer
 from public.stories s
 join public.chapters c on c.story_id=s.id and c.is_published=true
 left join public.reading_history rh on rh.story_id=s.id and rh.chapter_id=c.id and rh.user_id=v_user and rh.completed_at is not null
 where s.status='published'
 group by s.id,s.title,s.slug,s.cover_image_url
 having count(distinct rh.chapter_id)=count(distinct c.id)
 order by max(rh.completed_at) desc
 limit greatest(1,least(coalesce(p_limit,50),100));
end;
$$;
revoke all on function private.reader_completed_stories_internal(integer) from public,anon;
grant execute on function private.reader_completed_stories_internal(integer) to authenticated;
grant usage on schema private to authenticated;
create or replace function public.get_reader_completed_stories(p_limit integer default 50)
returns table(story_id uuid,title text,slug text,cover_image_url text,completed_at timestamptz,chapter_count integer)
language sql stable security invoker set search_path=''
as $$ select * from private.reader_completed_stories_internal(p_limit); $$;
revoke all on function public.get_reader_completed_stories(integer) from public,anon;
grant execute on function public.get_reader_completed_stories(integer) to authenticated;
