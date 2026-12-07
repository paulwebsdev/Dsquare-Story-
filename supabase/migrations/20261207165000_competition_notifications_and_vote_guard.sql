alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check(type = any(array['new_follower','new_comment','new_reply','story_liked','platform_announcement','advertiser_account_status','advertising_campaign_review','advertising_payment_success','advertising_refund_status','advertising_payment_dispute','creator_withdrawal_update','creator_cash_earning','referral_reward','competition_entry','competition_result','competition_refund']::text[]));
create or replace function private.fulfill_competition_entry_payment(p_reference text,p_amount_minor integer,p_currency text,p_provider_payload jsonb)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare p public.competition_entry_payments%rowtype; v_entry uuid;
begin
 select * into p from public.competition_entry_payments where provider_reference=p_reference for update;
 if not found then raise exception 'Competition payment order not found.'; end if;
 if p.amount_minor<>p_amount_minor or p.currency<>p_currency or p_currency<>'NGN' then raise exception 'Competition payment amount or currency mismatch.'; end if;
 if p.status='refunded' then raise exception 'This competition payment has been refunded.'; end if;
 if p.entry_id is not null then return jsonb_build_object('ok',true,'already_processed',true,'entry_id',p.entry_id); end if;
 if p.status not in ('pending','paid') then raise exception 'This competition payment cannot be fulfilled.'; end if;
 insert into public.competition_entries(competition_id,user_id,story_id,category) values(p.competition_id,p.user_id,p.story_id,p.category)
 on conflict(competition_id,user_id,category) do nothing returning id into v_entry;
 if v_entry is null then select id into v_entry from public.competition_entries where competition_id=p.competition_id and user_id=p.user_id and category=p.category; end if;
 if v_entry is null then raise exception 'Unable to create the competition entry.'; end if;
 update public.competition_entry_payments set status='paid',entry_id=v_entry,paid_at=coalesce(paid_at,now()),provider_payload=p_provider_payload,updated_at=now() where id=p.id;
 insert into public.notifications(recipient_id,type,message,is_read) values(p.user_id,'competition_entry','Your ₦'||(p.amount_minor/100)::text||' competition entry payment is confirmed. Your story has been entered.',false);
 return jsonb_build_object('ok',true,'already_processed',false,'entry_id',v_entry);
end;
$$;
revoke all on function private.fulfill_competition_entry_payment(text,integer,text,jsonb) from public,anon,authenticated;
grant execute on function private.fulfill_competition_entry_payment(text,integer,text,jsonb) to service_role;
create or replace function private.vote_competition_entry_internal(p_entry_id uuid)
returns integer language plpgsql security definer set search_path=''
as $$
declare v_user uuid:=auth.uid(); v_comp uuid; v_owner uuid; v_status text; v_start timestamptz; v_end timestamptz; v_public boolean; v_rows integer; v_votes integer;
begin
 if v_user is null then raise exception 'Sign in to vote.' using errcode='28000'; end if;
 select e.competition_id,e.user_id,c.status,c.starts_at,c.ends_at,c.public_voting_enabled into v_comp,v_owner,v_status,v_start,v_end,v_public
 from public.competition_entries e join public.creator_competitions c on c.id=e.competition_id where e.id=p_entry_id and e.status='submitted' for update of e;
 if not found or v_status<>'open' or not v_public or now()<v_start or now()>v_end then raise exception 'Voting is not open for this entry.'; end if;
 if v_owner=v_user then raise exception 'You cannot vote for your own entry.'; end if;
 insert into private.competition_votes(competition_id,entry_id,voter_id) values(v_comp,p_entry_id,v_user) on conflict(competition_id,voter_id) do nothing;
 get diagnostics v_rows=row_count;if v_rows=0 then raise exception 'You have already voted in this competition.'; end if;
 update public.competition_entries set votes_count=votes_count+1 where id=p_entry_id returning votes_count into v_votes;return v_votes;
end;
$$;
revoke all on function private.vote_competition_entry_internal(uuid) from public,anon;
grant execute on function private.vote_competition_entry_internal(uuid) to authenticated;
create or replace function private.notify_competition_award()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_title text;
begin
 if new.award_position is distinct from old.award_position and new.award_position is not null then
  if new.certificate_code is null then new.certificate_code:=encode(gen_random_bytes(12),'hex'); end if;
  select title into v_title from public.creator_competitions where id=new.competition_id;
  insert into public.notifications(recipient_id,type,message,is_read) values(new.user_id,'competition_result','Congratulations! You have received an award in '||coalesce(v_title,'a DSquare Stories competition')||'. Open My Competitions to view your result and certificate.',false);
 end if;return new;
end;
$$;
revoke all on function private.notify_competition_award() from public,anon,authenticated;
drop trigger if exists competition_award_notification on public.competition_entries;
create trigger competition_award_notification before update of award_position on public.competition_entries for each row execute function private.notify_competition_award();