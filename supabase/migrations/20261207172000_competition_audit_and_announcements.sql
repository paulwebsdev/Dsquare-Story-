
create or replace function private.audit_competition_change()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 insert into public.competition_admin_audit(admin_id,competition_id,action,details)
 values(auth.uid(),new.id,'competition_updated',jsonb_build_object('old_status',old.status,'new_status',new.status,'title',new.title,'prize_announced',new.prize_announced,'prize_funded_minor',new.prize_funded_minor));
 if old.status is distinct from new.status and new.status='open' then
  insert into public.notifications(recipient_id,type,message,is_read)
  select p.id,'platform_announcement','A new DSquare Stories competition is now open: '||new.title||'. Visit the Competitions page to learn the rules and enter.',false
  from public.profiles p where p.is_writer=true;
 end if;
 return new;
end;
$$;
revoke all on function private.audit_competition_change() from public,anon,authenticated;
drop trigger if exists competition_admin_audit_update on public.creator_competitions;
create trigger competition_admin_audit_update after update on public.creator_competitions for each row execute function private.audit_competition_change();

create or replace function private.audit_competition_entry_change()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if new.award_position is distinct from old.award_position or new.status is distinct from old.status or new.is_finalist is distinct from old.is_finalist then
  insert into public.competition_admin_audit(admin_id,competition_id,action,details)
  values(auth.uid(),new.competition_id,'entry_review_updated',jsonb_build_object('entry_id',new.id,'status',new.status,'award_position',new.award_position,'is_finalist',new.is_finalist));
 end if;
 return new;
end;
$$;
revoke all on function private.audit_competition_entry_change() from public,anon,authenticated;
drop trigger if exists competition_entry_admin_audit on public.competition_entries;
create trigger competition_entry_admin_audit after update on public.competition_entries for each row execute function private.audit_competition_entry_change();

create or replace function private.audit_competition_refund_change()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if new.status is distinct from old.status then
  insert into public.competition_admin_audit(admin_id,action,details)
  values(auth.uid(),'refund_status_updated',jsonb_build_object('refund_id',new.id,'payment_id',new.payment_id,'new_status',new.status,'provider_reference',new.provider_reference));
 end if;
 return new;
end;
$$;
revoke all on function private.audit_competition_refund_change() from public,anon,authenticated;
drop trigger if exists competition_refund_admin_audit on public.competition_refund_requests;
create trigger competition_refund_admin_audit after update on public.competition_refund_requests for each row execute function private.audit_competition_refund_change();
