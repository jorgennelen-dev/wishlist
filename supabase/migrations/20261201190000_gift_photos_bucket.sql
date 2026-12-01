-- Photo uploads for gifts.
--   * Public bucket: anyone can view a photo by its URL (the wishlist shows them).
--   * Only the wishlist owner (public.admins) can upload, replace or delete.
--   * No public listing of the bucket: there is no select policy for anon.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gift-photos', 'gift-photos', true, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "Owner can see gift photos"
  on storage.objects for select to authenticated
  using (bucket_id = 'gift-photos' and (select public.is_admin()));

create policy "Owner can upload gift photos"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'gift-photos' and (select public.is_admin()));

create policy "Owner can replace gift photos"
  on storage.objects for update to authenticated
  using (bucket_id = 'gift-photos' and (select public.is_admin()))
  with check (bucket_id = 'gift-photos' and (select public.is_admin()));

create policy "Owner can delete gift photos"
  on storage.objects for delete to authenticated
  using (bucket_id = 'gift-photos' and (select public.is_admin()));
