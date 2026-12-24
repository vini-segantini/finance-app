'use client';

import { useMemo, useState } from 'react';
import type { Card } from '@/domain/cards';
import type { Category } from '@/domain/categories';
import { buildCsvFilename, buildTransactionsCsv } from '@/domain/csv';
import { formatDateShort, formatMonthLabel, monthKeyFromDate } from '@/domain/dates';
import {
  type ExtratoFilters,
  type Transaction,
  filterMonthTransactions,
  groupTransactionsByDate,
} from '@/domain/transactions';
import { triggerCsvDownload } from './CsvExportSection';
import { TransactionRow } from './TransactionRow';

interface ExtratoViewProps {
  selectedMonthKey: string;
  cards: Card[];
  categories: Category[];
  transactions: Transaction[];
  categoriesById: Map<string, Category>;
  cardsById: Map<string, Card>;
  onEdit: (transaction: Transaction) => void;
  onDelete: (transaction: Transaction) => void;
  onFeedback: (feedback: { type: 'success' | 'error'; text: string }) => void;
}

const DEFAULT_FILTERS: ExtratoFilters = {
  type: 'all',
  categoryId: 'all',
  method: 'all',
};

export function ExtratoView({
  selectedMonthKey,
  cards,
  categories,
  transactions,
  categoriesById,
  cardsById,
  onEdit,
  onDelete,
  onFeedback,
}: ExtratoViewProps) {
  const [filters, setFilters] = useState<ExtratoFilters>(DEFAULT_FILTERS);

  const hasRemovedCardInMonth = useMemo(
    () =>
      transactions.some(
        (t) =>
          monthKeyFromDate(t.date) === selectedMonthKey &&
          t.method === 'cartao' &&
          t.cardId === null,
      ),
    [selectedMonthKey, transactions],
  );

  const filteredCategories = useMemo(() => {
    if (filters.type === 'all') return categories;
    return categories.filter((c) => c.type === filters.type);
  }, [categories, filters.type]);

  const effectiveFilters: ExtratoFilters = useMemo(() => {
    const categoryValid =
      filters.categoryId === 'all' ||
      filteredCategories.some((c) => c.id === filters.categoryId);
    const methodValid =
      filters.method === 'all' ||
      filters.method === 'dinheiro' ||
      filters.method === 'debito' ||
      (filters.method === 'removed_card' && hasRemovedCardInMonth) ||
      (filters.method.startsWith('card:') &&
        cards.some((c) => c.id === filters.method.slice(5)));

    return {
      type: filters.type,
      categoryId: categoryValid ? filters.categoryId : 'all',
      method: methodValid ? filters.method : 'all',
    };
  }, [cards, filteredCategories, filters, hasRemovedCardInMonth]);

  const filtered = useMemo(
    () => filterMonthTransactions(transactions, selectedMonthKey, effectiveFilters),
    [effectiveFilters, selectedMonthKey, transactions],
  );

  const dayGroups = useMemo(
    () => groupTransactionsByDate(filtered),
    [filtered],
  );

  const hasActiveFilter =
    effectiveFilters.type !== 'all' ||
    effectiveFilters.categoryId !== 'all' ||
    effectiveFilters.method !== 'all';

  function handleExportExtratoCsv() {
    if (filtered.length === 0) {
      return;
    }

    const csv = buildTransactionsCsv(filtered, categoriesById, cardsById);
    const filename = buildCsvFilename('month', selectedMonthKey);
    triggerCsvDownload(csv, filename);

    onFeedback({
      type: 'success',
      text: `CSV ${filename} exportado com ${filtered.length} lançamento(s).`,
    });
  }

  return (
    <section aria-label="Extrato mensal">
      <div className="filter-bar">
        <select
          aria-label="Filtrar por tipo"
          value={effectiveFilters.type}
          onChange={(e) =>
            setFilters((prev) => ({
              ...prev,
              type: e.target.value as ExtratoFilters['type'],
            }))
          }
        >
          <option value="all">Todos os tipos</option>
          <option value="despesa">Despesas</option>
          <option value="receita">Receitas</option>
        </select>

        <select
          aria-label="Filtrar por categoria"
          value={effectiveFilters.categoryId}
          onChange={(e) =>
            setFilters((prev) => ({
              ...prev,
              categoryId: e.target.value,
            }))
          }
        >
          <option value="all">Todas categorias</option>
          {filteredCategories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filtrar por forma de pagamento"
          value={effectiveFilters.method}
          onChange={(e) =>
            setFilters((prev) => ({
              ...prev,
              method: e.target.value as ExtratoFilters['method'],
            }))
          }
        >
          <option value="all">Todas formas</option>
          <option value="dinheiro">Dinheiro</option>
          <option value="debito">Débito</option>
          {cards.map((card) => (
            <option key={card.id} value={`card:${card.id}`}>
              {card.name}
            </option>
          ))}
          {hasRemovedCardInMonth && (
            <option value="removed_card">Cartão removido</option>
          )}
        </select>

        <div className="filter-actions">
          {hasActiveFilter ? (
            <button
              type="button"
              className="filter-clear"
              onClick={() => setFilters(DEFAULT_FILTERS)}
            >
              Limpar
            </button>
          ) : (
            <span />
          )}

          <button
            type="button"
            className="filter-export-btn"
            onClick={handleExportExtratoCsv}
            disabled={filtered.length === 0}
          >
            Exportar CSV
          </button>
        </div>
      </div>

      {dayGroups.length > 0 ? (
        <div className="ledger-list">
          {dayGroups.map((group) => (
            <div key={group.date}>
              <div className="day-group-label">
                {formatDateShort(group.date)}
              </div>
              {group.items.map((txn) => (
                <TransactionRow
                  key={txn.id}
                  transaction={txn}
                  categoriesById={categoriesById}
                  cardsById={cardsById}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              ))}
            </div>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <p className="empty-state-title">Nada encontrado</p>
          <p>
            Nenhum registro{' '}
            {hasActiveFilter ? 'para os filtros selecionados em ' : 'em '}
            {formatMonthLabel(selectedMonthKey)}.
          </p>
        </div>
      )}
    </section>
  );
}
