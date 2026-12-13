-- Tarif Defterim: run once in the Supabase SQL editor.
-- Each signed-in person gets their own shopping state, journal and photos; nobody else can read or change them.

create table if not exists public.cookbook_state (
  user_id    uuid primary key references auth.users (id) on delete cascade default auth.uid(),
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.journal (
  user_id    uuid not null references auth.users (id) on delete cascade default auth.uid(),
  recipe_id  text not null check (char_length(recipe_id) between 1 and 120),
  cooked     boolean not null default false,
  cooked_on  date,
  rating     smallint not null default 0 check (rating between 0 and 10),
  notes      text not null default '' check (char_length(notes) <= 20000),
  photos     text[] not null default '{}' check (cardinality(photos) <= 60),
  updated_at timestamptz not null default now(),
  primary key (user_id, recipe_id)
);

alter table public.cookbook_state enable row level security;
alter table public.journal enable row level security;

drop policy if exists "own state" on public.cookbook_state;
create policy "own state" on public.cookbook_state
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "own journal" on public.journal;
create policy "own journal" on public.journal
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Private photo bucket: files live under <user id>/<recipe id>/..., readable only through signed URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "own photos read" on storage.objects;
create policy "own photos read" on storage.objects
  for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "own photos write" on storage.objects;
create policy "own photos write" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "own photos delete" on storage.objects;
create policy "own photos delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
