'use client';

import { useMemo, useState } from 'react';
import type { Card } from '@/domain/cards';
import type { Category } from '@/domain/categories';
import {
  type CsvExportScope,
  buildCsvFilename,
  buildTransactionsCsv,
  selectTransactionsForCsv,
} from '@/domain/csv';
import { formatMonthLabel } from '@/domain/dates';
import type { Transaction } from '@/domain/transactions';

export function triggerCsvDownload(csvContent: string, filename: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

interface CsvExportSectionProps {
  transactions: Transaction[];
  categoriesById: Map<string, Category>;
  cardsById: Map<string, Card>;
  selectedMonthKey: string;
  onFeedback: (feedback: { type: 'success' | 'error'; text: string }) => void;
}

export function CsvExportSection({
  transactions,
  categoriesById,
  cardsById,
  selectedMonthKey,
  onFeedback,
}: CsvExportSectionProps) {
  const [scope, setScope] = useState<CsvExportScope>('month');

  const monthTransactions = useMemo(
    () => selectTransactionsForCsv(transactions, 'month', selectedMonthKey),
    [selectedMonthKey, transactions],
  );

  const allTransactions = useMemo(
    () => selectTransactionsForCsv(transactions, 'all'),
    [transactions],
  );

  const activeTransactions =
    scope === 'month' ? monthTransactions : allTransactions;
  const monthLabel = formatMonthLabel(selectedMonthKey);

  function handleExportCsv() {
    if (activeTransactions.length === 0) {
      onFeedback({
        type: 'error',
        text: 'Não há lançamentos disponíveis para exportar no escopo selecionado.',
      });
      return;
    }

    const csv = buildTransactionsCsv(
      activeTransactions,
      categoriesById,
      cardsById,
    );
    const filename = buildCsvFilename(scope, selectedMonthKey);
    triggerCsvDownload(csv, filename);

    onFeedback({
      type: 'success',
      text: `CSV ${filename} exportado com ${activeTransactions.length} lançamento(s).`,
    });
  }

  return (
    <section aria-label="Exportação em CSV" className="backup-section">
      <p className="hint-text" style={{ marginTop: 0, marginBottom: 14 }}>
        Compatível com <b>Excel</b> e <b>Google Sheets</b> (UTF-8 com separador{' '}
        <code>;</code> e valores prontos para soma).
      </p>

      <fieldset
        className="scope-fieldset"
        style={{ marginTop: 0, marginBottom: 14 }}
      >
        <legend>Escopo da exportação</legend>
        <label className="scope-option">
          <input
            type="radio"
            name="csv-export-scope"
            value="month"
            checked={scope === 'month'}
            onChange={() => setScope('month')}
          />
          <span>
            <b>Mês selecionado ({monthLabel})</b> — {monthTransactions.length}{' '}
            lançamento(s).
          </span>
        </label>
        <label className="scope-option">
          <input
            type="radio"
            name="csv-export-scope"
            value="all"
            checked={scope === 'all'}
            onChange={() => setScope('all')}
          />
          <span>
            <b>Todos os lançamentos</b> — {allTransactions.length}{' '}
            lançamento(s).
          </span>
        </label>
      </fieldset>

      <button
        type="button"
        className="btn-secondary"
        onClick={handleExportCsv}
        disabled={activeTransactions.length === 0}
      >
        Exportar CSV
      </button>
    </section>
  );
}
