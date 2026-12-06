revoke all on function public.submit_competition_entry(uuid,uuid) from public,anon;
revoke all on function public.vote_competition_entry(uuid) from public,anon;
revoke all on function public.withdraw_competition_entry(uuid) from public,anon;
grant execute on function public.submit_competition_entry(uuid,uuid) to authenticated;
grant execute on function public.vote_competition_entry(uuid) to authenticated;
grant execute on function public.withdraw_competition_entry(uuid) to authenticated;
