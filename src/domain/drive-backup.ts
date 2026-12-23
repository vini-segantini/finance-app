import { z } from 'zod';
import {
  type ImportMode,
  REPLACE_CONFIRMATION_WORD,
  importModeSchema,
} from './backup';

export const DRIVE_BACKUP_FOLDER_NAME = 'finance_app';
export const DRIVE_BACKUP_FILE_NAME = 'finance.json';
export const DRIVE_BACKUP_PATH = `${DRIVE_BACKUP_FOLDER_NAME}/${DRIVE_BACKUP_FILE_NAME}`;
export const GOOGLE_DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';

export interface DriveBackupStatus {
  configured: boolean;
  connected: boolean;
  autoSyncEnabled: boolean;
  filePath: string;
  lastSyncedAt: string | null;
  lastError: string | null;
}

export const toggleDriveAutoSyncInputSchema = z.object({
  enabled: z.boolean(),
});

export const restoreFromDriveInputSchema = z
  .object({
    mode: importModeSchema.default('merge'),
    confirmationText: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.mode === 'replace' &&
      (data.confirmationText ?? '').trim().toUpperCase() !==
        REPLACE_CONFIRMATION_WORD
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['confirmationText'],
        message: `Digite "${REPLACE_CONFIRMATION_WORD}" para confirmar a substituição completa dos dados.`,
      });
    }
  });

export type RestoreFromDriveInput = {
  mode: ImportMode;
  confirmationText?: string;
};

export function buildDriveBackupStatus(params: {
  configured: boolean;
  record: {
    autoSyncEnabled: boolean;
    lastSyncedAt: string | null;
    lastError: string | null;
  } | null;
}): DriveBackupStatus {
  if (!params.record) {
    return {
      configured: params.configured,
      connected: false,
      autoSyncEnabled: false,
      filePath: DRIVE_BACKUP_PATH,
      lastSyncedAt: null,
      lastError: null,
    };
  }

  return {
    configured: params.configured,
    connected: true,
    autoSyncEnabled: params.record.autoSyncEnabled,
    filePath: DRIVE_BACKUP_PATH,
    lastSyncedAt: params.record.lastSyncedAt,
    lastError: params.record.lastError,
  };
}

export function formatLastSyncedAt(iso: string | null): string {
  if (!iso) {
    return 'Nunca sincronizado';
  }

  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return 'Nunca sincronizado';
  }

  const parts = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(parsed);

  const byType = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${byType.day}/${byType.month}/${byType.year} às ${byType.hour}:${byType.minute}`;
}

export function classifyDriveErrorMessage(error: unknown): string {
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : '';

  const normalized = raw.toLowerCase();

  if (
    normalized.includes('invalid_grant') ||
    normalized.includes('revoked') ||
    normalized.includes('reconect')
  ) {
    return 'A autorização do Google Drive expirou ou foi revogada. Clique em "Reconectar Google Drive" para reativar.';
  }

  if (
    normalized.includes('backup_not_found') ||
    normalized.includes('não encontrado no google drive')
  ) {
    return `Nenhum arquivo ${DRIVE_BACKUP_PATH} foi encontrado no seu Google Drive.`;
  }

  if (normalized.includes('quota') || normalized.includes('storagequota')) {
    return 'Espaço insuficiente no Google Drive para salvar o backup.';
  }

  if (normalized.includes('rate limit') || normalized.includes('429')) {
    return 'Limite temporário da API do Google Drive atingido. Tente novamente em instantes.';
  }

  return 'Não foi possível comunicar com o Google Drive no momento. Tente novamente em instantes.';
}

export type DriveCallbackNotice = {
  type: 'success' | 'error';
  text: string;
};

export function parseDriveCallbackNotice(
  code: string | null | undefined,
): DriveCallbackNotice | null {
  switch (code) {
    case 'connected':
      return {
        type: 'success',
        text: `Google Drive conectado! Backup inicial salvo em ${DRIVE_BACKUP_PATH}.`,
      };
    case 'connected_existing':
      return {
        type: 'success',
        text: `Google Drive conectado! Encontramos um backup existente em ${DRIVE_BACKUP_PATH}. Use "Restaurar do Google Drive" para importar ou "Sincronizar agora" para atualizar.`,
      };
    case 'connected_sync_warning':
      return {
        type: 'error',
        text: 'Google Drive conectado, mas o backup inicial falhou. Use "Sincronizar agora" para tentar novamente.',
      };
    case 'cancelled':
      return {
        type: 'error',
        text: 'Conexão com o Google Drive cancelada.',
      };
    case 'invalid_state':
      return {
        type: 'error',
        text: 'Sessão de conexão com o Google Drive expirada. Tente conectar novamente.',
      };
    case 'missing_refresh_token':
      return {
        type: 'error',
        text: 'O Google não retornou permissão offline. Tente conectar novamente aceitando o consentimento.',
      };
    case 'not_configured':
      return {
        type: 'error',
        text: 'Integração com Google Drive não está configurada neste ambiente.',
      };
    case 'error':
      return {
        type: 'error',
        text: 'Não foi possível concluir a conexão com o Google Drive.',
      };
    default:
      return null;
  }
}
