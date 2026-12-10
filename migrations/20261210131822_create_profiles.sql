-- create profiles
-- S1 (openspec change s01-email-auth, design.md §6): one profile per account, created by the app
-- on first sign-in. Only the owner can read or change it; nobody deletes it through the Data API
-- (it goes with the account, via the cascade).

create table public.profiles (
  id           text primary key default auth.uid()
               references auth."user"(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 50),
  avatar_url   text,
  -- ISO 3166-1 alpha-2, used by S5 to pick the streaming providers' region.
  country      text check (country ~ '^[A-Z]{2}$'),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy profiles_select_own on public.profiles for select
  to authenticated using ((select auth.uid()) = id);
create policy profiles_insert_own on public.profiles for insert
  to authenticated with check ((select auth.uid()) = id);
create policy profiles_update_own on public.profiles for update
  to authenticated using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- No grant to anon, and no delete. Column-level grants keep `id` and the timestamps out of
-- updates, so a profile can't be moved to another account.
grant select on public.profiles to authenticated;
grant insert (id, display_name, avatar_url, country) on public.profiles to authenticated;
grant update (display_name, avatar_url, country, updated_at) on public.profiles to authenticated;
