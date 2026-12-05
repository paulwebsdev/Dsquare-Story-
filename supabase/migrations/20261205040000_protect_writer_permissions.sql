-- Prevent ordinary members from granting themselves writer privileges.
-- Admins retain the ability to approve or remove writer access.
create or replace function private.prevent_self_writer_privilege_escalation()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if auth.uid() is not null
     and not private.is_dsquare_admin()
     and new.is_writer is distinct from old.is_writer then
    raise exception 'Only platform administrators can change writer access.'
      using errcode = '42501';
  end if;
  return new;
end;
$function$;

revoke all on function private.prevent_self_writer_privilege_escalation() from public, anon, authenticated;

drop trigger if exists protect_profile_writer_access on public.profiles;
create trigger protect_profile_writer_access
before update of is_writer on public.profiles
for each row
execute function private.prevent_self_writer_privilege_escalation();

-- Tag creation is a writer capability, not a general member capability.
drop policy if exists "Writers create tags" on public.tags;
create policy "Writers create tags"
on public.tags
for insert
to authenticated
with check (
  char_length(trim(name)) between 2 and 40
  and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
  and (
    private.is_dsquare_admin()
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.is_writer = true
    )
  )
);
