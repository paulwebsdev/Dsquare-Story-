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
 insert into public.competition_entries(competition_id,user_id,story_id,category)
 values(p.competition_id,p.user_id,p.story_id,p.category)
 on conflict(competition_id,user_id,category) do nothing returning id into v_entry;
 if v_entry is null then select id into v_entry from public.competition_entries where competition_id=p.competition_id and user_id=p.user_id and category=p.category; end if;
 if v_entry is null then raise exception 'Unable to create the competition entry.'; end if;
 update public.competition_entry_payments set status='paid',entry_id=v_entry,paid_at=coalesce(paid_at,now()),provider_payload=p_provider_payload,updated_at=now() where id=p.id;
 return jsonb_build_object('ok',true,'already_processed',false,'entry_id',v_entry);
end;
$$;
revoke all on function private.fulfill_competition_entry_payment(text,integer,text,jsonb) from public,anon,authenticated;
grant execute on function private.fulfill_competition_entry_payment(text,integer,text,jsonb) to service_role;
