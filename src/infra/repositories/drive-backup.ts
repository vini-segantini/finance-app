import type { SupabaseClient } from '@supabase/supabase-js';
import {
  type DriveBackupStatus,
  buildDriveBackupStatus,
} from '@/domain/drive-backup';
import { isDriveBackupConfigured } from '@/infra/drive/env';

export interface UserDriveBackupRecord {
  userId: string;
  encryptedRefreshToken: string;
  driveFolderId: string | null;
  driveFileId: string | null;
  autoSyncEnabled: boolean;
  lastSyncedAt: string | null;
  lastError: string | null;
}

interface UserDriveBackupRow {
  user_id: string;
  encrypted_refresh_token: string;
  drive_folder_id: string | null;
  drive_file_id: string | null;
  auto_sync_enabled: boolean;
  last_synced_at: string | null;
  last_error: string | null;
}

function mapRow(row: UserDriveBackupRow): UserDriveBackupRecord {
  return {
    userId: row.user_id,
    encryptedRefreshToken: row.encrypted_refresh_token,
    driveFolderId: row.drive_folder_id,
    driveFileId: row.drive_file_id,
    autoSyncEnabled: row.auto_sync_enabled,
    lastSyncedAt: row.last_synced_at,
    lastError: row.last_error,
  };
}

export async function getDriveBackupRecord(
  supabase: SupabaseClient,
  userId: string,
): Promise<UserDriveBackupRecord | null> {
  const { data, error } = await supabase
    .from('user_drive_backups')
    .select(
      'user_id, encrypted_refresh_token, drive_folder_id, drive_file_id, auto_sync_enabled, last_synced_at, last_error',
    )
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw new Error('Não foi possível consultar a configuração do Google Drive.');
  }

  return data ? mapRow(data as UserDriveBackupRow) : null;
}

export async function getDriveBackupStatusForUser(
  supabase: SupabaseClient,
  userId: string,
): Promise<DriveBackupStatus> {
  const configured = isDriveBackupConfigured();
  const record = await getDriveBackupRecord(supabase, userId);

  return buildDriveBackupStatus({
    configured,
    record: record
      ? {
          autoSyncEnabled: record.autoSyncEnabled,
          lastSyncedAt: record.lastSyncedAt,
          lastError: record.lastError,
        }
      : null,
  });
}

export async function upsertDriveBackupConnection(
  supabase: SupabaseClient,
  params: {
    userId: string;
    encryptedRefreshToken: string;
    driveFolderId?: string | null;
    driveFileId?: string | null;
    autoSyncEnabled?: boolean;
  },
): Promise<void> {
  const { error } = await supabase.from('user_drive_backups').upsert(
    {
      user_id: params.userId,
      encrypted_refresh_token: params.encryptedRefreshToken,
      drive_folder_id: params.driveFolderId ?? null,
      drive_file_id: params.driveFileId ?? null,
      auto_sync_enabled: params.autoSyncEnabled ?? true,
      last_error: null,
    },
    { onConflict: 'user_id' },
  );

  if (error) {
    throw new Error('Não foi possível salvar a conexão com o Google Drive.');
  }
}

export async function updateDriveBackupSyncResult(
  supabase: SupabaseClient,
  userId: string,
  params: {
    driveFolderId?: string | null;
    driveFileId?: string | null;
    lastSyncedAt?: string | null;
    lastError: string | null;
  },
): Promise<void> {
  const patch: Record<string, unknown> = {
    last_error: params.lastError,
  };
  if (params.driveFolderId !== undefined) {
    patch.drive_folder_id = params.driveFolderId;
  }
  if (params.driveFileId !== undefined) {
    patch.drive_file_id = params.driveFileId;
  }
  if (params.lastSyncedAt !== undefined) {
    patch.last_synced_at = params.lastSyncedAt;
  }

  const { error } = await supabase
    .from('user_drive_backups')
    .update(patch)
    .eq('user_id', userId);

  if (error) {
    throw new Error('Não foi possível atualizar o status do backup no Drive.');
  }
}

export async function setDriveAutoSync(
  supabase: SupabaseClient,
  userId: string,
  enabled: boolean,
): Promise<void> {
  const { error } = await supabase
    .from('user_drive_backups')
    .update({ auto_sync_enabled: enabled })
    .eq('user_id', userId);

  if (error) {
    throw new Error('Não foi possível atualizar a preferência de backup automático.');
  }
}

export async function deleteDriveBackupConnection(
  supabase: SupabaseClient,
  userId: string,
): Promise<void> {
  const { error } = await supabase
    .from('user_drive_backups')
    .delete()
    .eq('user_id', userId);

  if (error) {
    throw new Error('Não foi possível desconectar o Google Drive.');
  }
}
