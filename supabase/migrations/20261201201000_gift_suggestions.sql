-- Gift suggestions from visitors.
--
--   * Visitors send an idea through suggest_gift(); they can't read the
--     table, so ideas stay a surprise between the sender and the owner.
--   * The owner (public.admins) reads, accepts or denies them. Accepting
--     happens in the app: the owner creates the gift, then marks the idea
--     accepted with the new gift's id.
--   * Light spam guard: at most 5 ideas per name per hour, 300 pending total.

create table public.gift_suggestions (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (char_length(btrim(title)) between 1 and 200),
  url          text check (url is null or (url ~* '^https?://' and char_length(url) <= 2000)),
  note         text check (note is null or char_length(note) <= 500),
  suggested_by text not null check (char_length(btrim(suggested_by)) between 1 and 60),
  status       text not null default 'pending' check (status in ('pending', 'accepted', 'denied')),
  gift_id      uuid references public.gifts (id) on delete set null,
  created_at   timestamptz not null default now(),
  decided_at   timestamptz
);
create index gift_suggestions_status_idx on public.gift_suggestions (status, created_at desc);

alter table public.gift_suggestions enable row level security;
revoke all on public.gift_suggestions from anon, authenticated;
grant select, update, delete on public.gift_suggestions to authenticated;

create policy "Owner can read suggestions"
  on public.gift_suggestions for select to authenticated using ((select public.is_admin()));
create policy "Owner can decide suggestions"
  on public.gift_suggestions for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Owner can delete suggestions"
  on public.gift_suggestions for delete to authenticated using ((select public.is_admin()));

create or replace function public.suggest_gift(p_title text, p_url text, p_note text, p_name text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_title text := btrim(regexp_replace(coalesce(p_title, ''), '\s+', ' ', 'g'));
  v_name  text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_url   text := nullif(btrim(coalesce(p_url, '')), '');
  v_note  text := nullif(btrim(coalesce(p_note, '')), '');
  v_id    uuid;
begin
  if char_length(v_title) < 1 or char_length(v_title) > 200 then
    return jsonb_build_object('ok', false, 'error', 'invalid_title');
  end if;
  if char_length(v_name) < 1 or char_length(v_name) > 60 then
    return jsonb_build_object('ok', false, 'error', 'invalid_name');
  end if;
  if v_url is not null and (v_url !~* '^https?://' or char_length(v_url) > 2000) then
    return jsonb_build_object('ok', false, 'error', 'invalid_url');
  end if;
  if v_note is not null and char_length(v_note) > 500 then
    v_note := left(v_note, 500);
  end if;

  if (select count(*) from public.gift_suggestions s
      where lower(s.suggested_by) = lower(v_name) and s.created_at > now() - interval '1 hour') >= 5
     or (select count(*) from public.gift_suggestions s where s.status = 'pending') >= 300 then
    return jsonb_build_object('ok', false, 'error', 'too_many');
  end if;

  insert into public.gift_suggestions (title, url, note, suggested_by)
  values (v_title, v_url, v_note, v_name)
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

revoke execute on function public.suggest_gift(text, text, text, text) from public, anon, authenticated;
grant execute on function public.suggest_gift(text, text, text, text) to anon, authenticated;

-- Owner sees new ideas arrive live (realtime respects the select policy).
alter publication supabase_realtime add table public.gift_suggestions;
