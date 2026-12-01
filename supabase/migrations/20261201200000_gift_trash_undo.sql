-- Undo for removed gifts, reservations included.
--
-- admin_remove_gift() copies the gift, its reservation and the release-code
-- hash into gift_trash before deleting. admin_restore_gift() puts all of it
-- back, so the person who reserved keeps their reservation and their code
-- still works. Trash rows older than 30 days are purged on each removal.
-- gift_trash has RLS on and no policies: no client can read it.

create table public.gift_trash (
  gift_id     uuid primary key,
  gift        jsonb not null,
  reserved_by text,
  reserved_at timestamptz,
  code_hash   text,
  removed_at  timestamptz not null default now()
);
alter table public.gift_trash enable row level security;
revoke all on public.gift_trash from anon, authenticated;

create or replace function public.admin_remove_gift(p_gift_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_gift public.gifts;
begin
  if not public.is_admin() then
    raise exception 'Only the wishlist owner can remove gifts' using errcode = '42501';
  end if;

  select * into v_gift from public.gifts g where g.id = p_gift_id for update;
  if v_gift.id is null then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  delete from public.gift_trash t where t.removed_at < now() - interval '30 days';

  insert into public.gift_trash (gift_id, gift, reserved_by, reserved_at, code_hash)
  select v_gift.id, to_jsonb(v_gift), r.reserved_by, r.reserved_at, s.code_hash
  from (select 1) one
  left join public.reservations r on r.gift_id = v_gift.id
  left join public.reservation_secrets s on s.gift_id = v_gift.id
  on conflict (gift_id) do update
    set gift = excluded.gift, reserved_by = excluded.reserved_by, reserved_at = excluded.reserved_at,
        code_hash = excluded.code_hash, removed_at = now();

  delete from public.gifts g where g.id = v_gift.id; -- cascades to reservation + secret
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.admin_restore_gift(p_gift_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_t public.gift_trash;
begin
  if not public.is_admin() then
    raise exception 'Only the wishlist owner can restore gifts' using errcode = '42501';
  end if;

  select * into v_t from public.gift_trash t where t.gift_id = p_gift_id for update;
  if v_t.gift_id is null then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if exists (select 1 from public.gifts g where g.id = p_gift_id) then
    delete from public.gift_trash t where t.gift_id = p_gift_id;
    return jsonb_build_object('ok', true);
  end if;

  insert into public.gifts
  select * from jsonb_populate_record(null::public.gifts, v_t.gift);

  if v_t.reserved_by is not null then
    insert into public.reservations (gift_id, reserved_by, reserved_at)
    values (v_t.gift_id, v_t.reserved_by, coalesce(v_t.reserved_at, now()));
    if v_t.code_hash is not null then
      insert into public.reservation_secrets (gift_id, code_hash) values (v_t.gift_id, v_t.code_hash);
    end if;
  end if;

  delete from public.gift_trash t where t.gift_id = p_gift_id;
  return jsonb_build_object('ok', true, 'reserved_by', v_t.reserved_by);
end;
$$;

revoke execute on function public.admin_remove_gift(uuid)  from public, anon, authenticated;
revoke execute on function public.admin_restore_gift(uuid) from public, anon, authenticated;
grant execute on function public.admin_remove_gift(uuid)  to authenticated;
grant execute on function public.admin_restore_gift(uuid) to authenticated;
