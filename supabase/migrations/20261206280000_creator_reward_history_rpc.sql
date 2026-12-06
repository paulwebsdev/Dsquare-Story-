create or replace function private.creator_reward_history_internal(p_limit integer default 100)
returns table(
 id uuid,
 source_type text,
 story_title text,
 chapter_title text,
 gross_coins bigint,
 creator_coins bigint,
 platform_fee_coins bigint,
 message text,
 created_at timestamptz
)
language plpgsql stable security definer set search_path=''
as $$
declare v_user uuid:=auth.uid();
begin
 if v_user is null then raise exception 'Sign in to view creator rewards.' using errcode='28000'; end if;
 return query
 with rewards as (
  select g.id,'reader_gift'::text as source_type,s.title as story_title,null::text as chapter_title,
         g.amount_coins as gross_coins,g.creator_coins,g.platform_fee_coins,g.message,g.created_at
  from public.creator_gifts g
  left join public.stories s on s.id=g.story_id
  where g.creator_id=v_user
  union all
  select u.id,'premium_chapter_sale'::text,s.title as story_title,c.title as chapter_title,
         u.coins_paid as gross_coins,u.creator_coins,u.platform_fee_coins,null::text as message,u.created_at
  from public.premium_chapter_unlocks u
  join public.chapters c on c.id=u.chapter_id
  join public.stories s on s.id=c.story_id
  where s.author_id=v_user
 )
 select r.id,r.source_type,r.story_title,r.chapter_title,r.gross_coins,r.creator_coins,
        r.platform_fee_coins,r.message,r.created_at
 from rewards r order by r.created_at desc limit greatest(1,least(coalesce(p_limit,100),200));
end;
$$;
revoke all on function private.creator_reward_history_internal(integer) from public,anon;
grant execute on function private.creator_reward_history_internal(integer) to authenticated;
grant usage on schema private to authenticated;

create or replace function public.get_creator_reward_history(p_limit integer default 100)
returns table(
 id uuid,
 source_type text,
 story_title text,
 chapter_title text,
 gross_coins bigint,
 creator_coins bigint,
 platform_fee_coins bigint,
 message text,
 created_at timestamptz
)
language sql stable security invoker set search_path=''
as $$ select * from private.creator_reward_history_internal(p_limit); $$;
revoke all on function public.get_creator_reward_history(integer) from public,anon;
grant execute on function public.get_creator_reward_history(integer) to authenticated;
