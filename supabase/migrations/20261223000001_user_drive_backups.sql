-- Migration PR 5: Backup automático no Google Drive (escopo restrito drive.file)
-- Tabela: user_drive_backups (1 registro por usuário, refresh_token criptografado em repouso)

create table public.user_drive_backups (
  user_id uuid primary key references auth.users (id) on delete cascade,
  encrypted_refresh_token text not null check (length(btrim(encrypted_refresh_token)) > 0),
  drive_folder_id text,
  drive_file_id text,
  auto_sync_enabled boolean not null default true,
  last_synced_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_user_drive_backups_updated_at
  before update on public.user_drive_backups
  for each row
  execute function public.set_updated_at();

alter table public.user_drive_backups enable row level security;

create policy user_drive_backups_select_own
  on public.user_drive_backups
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy user_drive_backups_insert_own
  on public.user_drive_backups
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy user_drive_backups_update_own
  on public.user_drive_backups
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy user_drive_backups_delete_own
  on public.user_drive_backups
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.user_drive_backups from anon;

grant select, insert, update, delete
  on table public.user_drive_backups
  to authenticated;
