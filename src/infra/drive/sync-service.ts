import { after } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  type ImportMode,
  buildBackupPayload,
  parseBackupJson,
} from '@/domain/backup';
import { classifyDriveErrorMessage } from '@/domain/drive-backup';
import {
  type ImportBackupResult,
  importBackupData,
} from '@/infra/repositories/backup';
import { listCards } from '@/infra/repositories/cards';
import { listCategories } from '@/infra/repositories/categories';
import {
  deleteDriveBackupConnection,
  getDriveBackupRecord,
  updateDriveBackupSyncResult,
} from '@/infra/repositories/drive-backup';
import { listTransactions } from '@/infra/repositories/transactions';
import { getDriveOAuthEnv, isDriveBackupConfigured } from './env';
import {
  downloadBackupJson,
  refreshDriveAccessToken,
  revokeDriveToken,
  uploadBackupJson,
} from './google-drive-client';
import { decryptSecret } from './token-cipher';

export interface DriveSyncOutcome {
  ok: boolean;
  skipped?: boolean;
  error?: string;
}

export async function syncUserBackupToDrive(
  supabase: SupabaseClient,
  userId: string,
  options: { onlyIfAutoEnabled?: boolean } = {},
): Promise<DriveSyncOutcome> {
  if (!isDriveBackupConfigured()) {
    return {
      ok: false,
      skipped: true,
      error: 'Integração com Google Drive não está configurada neste ambiente.',
    };
  }

  const record = await getDriveBackupRecord(supabase, userId);
  if (!record) {
    return {
      ok: false,
      skipped: true,
      error: 'Google Drive não está conectado.',
    };
  }

  if (options.onlyIfAutoEnabled && !record.autoSyncEnabled) {
    return { ok: true, skipped: true };
  }

  try {
    const env = getDriveOAuthEnv();
    const refreshToken = decryptSecret(
      record.encryptedRefreshToken,
      env.encryptionKey,
    );

    const { accessToken } = await refreshDriveAccessToken({
      refreshToken,
      clientId: env.clientId,
      clientSecret: env.clientSecret,
    });

    const [cards, categories, transactions] = await Promise.all([
      listCards(supabase),
      listCategories(supabase),
      listTransactions(supabase),
    ]);

    const payload = buildBackupPayload(cards, categories, transactions);
    const jsonContent = JSON.stringify(payload, null, 2);

    const uploaded = await uploadBackupJson(accessToken, {
      folderId: record.driveFolderId,
      existingFileId: record.driveFileId,
      jsonContent,
    });

    await updateDriveBackupSyncResult(supabase, userId, {
      driveFolderId: uploaded.folderId,
      driveFileId: uploaded.fileId,
      lastSyncedAt: new Date().toISOString(),
      lastError: null,
    });

    return { ok: true };
  } catch (error) {
    const friendlyError = classifyDriveErrorMessage(error);
    await updateDriveBackupSyncResult(supabase, userId, {
      lastError: friendlyError,
    }).catch(() => undefined);

    return { ok: false, error: friendlyError };
  }
}

export function scheduleAutoDriveSync(
  supabase: SupabaseClient,
  userId: string,
): void {
  if (!isDriveBackupConfigured()) {
    return;
  }

  after(async () => {
    try {
      await syncUserBackupToDrive(supabase, userId, {
        onlyIfAutoEnabled: true,
      });
    } catch {
      // Falha em background nunca deve derrubar a mutação já persistida no Postgres.
    }
  });
}

export async function restoreUserBackupFromDrive(
  supabase: SupabaseClient,
  userId: string,
  mode: ImportMode,
): Promise<ImportBackupResult> {
  if (!isDriveBackupConfigured()) {
    throw new Error(
      'Integração com Google Drive não está configurada neste ambiente.',
    );
  }

  const record = await getDriveBackupRecord(supabase, userId);
  if (!record) {
    throw new Error('Conecte sua conta do Google Drive antes de restaurar.');
  }

  let downloaded: { folderId: string | null; fileId: string; rawJson: string };
  try {
    const env = getDriveOAuthEnv();
    const refreshToken = decryptSecret(
      record.encryptedRefreshToken,
      env.encryptionKey,
    );
    const { accessToken } = await refreshDriveAccessToken({
      refreshToken,
      clientId: env.clientId,
      clientSecret: env.clientSecret,
    });

    downloaded = await downloadBackupJson(accessToken, {
      folderId: record.driveFolderId,
      existingFileId: record.driveFileId,
    });
  } catch (error) {
    const friendlyError = classifyDriveErrorMessage(error);
    await updateDriveBackupSyncResult(supabase, userId, {
      lastError: friendlyError,
    }).catch(() => undefined);
    throw new Error(friendlyError);
  }

  const parsed = parseBackupJson(downloaded.rawJson);
  const result = await importBackupData(supabase, userId, parsed, mode);

  await updateDriveBackupSyncResult(supabase, userId, {
    driveFolderId: downloaded.folderId,
    driveFileId: downloaded.fileId,
    lastError: null,
  }).catch(() => undefined);

  return result;
}

export async function disconnectUserDriveBackup(
  supabase: SupabaseClient,
  userId: string,
): Promise<void> {
  const record = await getDriveBackupRecord(supabase, userId);

  if (record && isDriveBackupConfigured()) {
    try {
      const env = getDriveOAuthEnv();
      const refreshToken = decryptSecret(
        record.encryptedRefreshToken,
        env.encryptionKey,
      );
      await revokeDriveToken(refreshToken);
    } catch {
      // Revogação no Google é best-effort; sempre removemos o registro local.
    }
  }

  await deleteDriveBackupConnection(supabase, userId);
}
