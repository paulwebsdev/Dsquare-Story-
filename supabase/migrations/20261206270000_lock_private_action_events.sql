drop policy if exists "Service role manages private action events" on private.user_action_events;
create policy "Service role manages private action events"
on private.user_action_events for all to service_role
using (true) with check (true);
grant select,insert,update,delete on private.user_action_events to service_role;
