import type { Card } from './cards';
import type { Category } from './categories';
import { monthKeyFromDate, shiftMonthKey } from './dates';
import type { Cents } from './money';
import {
  type MonthSummary,
  type Transaction,
  computeMonthSummary,
  sortTransactionsDesc,
} from './transactions';

export type SummaryScope = 'month' | 'total';

export function getScopedTransactions(
  transactions: Transaction[],
  scope: SummaryScope,
  selectedMonthKey: string,
): Transaction[] {
  if (scope === 'total') {
    return transactions;
  }
  return transactions.filter((t) => monthKeyFromDate(t.date) === selectedMonthKey);
}

export function computeScopedSummary(
  transactions: Transaction[],
  scope: SummaryScope,
  selectedMonthKey: string,
): MonthSummary {
  if (scope === 'month') {
    return computeMonthSummary(transactions, selectedMonthKey);
  }

  let incomeCents = 0n;
  let expenseCents = 0n;

  for (const t of transactions) {
    if (t.type === 'receita') {
      incomeCents += t.amountCents;
    } else {
      expenseCents += t.amountCents;
    }
  }

  const balanceCents = incomeCents - expenseCents;
  const savingsRatePercent =
    incomeCents > 0n
      ? Math.round((Number(balanceCents) / Number(incomeCents)) * 100)
      : null;

  return {
    incomeCents,
    expenseCents,
    balanceCents,
    savingsRatePercent,
  };
}

export interface CategoryExpenseSummary {
  categoryId: string;
  categoryName: string;
  totalCents: Cents;
  sharePercent: number;
  barWidthPercent: number;
  transactions: Transaction[];
}

export function computeExpensesByCategory(
  transactions: Transaction[],
  categoriesById: Map<string, Category>,
  scope: SummaryScope,
  selectedMonthKey: string,
): CategoryExpenseSummary[] {
  const scoped = getScopedTransactions(transactions, scope, selectedMonthKey);
  const grouped = new Map<string, { totalCents: Cents; items: Transaction[] }>();
  let totalExpensesCents = 0n;

  for (const t of scoped) {
    if (t.type !== 'despesa') continue;
    totalExpensesCents += t.amountCents;
    const entry = grouped.get(t.categoryId);
    if (entry) {
      entry.totalCents += t.amountCents;
      entry.items.push(t);
    } else {
      grouped.set(t.categoryId, { totalCents: t.amountCents, items: [t] });
    }
  }

  const rows = Array.from(grouped.entries()).map(([categoryId, entry]) => ({
    categoryId,
    categoryName: categoriesById.get(categoryId)?.name ?? 'Sem categoria',
    totalCents: entry.totalCents,
    transactions: sortTransactionsDesc(entry.items),
  }));

  rows.sort((a, b) => {
    if (b.totalCents !== a.totalCents) {
      return b.totalCents > a.totalCents ? 1 : -1;
    }
    return a.categoryName.localeCompare(b.categoryName, 'pt-BR');
  });

  const maxCents = rows[0]?.totalCents ?? 0n;

  return rows.map((row) => ({
    ...row,
    sharePercent:
      totalExpensesCents > 0n
        ? Number((row.totalCents * 100n + totalExpensesCents / 2n) / totalExpensesCents)
        : 0,
    barWidthPercent:
      maxCents > 0n
        ? Number((row.totalCents * 100n + maxCents / 2n) / maxCents)
        : 0,
  }));
}

export interface CardExpenseSummary {
  cardId: string | null;
  cardName: string;
  totalCents: Cents;
  isRemoved: boolean;
}

const REMOVED_CARD_KEY = '__removed_card__';

export function computeExpensesByCard(
  transactions: Transaction[],
  cardsById: Map<string, Card>,
  scope: SummaryScope,
  selectedMonthKey: string,
): CardExpenseSummary[] {
  const scoped = getScopedTransactions(transactions, scope, selectedMonthKey);
  const totals = new Map<string, Cents>();

  for (const t of scoped) {
    if (t.type !== 'despesa' || t.method !== 'cartao') continue;
    const key = t.cardId ?? REMOVED_CARD_KEY;
    totals.set(key, (totals.get(key) ?? 0n) + t.amountCents);
  }

  const rows: CardExpenseSummary[] = Array.from(totals.entries()).map(
    ([key, totalCents]) => {
      if (key === REMOVED_CARD_KEY) {
        return {
          cardId: null,
          cardName: 'Cartão removido',
          totalCents,
          isRemoved: true,
        };
      }
      const card = cardsById.get(key);
      return {
        cardId: key,
        cardName: card ? card.name : 'Cartão removido',
        totalCents,
        isRemoved: !card,
      };
    },
  );

  rows.sort((a, b) => {
    if (b.totalCents !== a.totalCents) {
      return b.totalCents > a.totalCents ? 1 : -1;
    }
    return a.cardName.localeCompare(b.cardName, 'pt-BR');
  });

  return rows;
}

export interface FutureInstallmentMonth {
  monthKey: string;
  totalCents: Cents;
}

export interface FutureInstallmentsProjection {
  months: FutureInstallmentMonth[];
  totalCommittedCents: Cents;
}

export function computeFutureInstallmentsProjection(
  transactions: Transaction[],
  selectedMonthKey: string,
  horizonMonths = 6,
): FutureInstallmentsProjection {
  const monthsKeys: string[] = [];
  for (let i = 1; i <= horizonMonths; i += 1) {
    monthsKeys.push(shiftMonthKey(selectedMonthKey, i));
  }

  const monthTotals = new Map<string, Cents>(monthsKeys.map((m) => [m, 0n]));
  let totalCommittedCents = 0n;

  for (const t of transactions) {
    if (t.installmentTotal <= 1) continue;
    const txnMonth = monthKeyFromDate(t.date);
    if (txnMonth <= selectedMonthKey) continue;

    totalCommittedCents += t.amountCents;

    const current = monthTotals.get(txnMonth);
    if (current !== undefined) {
      monthTotals.set(txnMonth, current + t.amountCents);
    }
  }

  return {
    months: monthsKeys.map((monthKey) => ({
      monthKey,
      totalCents: monthTotals.get(monthKey) ?? 0n,
    })),
    totalCommittedCents,
  };
}
