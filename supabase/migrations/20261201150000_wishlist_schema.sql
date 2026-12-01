-- Jorgen's Wishlist 2026 — schema, security and reservation functions.
--
-- Security model
--   * Visitors use the public (publishable/anon) key. They can READ gifts and
--     reservations, and can only CHANGE reservations through two functions:
--       reserve_gift(gift_id, name)  -> atomic, first writer wins
--       release_gift(gift_id, code)  -> needs the release code issued on reserve
--   * Release codes are stored as bcrypt hashes in reservation_secrets, which no
--     client role can read and which is not published over realtime.
--   * Gift management and reservation resets require a signed-in user listed in
--     public.admins.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------- tables

create table public.gifts (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (char_length(btrim(title)) between 1 and 200),
  category    text not null check (char_length(btrim(category)) between 1 and 80),
  description text check (description is null or char_length(description) <= 1000),
  url         text check (url is null or url ~* '^https?://'),
  image_url   text check (image_url is null or image_url ~* '^https?://'),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index gifts_sort_idx on public.gifts (sort_order, title);

-- One row per reserved gift. The primary key on gift_id is what makes a
-- double reservation impossible, regardless of timing.
create table public.reservations (
  gift_id     uuid primary key references public.gifts (id) on delete cascade,
  reserved_by text not null check (char_length(btrim(reserved_by)) between 1 and 60),
  reserved_at timestamptz not null default now()
);

create table public.reservation_secrets (
  gift_id   uuid primary key references public.reservations (gift_id) on delete cascade,
  code_hash text not null
);

create table public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- helpers

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins a where a.user_id = (select auth.uid()));
$$;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger gifts_touch_updated_at
  before update on public.gifts
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------- row level security

alter table public.gifts               enable row level security;
alter table public.reservations        enable row level security;
alter table public.reservation_secrets enable row level security;
alter table public.admins              enable row level security;

create policy "Anyone can read gifts"
  on public.gifts for select to anon, authenticated using (true);
create policy "Admins can add gifts"
  on public.gifts for insert to authenticated with check ((select public.is_admin()));
create policy "Admins can edit gifts"
  on public.gifts for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Admins can delete gifts"
  on public.gifts for delete to authenticated using ((select public.is_admin()));

create policy "Anyone can read reservations"
  on public.reservations for select to anon, authenticated using (true);
create policy "Admins can remove reservations"
  on public.reservations for delete to authenticated using ((select public.is_admin()));
-- No insert/update policies: visitors can only reserve through reserve_gift().

create policy "Users can see their own admin row"
  on public.admins for select to authenticated using (user_id = (select auth.uid()));

-- reservation_secrets: RLS on, no policies -> invisible to every client role.

-- Table privileges (defence in depth on top of RLS).
revoke all on public.gifts, public.reservations, public.reservation_secrets, public.admins
  from anon, authenticated;
grant select on public.gifts to anon, authenticated;
grant insert, update, delete on public.gifts to authenticated;
grant select on public.reservations to anon, authenticated;
grant delete on public.reservations to authenticated;
grant select on public.admins to authenticated;

-- ---------------------------------------------------------------- reservation functions

-- Atomically reserve a gift. Returns
--   {ok:true,  code:"ABCD-EFGH", reserved_by}                on success
--   {ok:false, error:"already_reserved", reserved_by}        if someone was first
--   {ok:false, error:"invalid_name" | "not_found"}
create or replace function public.reserve_gift(p_gift_id uuid, p_name text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_name     text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- 32 symbols, no 0/O/1/I
  v_bytes    bytea;
  v_code     text := '';
  v_holder   text;
  v_at       timestamptz;
  i          int;
begin
  if char_length(v_name) < 1 or char_length(v_name) > 60 then
    return jsonb_build_object('ok', false, 'error', 'invalid_name');
  end if;

  if not exists (select 1 from public.gifts g where g.id = p_gift_id) then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  -- The primary key on reservations.gift_id serialises concurrent attempts:
  -- a second transaction waits for the first, then hits the conflict.
  insert into public.reservations (gift_id, reserved_by)
  values (p_gift_id, v_name)
  on conflict (gift_id) do nothing
  returning reserved_at into v_at;

  if v_at is null then
    select r.reserved_by into v_holder from public.reservations r where r.gift_id = p_gift_id;
    return jsonb_build_object('ok', false, 'error', 'already_reserved', 'reserved_by', v_holder);
  end if;

  v_bytes := extensions.gen_random_bytes(8);
  for i in 0..7 loop
    v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, i) % 32) + 1, 1);
  end loop;

  insert into public.reservation_secrets (gift_id, code_hash)
  values (p_gift_id, extensions.crypt(v_code, extensions.gen_salt('bf', 8)));

  return jsonb_build_object(
    'ok', true,
    'code', substr(v_code, 1, 4) || '-' || substr(v_code, 5, 4),
    'reserved_by', v_name,
    'reserved_at', v_at
  );
end;
$$;

-- Release a reservation with the code that was issued when it was made.
--   {ok:true} | {ok:false, error:"not_reserved" | "wrong_code"}
create or replace function public.release_gift(p_gift_id uuid, p_code text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  v_hash text;
begin
  select s.code_hash into v_hash
  from public.reservation_secrets s
  where s.gift_id = p_gift_id
  for update;

  if v_hash is null then
    if exists (select 1 from public.reservations r where r.gift_id = p_gift_id) then
      return jsonb_build_object('ok', false, 'error', 'wrong_code');
    end if;
    return jsonb_build_object('ok', false, 'error', 'not_reserved');
  end if;

  if char_length(v_code) <> 8 or extensions.crypt(v_code, v_hash) <> v_hash then
    return jsonb_build_object('ok', false, 'error', 'wrong_code');
  end if;

  delete from public.reservations r where r.gift_id = p_gift_id;
  return jsonb_build_object('ok', true);
end;
$$;

-- Admin: clear every reservation. Returns the number removed.
create or replace function public.admin_reset_reservations()
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if not public.is_admin() then
    raise exception 'Only the wishlist owner can reset reservations' using errcode = '42501';
  end if;
  delete from public.reservations r where true;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Function privileges: nothing is callable unless granted here.
revoke execute on function public.is_admin()                        from public, anon, authenticated;
revoke execute on function public.touch_updated_at()                from public, anon, authenticated;
revoke execute on function public.reserve_gift(uuid, text)          from public, anon, authenticated;
revoke execute on function public.release_gift(uuid, text)          from public, anon, authenticated;
revoke execute on function public.admin_reset_reservations()        from public, anon, authenticated;

grant execute on function public.is_admin()                 to anon, authenticated;
grant execute on function public.reserve_gift(uuid, text)   to anon, authenticated;
grant execute on function public.release_gift(uuid, text)   to anon, authenticated;
grant execute on function public.admin_reset_reservations() to authenticated;

-- ---------------------------------------------------------------- realtime

alter publication supabase_realtime add table public.gifts, public.reservations;
