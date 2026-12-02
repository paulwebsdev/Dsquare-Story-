drop policy if exists "Writers create tags" on public.tags;
create policy "Writers create tags" on public.tags for insert to authenticated with check(char_length(trim(name)) between 2 and 40 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
