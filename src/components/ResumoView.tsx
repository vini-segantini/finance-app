'use client';

import { useMemo, useState } from 'react';
import { computeMonthOverMonthDeltas } from '@/domain/analytics';
import type { Card } from '@/domain/cards';
import type { Category } from '@/domain/categories';
import { formatMonthLabel, formatMonthShortLabel } from '@/domain/dates';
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

function DeltaBadge({
  delta,
  invertPolarity = false,
  previousMonthShort,
}: {
  delta: number | null | undefined;
  invertPolarity?: boolean;
  previousMonthShort: string;
}) {
  if (delta === null || delta === undefined) {
    return null;
  }

  let tone: 'positive' | 'negative' | 'neutral' = 'neutral';
  if (delta > 0) {
    tone = invertPolarity ? 'negative' : 'positive';
  } else if (delta < 0) {
    tone = invertPolarity ? 'positive' : 'negative';
  }

  const label =
    delta > 0 ? `↑ +${delta}%` : delta < 0 ? `↓ ${delta}%` : '0%';

  return (
    <span
      className={`delta-badge delta-badge-${tone} mono`}
      title={`Variação vs. ${previousMonthShort}`}
      aria-label={`Variação de ${delta > 0 ? `+${delta}` : delta}% em relação a ${previousMonthShort}`}
    >
      {label}
    </span>
  );
}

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

  const deltas = useMemo(
    () =>
      scope === 'month'
        ? computeMonthOverMonthDeltas(transactions, selectedMonthKey)
        : null,
    [scope, selectedMonthKey, transactions],
  );

  const previousMonthShort = deltas
    ? formatMonthShortLabel(deltas.previousMonthKey)
    : '';

  const isTotal = scope === 'total';

  return (
    <section aria-label="Resumo financeiro">
      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-card-top">
            <div className="stat-label">Entradas</div>
            {deltas && (
              <DeltaBadge
                delta={deltas.incomeDeltaPercent}
                previousMonthShort={previousMonthShort}
              />
            )}
          </div>
          <div className="stat-value mono" style={{ color: 'var(--income)' }}>
            {formatCentsToBrl(summary.incomeCents)}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-card-top">
            <div className="stat-label">Saídas</div>
            {deltas && (
              <DeltaBadge
                delta={deltas.expenseDeltaPercent}
                invertPolarity
                previousMonthShort={previousMonthShort}
              />
            )}
          </div>
          <div className="stat-value mono" style={{ color: 'var(--expense)' }}>
            {formatCentsToBrl(summary.expenseCents)}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-card-top">
            <div className="stat-label">Saldo</div>
            {deltas && (
              <DeltaBadge
                delta={deltas.balanceDeltaPercent}
                previousMonthShort={previousMonthShort}
              />
            )}
          </div>
          <div className="stat-value mono">
            {formatCentsToBrl(summary.balanceCents)}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-card-top">
            <div className="stat-label">Taxa de poupança</div>
          </div>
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
            const catDelta = deltas?.categoryDeltas.get(item.categoryId);
            const shareLabel =
              item.sharePercent === 0 && item.totalCents > 0n
                ? '<1%'
                : `${item.sharePercent}%`;
            const panelId = `cat-dropdown-${item.categoryId}`;
            const countLabel =
              item.transactions.length === 1
                ? '1 lançamento'
                : `${item.transactions.length} lançamentos`;
            return (
              <div
                key={item.categoryId}
                className={`bar-row${expanded ? ' is-expanded' : ''}`}
              >
                <button
                  type="button"
                  className="bar-head cat-toggle"
                  aria-expanded={expanded}
                  aria-controls={panelId}
                  onClick={() =>
                    setExpandedCategoryId((prev) =>
                      prev === item.categoryId ? null : item.categoryId,
                    )
                  }
                >
                  <span className="bar-head-top">
                    <span className="bar-cat-title-wrap">
                      <span className="cat-arrow" aria-hidden="true">
                        {expanded ? '▾' : '▸'}
                      </span>
                      <span className="bar-cat-name">{item.categoryName}</span>
                    </span>
                    <span className="mono bar-cat-value">
                      {formatCentsToBrl(item.totalCents)}
                    </span>
                  </span>
                  <span className="bar-head-meta">
                    <span className="cat-share mono">{shareLabel} do total</span>
                    {deltas && (
                      <DeltaBadge
                        delta={catDelta}
                        invertPolarity
                        previousMonthShort={previousMonthShort}
                      />
                    )}
                  </span>
                </button>
                <div className="bar-track" aria-hidden="true">
                  <div
                    className="bar-fill"
                    style={{ width: `${item.barWidthPercent}%` }}
                  />
                </div>
                {expanded && (
                  <div
                    id={panelId}
                    className="cat-dropdown"
                    role="region"
                    aria-label={`Lançamentos de ${item.categoryName}`}
                  >
                    <div className="cat-dropdown-header">
                      <span>{countLabel}</span>
                    </div>
                    <div className="cat-dropdown-list">
                      {item.transactions.map((txn) => (
                        <TransactionRow
                          key={txn.id}
                          transaction={txn}
                          categoriesById={categoriesById}
                          cardsById={cardsById}
                          onEdit={onEdit}
                          onDelete={onDelete}
                          hideCategoryBadge
                        />
                      ))}
                    </div>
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
