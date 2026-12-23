'use client';

import { useMemo, useState } from 'react';
import type { Card } from '@/domain/cards';
import type { Category } from '@/domain/categories';
import { formatMonthLabel } from '@/domain/dates';
import { formatCentsToBrl } from '@/domain/money';
import {
  type SummaryScope,
  computeExpensesByCard,
  computeExpensesByCategory,
  computeFutureInstallmentsProjection,
  computeScopedSummary,
} from '@/domain/summary';
import type { Transaction } from '@/domain/transactions';
import { TransactionRow } from './TransactionRow';

interface ResumoViewProps {
  scope: SummaryScope;
  selectedMonthKey: string;
  transactions: Transaction[];
  categoriesById: Map<string, Category>;
  cardsById: Map<string, Card>;
  onEdit: (txn: Transaction) => void;
  onDelete: (txn: Transaction) => void;
}

export function ResumoView({
  scope,
  selectedMonthKey,
  transactions,
  categoriesById,
  cardsById,
  onEdit,
  onDelete,
}: ResumoViewProps) {
  const [expandedCategoryId, setExpandedCategoryId] = useState<string | null>(
    null,
  );

  const summary = useMemo(
    () => computeScopedSummary(transactions, scope, selectedMonthKey),
    [scope, selectedMonthKey, transactions],
  );

  const expensesByCategory = useMemo(
    () =>
      computeExpensesByCategory(
        transactions,
        categoriesById,
        scope,
        selectedMonthKey,
      ),
    [categoriesById, scope, selectedMonthKey, transactions],
  );

  const expensesByCard = useMemo(
    () =>
      computeExpensesByCard(transactions, cardsById, scope, selectedMonthKey),
    [cardsById, scope, selectedMonthKey, transactions],
  );

  const futureProjection = useMemo(
    () => computeFutureInstallmentsProjection(transactions, selectedMonthKey, 6),
    [selectedMonthKey, transactions],
  );

  const isTotal = scope === 'total';

  return (
    <section aria-label="Resumo financeiro">
      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">Entradas</div>
          <div className="stat-value mono" style={{ color: 'var(--income)' }}>
            {formatCentsToBrl(summary.incomeCents)}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Saídas</div>
          <div className="stat-value mono" style={{ color: 'var(--expense)' }}>
            {formatCentsToBrl(summary.expenseCents)}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Saldo</div>
          <div className="stat-value mono">
            {formatCentsToBrl(summary.balanceCents)}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Taxa de poupança</div>
          <div className="stat-value mono">
            {summary.savingsRatePercent === null
              ? '—'
              : `${summary.savingsRatePercent}%`}
          </div>
        </div>
      </div>

      <h2 className="section-title">Gastos por categoria</h2>
      {expensesByCategory.length > 0 ? (
        <div>
          {expensesByCategory.map((item) => {
            const expanded = expandedCategoryId === item.categoryId;
            return (
              <div key={item.categoryId} className="bar-row">
                <button
                  type="button"
                  className="bar-head cat-toggle"
                  aria-expanded={expanded}
                  onClick={() =>
                    setExpandedCategoryId((prev) =>
                      prev === item.categoryId ? null : item.categoryId,
                    )
                  }
                >
                  <span>
                    {item.categoryName}
                    <span className="cat-arrow" aria-hidden="true">
                      {expanded ? '▾' : '▸'}
                    </span>
                  </span>
                  <span className="mono">{formatCentsToBrl(item.totalCents)}</span>
                </button>
                <div className="bar-track" aria-hidden="true">
                  <div
                    className="bar-fill"
                    style={{ width: `${item.barWidthPercent}%` }}
                  />
                </div>
                {expanded && (
                  <div className="ledger-list" style={{ marginTop: 6 }}>
                    {item.transactions.map((txn) => (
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
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="empty-state" style={{ padding: '16px 0' }}>
          Sem despesas {isTotal ? 'registradas' : 'neste mês'}.
        </div>
      )}

      <h2 className="section-title">Gastos por cartão</h2>
      {expensesByCard.length > 0 ? (
        <div className="ledger-list">
          {expensesByCard.map((item) => (
            <div
              key={item.cardId ?? 'removed-card'}
              className="summary-card-row"
            >
              <span className={item.isRemoved ? 'summary-card-muted' : 'summary-card-name'}>
                {item.cardName}
              </span>
              <span className="mono">{formatCentsToBrl(item.totalCents)}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="empty-state" style={{ padding: '16px 0' }}>
          Nenhuma compra no cartão {isTotal ? 'registrada' : 'neste mês'}.
        </div>
      )}

      <h2 className="section-title">Parcelas futuras (próximos 6 meses)</h2>
      <div className="ledger-list">
        {futureProjection.months.map((m) => (
          <div key={m.monthKey} className="future-row">
            <span className="future-month">{formatMonthLabel(m.monthKey)}</span>
            <span className="mono">{formatCentsToBrl(m.totalCents)}</span>
          </div>
        ))}
      </div>
      <p className="hint-text">
        Total já comprometido em parcelas futuras:{' '}
        <b className="mono" style={{ color: 'var(--ink)' }}>
          {formatCentsToBrl(futureProjection.totalCommittedCents)}
        </b>
      </p>
    </section>
  );
}
