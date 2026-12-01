-- Email the owner when a visitor suggests a gift.
--
-- An AFTER INSERT trigger on gift_suggestions queues an HTTPS request with
-- pg_net (asynchronous: a slow or failing mail service never blocks or
-- breaks the suggestion itself) to FormSubmit's AJAX endpoint, which
-- forwards it to the owner's inbox. No account or API key is needed; the
-- very first request makes FormSubmit send a one-time "Activate form" email.
--
-- The destination address lives only in private.settings (key
-- 'notify_email'), set outside this repo, e.g.:
--   insert into private.settings (key, value) values ('notify_email', 'you@example.com')
--   on conflict (key) do update set value = excluded.value;
-- No row -> no email. FormSubmit's random alias can replace the address.

create extension if not exists pg_net with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.settings (
  key   text primary key,
  value text not null
);
revoke all on private.settings from public, anon, authenticated;

create or replace function private.email_new_suggestion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_to text;
begin
  select s.value into v_to from private.settings s where s.key = 'notify_email';
  if v_to is null or btrim(v_to) = '' then
    return new;
  end if;

  perform net.http_post(
    url := 'https://formsubmit.co/ajax/' || btrim(v_to),
    body := jsonb_build_object(
      '_subject', 'New gift idea from ' || new.suggested_by || ': ' || left(new.title, 80),
      '_template', 'table',
      '_captcha', 'false',
      'Gift idea', new.title,
      'From', new.suggested_by,
      'Link', coalesce(new.url, '-'),
      'Note', coalesce(new.note, '-'),
      'Accept or deny', 'https://jorgennelen-dev.github.io/wishlist/admin/?tab=ideas'
    ),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Accept', 'application/json',
      'Origin', 'https://jorgennelen-dev.github.io',
      'Referer', 'https://jorgennelen-dev.github.io/wishlist/'
    ),
    timeout_milliseconds := 10000
  );
  return new;
exception when others then
  -- Never let a mail problem block a suggestion.
  return new;
end;
$$;

revoke execute on function private.email_new_suggestion() from public, anon, authenticated;

drop trigger if exists gift_suggestions_email on public.gift_suggestions;
create trigger gift_suggestions_email
  after insert on public.gift_suggestions
  for each row execute function private.email_new_suggestion();
