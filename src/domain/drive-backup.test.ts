import { describe, expect, it } from 'vitest';
import {
  DRIVE_BACKUP_PATH,
  buildDriveBackupStatus,
  classifyDriveErrorMessage,
  formatLastSyncedAt,
  parseDriveCallbackNotice,
  restoreFromDriveInputSchema,
  toggleDriveAutoSyncInputSchema,
} from './drive-backup';

describe('domain/drive-backup', () => {
  it('monta DriveBackupStatus desconectado e conectado corretamente', () => {
    expect(
      buildDriveBackupStatus({ configured: false, record: null }),
    ).toEqual({
      configured: false,
      connected: false,
      autoSyncEnabled: false,
      filePath: DRIVE_BACKUP_PATH,
      lastSyncedAt: null,
      lastError: null,
    });

    expect(
      buildDriveBackupStatus({
        configured: true,
        record: {
          autoSyncEnabled: true,
          lastSyncedAt: '2026-12-23T13:30:00.000Z',
          lastError: null,
        },
      }),
    ).toEqual({
      configured: true,
      connected: true,
      autoSyncEnabled: true,
      filePath: 'finance_app/finance.json',
      lastSyncedAt: '2026-12-23T13:30:00.000Z',
      lastError: null,
    });
  });

  it('valida toggleDriveAutoSyncInputSchema', () => {
    expect(toggleDriveAutoSyncInputSchema.parse({ enabled: true })).toEqual({
      enabled: true,
    });
    expect(toggleDriveAutoSyncInputSchema.safeParse({ enabled: 'sim' }).success).toBe(
      false,
    );
  });

  it('valida restoreFromDriveInputSchema nos modos merge e replace', () => {
    expect(restoreFromDriveInputSchema.parse({ mode: 'merge' })).toEqual({
      mode: 'merge',
    });

    expect(
      restoreFromDriveInputSchema.safeParse({
        mode: 'replace',
        confirmationText: 'errado',
      }).success,
    ).toBe(false);

    expect(
      restoreFromDriveInputSchema.parse({
        mode: 'replace',
        confirmationText: '  substituir ',
      }),
    ).toEqual({
      mode: 'replace',
      confirmationText: '  substituir ',
    });
  });

  it('formata timestamp do último backup em America/Sao_Paulo', () => {
    expect(formatLastSyncedAt(null)).toBe('Nunca sincronizado');
    expect(formatLastSyncedAt('data-invalida')).toBe('Nunca sincronizado');
    expect(formatLastSyncedAt('2026-12-23T13:45:00.000Z')).toBe(
      '23/12/2026 às 10:45',
    );
  });

  it('classifica erros do Google Drive sem expor detalhes sensíveis', () => {
    expect(
      classifyDriveErrorMessage(new Error('OAuth failed: invalid_grant')),
    ).toContain('expirou ou foi revogada');

    expect(classifyDriveErrorMessage('BACKUP_NOT_FOUND')).toContain(
      'finance_app/finance.json',
    );

    expect(classifyDriveErrorMessage(new Error('storageQuotaExceeded'))).toContain(
      'Espaço insuficiente',
    );

    expect(classifyDriveErrorMessage(new Error('HTTP 429 rate limit'))).toContain(
      'Limite temporário',
    );

    expect(classifyDriveErrorMessage({ unexpected: true })).toContain(
      'Não foi possível comunicar com o Google Drive',
    );
  });

  it('traduz códigos de callback OAuth do Google Drive', () => {
    expect(parseDriveCallbackNotice('connected')?.type).toBe('success');
    expect(parseDriveCallbackNotice('connected_existing')?.text).toContain(
      'Restaurar do Google Drive',
    );
    expect(parseDriveCallbackNotice('connected_sync_warning')?.type).toBe('error');
    expect(parseDriveCallbackNotice('cancelled')?.type).toBe('error');
    expect(parseDriveCallbackNotice('invalid_state')?.type).toBe('error');
    expect(parseDriveCallbackNotice('missing_refresh_token')?.type).toBe('error');
    expect(parseDriveCallbackNotice('not_configured')?.type).toBe('error');
    expect(parseDriveCallbackNotice('error')?.type).toBe('error');
    expect(parseDriveCallbackNotice('desconhecido')).toBeNull();
    expect(parseDriveCallbackNotice(null)).toBeNull();
  });
});
