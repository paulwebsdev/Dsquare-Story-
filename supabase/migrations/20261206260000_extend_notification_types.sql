alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
check(type = any(array[
 'new_follower','new_comment','new_reply','story_liked','platform_announcement',
 'advertiser_account_status','advertising_campaign_review','advertising_payment_success',
 'advertising_refund_status','advertising_payment_dispute',
 'new_story','new_chapter','creator_level_up','story_under_review','moderation_alert',
 'writer_announcement'
]::text[]));
