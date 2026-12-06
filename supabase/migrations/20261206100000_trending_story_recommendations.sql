create or replace function public.get_trending_stories(p_limit integer default 8)
returns table(
 id uuid,title text,slug text,synopsis text,cover_image_url text,
 completion_status text,published_at timestamptz,
 author_username text,author_display_name text,author_avatar_url text,
 trending_score numeric
)
language sql
stable
security definer
set search_path=''
as $$
 with published as (
  select s.id,s.title,s.slug,s.synopsis,s.cover_image_url,s.completion_status,s.published_at,s.author_id
  from public.stories s
  where s.status='published'
 ),
 recent_views as (
  select v.story_id,count(distinct v.viewer_id)::numeric as reads
  from public.story_views v
  join published s on s.id=v.story_id
  where v.created_at >= now()-interval '7 days'
    and v.viewer_id is not null and v.viewer_id<>s.author_id
  group by v.story_id
 ),
 recent_likes as (
  select l.story_id,count(*)::numeric as likes
  from public.story_likes l
  join published s on s.id=l.story_id
  where l.created_at >= now()-interval '7 days' and l.user_id<>s.author_id
  group by l.story_id
 ),
 recent_comments as (
  select c.story_id,count(*)::numeric as comments
  from public.comments c
  join published s on s.id=c.story_id
  where c.created_at >= now()-interval '7 days'
    and c.status='visible' and c.author_id<>s.author_id
  group by c.story_id
 ),
 scored as (
  select s.*,
   coalesce(v.reads,0) as reads,
   coalesce(l.likes,0) as likes,
   coalesce(c.comments,0) as comments,
   (
    (coalesce(v.reads,0) + coalesce(l.likes,0)*4 + coalesce(c.comments,0)*6)
    * exp(-greatest(0,extract(epoch from (now()-coalesce(s.published_at,now())))/3600)/336.0)
    + case when s.published_at >= now()-interval '14 days'
      then 12.0/(1+greatest(0,extract(epoch from (now()-s.published_at))/86400))
      else 0 end
   )::numeric as score
  from published s
  left join recent_views v on v.story_id=s.id
  left join recent_likes l on l.story_id=s.id
  left join recent_comments c on c.story_id=s.id
 )
 select s.id,s.title,s.slug,s.synopsis,s.cover_image_url,s.completion_status,s.published_at,
        p.username,p.display_name,p.avatar_url,s.score
 from scored s
 left join public.profiles p on p.id=s.author_id
 order by s.score desc,s.published_at desc nulls last
 limit greatest(1,least(coalesce(p_limit,8),24));
$$;
revoke all on function public.get_trending_stories(integer) from public;
grant execute on function public.get_trending_stories(integer) to anon,authenticated;
create index if not exists story_views_created_story_viewer_idx on public.story_views(created_at desc,story_id,viewer_id);
create index if not exists story_likes_created_story_user_idx on public.story_likes(created_at desc,story_id,user_id);
create index if not exists comments_visible_created_story_idx on public.comments(created_at desc,story_id) where status='visible';