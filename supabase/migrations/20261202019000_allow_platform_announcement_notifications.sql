alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check(type in ('new_follower','new_comment','new_reply','story_liked','platform_announcement'));
