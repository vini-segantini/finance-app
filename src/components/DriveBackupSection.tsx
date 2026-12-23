'use client';

import { type FormEvent, useState, useTransition } from 'react';
import {
  type ImportMode,
  REPLACE_CONFIRMATION_WORD,
} from '@/domain/backup';
import {
  type DriveBackupStatus,
  formatLastSyncedAt,
} from '@/domain/drive-backup';
import {
  disconnectDriveBackupAction,
  restoreFromDriveAction,
  syncDriveBackupNowAction,
  toggleDriveAutoSyncAction,
} from '@/app/actions';

interface DriveBackupSectionProps {
  status: DriveBackupStatus;
  onFeedback: (feedback: { type: 'success' | 'error'; text: string }) => void;
}

export function DriveBackupSection({
  status,
  onFeedback,
}: DriveBackupSectionProps) {
  const [restoreMode, setRestoreMode] = useState<ImportMode>('merge');
  const [confirmationText, setConfirmationText] = useState('');
  const [showRestore, setShowRestore] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleSyncNow() {
    startTransition(async () => {
      const result = await syncDriveBackupNowAction();
      if (result.ok) {
        onFeedback({ type: 'success', text: result.message });
      } else {
        onFeedback({ type: 'error', text: result.error });
      }
    });
  }

  function handleToggleAutoSync(enabled: boolean) {
    startTransition(async () => {
      const result = await toggleDriveAutoSyncAction({ enabled });
      if (result.ok) {
        onFeedback({ type: 'success', text: result.message });
      } else {
        onFeedback({ type: 'error', text: result.error });
      }
    });
  }

  function handleDisconnect() {
    startTransition(async () => {
      const result = await disconnectDriveBackupAction();
      if (result.ok) {
        setShowRestore(false);
        setConfirmationText('');
        onFeedback({ type: 'success', text: result.message });
      } else {
        onFeedback({ type: 'error', text: result.error });
      }
    });
  }

  function handleRestoreSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      const result = await restoreFromDriveAction({
        mode: restoreMode,
        confirmationText,
      });

      if (result.ok) {
        setConfirmationText('');
        setShowRestore(false);
        onFeedback({ type: 'success', text: result.message });
      } else {
        onFeedback({ type: 'error', text: result.error });
      }
    });
  }

  const canRestore =
    !isPending &&
    (restoreMode === 'merge' ||
      confirmationText.trim().toUpperCase() === REPLACE_CONFIRMATION_WORD);

  return (
    <section
      aria-label="Backup automático no Google Drive"
      className="backup-section"
    >
      <hr className="divider" />
      <h2 className="section-title">Backup automático (Google Drive)</h2>
      <p className="hint-text" style={{ marginTop: 0, marginBottom: 12 }}>
        Mantém uma cópia atualizada em <code>{status.filePath}</code> usando o
        escopo restrito <code>drive.file</code> (acesso apenas aos arquivos
        criados pelo Livro-Caixa).
      </p>

      {!status.configured ? (
        <div className="drive-box">
          <p className="hint-text" style={{ margin: 0 }}>
            Integração com Google Drive ainda não configurada neste ambiente.
            Defina <code>GOOGLE_OAUTH_CLIENT_ID</code>,{' '}
            <code>GOOGLE_OAUTH_CLIENT_SECRET</code> e{' '}
            <code>DRIVE_TOKEN_ENCRYPTION_KEY</code> para ativar.
          </p>
        </div>
      ) : !status.connected ? (
        <div className="drive-box">
          <p className="hint-text" style={{ marginTop: 0, marginBottom: 12 }}>
            Conecte sua conta do Google Drive para sincronizar automaticamente
            após cada alteração e restaurar seus dados quando precisar.
          </p>
          <a href="/api/drive/connect" className="btn-secondary drive-link-btn">
            Conectar Google Drive
          </a>
        </div>
      ) : (
        <div className="drive-box">
          <div className="drive-status-header">
            <span className="badge gold">Conectado</span>
            <span className="drive-sync-meta">
              Último backup: <b>{formatLastSyncedAt(status.lastSyncedAt)}</b>
            </span>
          </div>

          {status.lastError && (
            <div
              className="alert alert-error"
              role="alert"
              style={{ marginTop: 10, marginBottom: 10 }}
            >
              {status.lastError}
              {status.lastError.toLowerCase().includes('reconect') && (
                <div style={{ marginTop: 8 }}>
                  <a
                    href="/api/drive/connect"
                    className="btn-secondary drive-link-btn"
                  >
                    Reconectar Google Drive
                  </a>
                </div>
              )}
            </div>
          )}

          <label className="drive-toggle-row">
            <input
              type="checkbox"
              checked={status.autoSyncEnabled}
              onChange={(e) => handleToggleAutoSync(e.target.checked)}
              disabled={isPending}
            />
            <span>Sincronizar automaticamente após alterações</span>
          </label>

          <div className="drive-actions-row">
            <button
              type="button"
              className="btn-secondary"
              onClick={handleSyncNow}
              disabled={isPending}
            >
              {isPending ? 'Aguarde…' : 'Sincronizar agora'}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setShowRestore((prev) => !prev)}
              disabled={isPending}
            >
              {showRestore ? 'Fechar restauração' : 'Restaurar do Google Drive'}
            </button>
            <button
              type="button"
              className="btn-ghost-danger"
              onClick={handleDisconnect}
              disabled={isPending}
            >
              Desconectar
            </button>
          </div>

          {showRestore && (
            <form onSubmit={handleRestoreSubmit} className="drive-restore-form">
              <fieldset
                className="scope-fieldset"
                style={{ marginTop: 0, marginBottom: 12 }}
              >
                <legend>Modo de restauração ({status.filePath})</legend>
                <label className="scope-option">
                  <input
                    type="radio"
                    name="drive-restore-mode"
                    value="merge"
                    checked={restoreMode === 'merge'}
                    onChange={() => {
                      setRestoreMode('merge');
                      setConfirmationText('');
                    }}
                    disabled={isPending}
                  />
                  <span>
                    <b>Mesclar (padrão)</b> — mantém os dados atuais, cria
                    cartões e categorias faltantes e ignora lançamentos
                    duplicados.
                  </span>
                </label>
                <label className="scope-option">
                  <input
                    type="radio"
                    name="drive-restore-mode"
                    value="replace"
                    checked={restoreMode === 'replace'}
                    onChange={() => setRestoreMode('replace')}
                    disabled={isPending}
                  />
                  <span>
                    <b>Substituir tudo</b> — apaga lançamentos, cartões e
                    categorias atuais da conta e restaura o arquivo do Drive do
                    zero.
                  </span>
                </label>
              </fieldset>

              {restoreMode === 'replace' && (
                <div className="field">
                  <label htmlFor="confirm-drive-replace-input">
                    Digite {REPLACE_CONFIRMATION_WORD} para confirmar
                  </label>
                  <input
                    id="confirm-drive-replace-input"
                    type="text"
                    value={confirmationText}
                    onChange={(e) => setConfirmationText(e.target.value)}
                    placeholder={REPLACE_CONFIRMATION_WORD}
                    autoComplete="off"
                    disabled={isPending}
                  />
                </div>
              )}

              <button
                type="submit"
                className={
                  restoreMode === 'replace' ? 'btn-modal-danger' : 'submit-btn'
                }
                style={{ width: '100%' }}
                disabled={!canRestore}
              >
                {isPending
                  ? 'Restaurando…'
                  : restoreMode === 'replace'
                    ? 'Substituir dados com backup do Drive'
                    : 'Restaurar e mesclar do Drive'}
              </button>
            </form>
          )}
        </div>
      )}
    </section>
  );
}
