create or replace function private.validate_story_publish()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
 if new.status='published' then
  if char_length(trim(new.title))<3 or char_length(trim(new.synopsis))<20 or new.category_id is null then
   raise exception 'A published story needs a title, synopsis of at least 20 characters and a category.';
  end if;
  if new.published_at is null then new.published_at=now(); end if;
 end if;
 new.updated_at=now();
 return new;
end;
$function$;
