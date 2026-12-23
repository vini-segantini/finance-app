'use client';

import { type ChangeEvent, type FormEvent, useRef, useState, useTransition } from 'react';
import {
  type ImportMode,
  MAX_BACKUP_JSON_BYTES,
  REPLACE_CONFIRMATION_WORD,
  buildBackupPayload,
} from '@/domain/backup';
import type { Card } from '@/domain/cards';
import type { Category } from '@/domain/categories';
import type { Transaction } from '@/domain/transactions';
import { importBackupJsonAction } from '@/app/actions';

interface BackupManagerProps {
  cards: Card[];
  categories: Category[];
  transactions: Transaction[];
  onFeedback: (feedback: { type: 'success' | 'error'; text: string }) => void;
}

export function BackupManager({
  cards,
  categories,
  transactions,
  onFeedback,
}: BackupManagerProps) {
  const [mode, setMode] = useState<ImportMode>('merge');
  const [rawJson, setRawJson] = useState<string>('');
  const [fileName, setFileName] = useState<string>('');
  const [confirmationText, setConfirmationText] = useState<string>('');
  const [isPending, startTransition] = useTransition();
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleExport() {
    const payload = buildBackupPayload(cards, categories, transactions);
    const jsonString = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'financas.json';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);

    onFeedback({
      type: 'success',
      text: 'Backup financas.json exportado com sucesso.',
    });
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      setRawJson('');
      setFileName('');
      return;
    }

    if (file.size > MAX_BACKUP_JSON_BYTES) {
      onFeedback({
        type: 'error',
        text: 'O arquivo selecionado excede o limite de 2 MB.',
      });
      setRawJson('');
      setFileName('');
      return;
    }

    try {
      const text = await file.text();
      setRawJson(text);
      setFileName(file.name);
    } catch {
      onFeedback({
        type: 'error',
        text: 'Não foi possível ler o arquivo selecionado.',
      });
      setRawJson('');
      setFileName('');
    }
  }

  function handleImportSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rawJson) {
      onFeedback({
        type: 'error',
        text: 'Selecione um arquivo JSON antes de importar.',
      });
      return;
    }

    startTransition(async () => {
      const result = await importBackupJsonAction({
        rawJson,
        mode,
        confirmationText,
      });

      if (result.ok) {
        onFeedback({ type: 'success', text: result.message });
        setRawJson('');
        setFileName('');
        setConfirmationText('');
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      } else {
        onFeedback({ type: 'error', text: result.error });
      }
    });
  }

  const canSubmit =
    Boolean(rawJson) &&
    !isPending &&
    (mode === 'merge' ||
      confirmationText.trim().toUpperCase() === REPLACE_CONFIRMATION_WORD);

  return (
    <section aria-label="Backup e migração JSON" className="backup-section">
      <hr className="divider" />
      <h2 className="section-title">Backup e migração (JSON)</h2>
      <p className="hint-text" style={{ marginTop: 0, marginBottom: 14 }}>
        Compatível com o arquivo <code>financas.json</code> do protótipo{' '}
        <code>app_financas.html</code>.
      </p>

      <button
        type="button"
        className="btn-secondary"
        onClick={handleExport}
        disabled={isPending}
      >
        Exportar financas.json
      </button>

      <form onSubmit={handleImportSubmit} className="backup-import-box">
        <div className="field">
          <label htmlFor="backup-json-file">Importar arquivo JSON</label>
          <input
            ref={fileInputRef}
            id="backup-json-file"
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            disabled={isPending}
          />
          {fileName && (
            <p className="field-hint" style={{ color: 'var(--ink-soft)' }}>
              Arquivo selecionado: <b>{fileName}</b>
            </p>
          )}
        </div>

        <fieldset className="scope-fieldset" style={{ marginTop: 0, marginBottom: 14 }}>
          <legend>Modo de importação</legend>
          <label className="scope-option">
            <input
              type="radio"
              name="import-mode"
              value="merge"
              checked={mode === 'merge'}
              onChange={() => {
                setMode('merge');
                setConfirmationText('');
              }}
              disabled={isPending}
            />
            <span>
              <b>Mesclar (padrão)</b> — mantém os dados atuais, cria cartões e
              categorias faltantes e ignora lançamentos duplicados.
            </span>
          </label>
          <label className="scope-option">
            <input
              type="radio"
              name="import-mode"
              value="replace"
              checked={mode === 'replace'}
              onChange={() => setMode('replace')}
              disabled={isPending}
            />
            <span>
              <b>Substituir tudo</b> — apaga lançamentos, cartões e categorias
              atuais da conta e importa o arquivo do zero.
            </span>
          </label>
        </fieldset>

        {mode === 'replace' && (
          <div className="field">
            <label htmlFor="confirm-replace-input">
              Digite {REPLACE_CONFIRMATION_WORD} para confirmar
            </label>
            <input
              id="confirm-replace-input"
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
          className={mode === 'replace' ? 'btn-modal-danger' : 'submit-btn'}
          style={{ width: '100%' }}
          disabled={!canSubmit}
        >
          {isPending
            ? 'Importando…'
            : mode === 'replace'
              ? 'Substituir dados com JSON'
              : 'Importar e mesclar JSON'}
        </button>
      </form>
    </section>
  );
}
