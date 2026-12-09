-- ===========================================================================
-- NS Ventures blog — media bucket
-- Run in Supabase Dashboard → SQL Editor, after the earlier blog migrations.
--
-- Images for articles: hero images and anything dropped into a body. Public
-- to read, because they are served on a public website and going through a
-- signed URL would mean the site could not prerender a plain <img src>.
-- Writes are admin-only, the same is_admin() the rest of the blog uses.
-- ===========================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'blog-media',
  'blog-media',
  true,
  8388608,  -- 8 MB; a hero image past that is an unoptimised original
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/svg+xml']
)
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------------------
-- Policies
-- ---------------------------------------------------------------------------

drop policy if exists "blog media public read" on storage.objects;
create policy "blog media public read"
  on storage.objects for select
  using (bucket_id = 'blog-media');

drop policy if exists "blog media admin insert" on storage.objects;
create policy "blog media admin insert"
  on storage.objects for insert
  with check (bucket_id = 'blog-media' and public.is_admin());

drop policy if exists "blog media admin update" on storage.objects;
create policy "blog media admin update"
  on storage.objects for update
  using (bucket_id = 'blog-media' and public.is_admin())
  with check (bucket_id = 'blog-media' and public.is_admin());

drop policy if exists "blog media admin delete" on storage.objects;
create policy "blog media admin delete"
  on storage.objects for delete
  using (bucket_id = 'blog-media' and public.is_admin());
