-- Cloud-synced personal preferences for each authenticated account.
create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  focus text not null default 'regularity'
    check (focus in ('regularity', 'variety', 'fitness', 'general')),
  goals text[] not null default '{}'
    check (goals <@ array['meals', 'activity']::text[]),
  updated_at timestamptz not null default now()
);

alter table public.user_preferences enable row level security;

drop policy if exists "Users can view their own preferences" on public.user_preferences;
create policy "Users can view their own preferences"
on public.user_preferences for select to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can insert their own preferences" on public.user_preferences;
create policy "Users can insert their own preferences"
on public.user_preferences for insert to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Users can update their own preferences" on public.user_preferences;
create policy "Users can update their own preferences"
on public.user_preferences for update to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

