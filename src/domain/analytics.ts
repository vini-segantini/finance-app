import type { Category } from './categories';
import {
  formatMonthShortLabel,
  monthKeyFromDate,
  shiftMonthKey,
} from './dates';
import type { Cents } from './money';
import { type SummaryScope, getScopedTransactions } from './summary';
import { type Transaction, computeMonthSummary } from './transactions';

export type AnalyticsRangeMonths = 3 | 6 | 12;

export const OTHER_CATEGORY_ID = '__other__';
export const OTHER_CATEGORY_NAME = 'Outras';

/**
 * Gera a janela cronológica de `monthsCount` meses encerrando em `anchorMonthKey`.
 */
export function buildMonthWindow(
  anchorMonthKey: string,
  monthsCount: number,
): string[] {
  if (!Number.isInteger(monthsCount) || monthsCount < 1) {
    throw new Error('A janela de meses deve ser um inteiro positivo.');
  }

  const months: string[] = [];
  for (let offset = -(monthsCount - 1); offset <= 0; offset += 1) {
    months.push(shiftMonthKey(anchorMonthKey, offset));
  }
  return months;
}

/**
 * Calcula a variação percentual arredondada entre o valor atual e o anterior.
 * Retorna `null` quando o valor anterior é zero para evitar divisões por zero.
 */
export function computeDeltaPercent(
  currentCents: Cents,
  previousCents: Cents,
): number | null {
  if (previousCents === 0n) {
    return null;
  }

  const delta = currentCents - previousCents;
  const absPrevious = previousCents < 0n ? -previousCents : previousCents;
  const raw = Math.round((Number(delta) / Number(absPrevious)) * 100);
  return Object.is(raw, -0) ? 0 : raw;
}

export interface MonthlySeriesPoint {
  monthKey: string;
  shortLabel: string;
  incomeCents: Cents;
  expenseCents: Cents;
  balanceCents: Cents;
}

/**
 * Calcula a série mensal de entradas, saídas e saldo para a janela selecionada (3M, 6M, 12M).
 */
export function computeMonthlySeries(
  transactions: Transaction[],
  anchorMonthKey: string,
  monthsCount: AnalyticsRangeMonths,
): MonthlySeriesPoint[] {
  const windowKeys = buildMonthWindow(anchorMonthKey, monthsCount);
  const totalsByMonth = new Map<
    string,
    { incomeCents: Cents; expenseCents: Cents }
  >(windowKeys.map((key) => [key, { incomeCents: 0n, expenseCents: 0n }]));

  for (const t of transactions) {
    const key = monthKeyFromDate(t.date);
    const bucket = totalsByMonth.get(key);
    if (!bucket) continue;

    if (t.type === 'receita') {
      bucket.incomeCents += t.amountCents;
    } else {
      bucket.expenseCents += t.amountCents;
    }
  }

  return windowKeys.map((monthKey) => {
    const bucket = totalsByMonth.get(monthKey) ?? {
      incomeCents: 0n,
      expenseCents: 0n,
    };
    return {
      monthKey,
      shortLabel: formatMonthShortLabel(monthKey),
      incomeCents: bucket.incomeCents,
      expenseCents: bucket.expenseCents,
      balanceCents: bucket.incomeCents - bucket.expenseCents,
    };
  });
}

export interface MonthOverMonthDeltas {
  previousMonthKey: string;
  incomeDeltaPercent: number | null;
  expenseDeltaPercent: number | null;
  balanceDeltaPercent: number | null;
  categoryDeltas: Map<string, number | null>;
}

/**
 * Calcula a variação percentual do mês selecionado em relação ao mês imediatamente anterior,
 * tanto para os totais gerais quanto para cada categoria de despesa.
 */
export function computeMonthOverMonthDeltas(
  transactions: Transaction[],
  selectedMonthKey: string,
): MonthOverMonthDeltas {
  const previousMonthKey = shiftMonthKey(selectedMonthKey, -1);
  const currentSummary = computeMonthSummary(transactions, selectedMonthKey);
  const previousSummary = computeMonthSummary(transactions, previousMonthKey);

  const currentByCategory = new Map<string, Cents>();
  const previousByCategory = new Map<string, Cents>();

  for (const t of transactions) {
    if (t.type !== 'despesa') continue;
    const key = monthKeyFromDate(t.date);
    if (key === selectedMonthKey) {
      currentByCategory.set(
        t.categoryId,
        (currentByCategory.get(t.categoryId) ?? 0n) + t.amountCents,
      );
    } else if (key === previousMonthKey) {
      previousByCategory.set(
        t.categoryId,
        (previousByCategory.get(t.categoryId) ?? 0n) + t.amountCents,
      );
    }
  }

  const categoryDeltas = new Map<string, number | null>();
  for (const [categoryId, currentCents] of currentByCategory.entries()) {
    const previousCents = previousByCategory.get(categoryId) ?? 0n;
    categoryDeltas.set(
      categoryId,
      computeDeltaPercent(currentCents, previousCents),
    );
  }

  return {
    previousMonthKey,
    incomeDeltaPercent: computeDeltaPercent(
      currentSummary.incomeCents,
      previousSummary.incomeCents,
    ),
    expenseDeltaPercent: computeDeltaPercent(
      currentSummary.expenseCents,
      previousSummary.expenseCents,
    ),
    balanceDeltaPercent: computeDeltaPercent(
      currentSummary.balanceCents,
      previousSummary.balanceCents,
    ),
    categoryDeltas,
  };
}

export interface CategoryStackSeriesItem {
  categoryId: string;
  categoryName: string;
  totalCents: Cents;
  isOther: boolean;
}

export interface MonthlyCategoryStackSegment {
  categoryId: string;
  categoryName: string;
  amountCents: Cents;
  isOther: boolean;
}

export interface MonthlyCategoryStackPoint {
  monthKey: string;
  shortLabel: string;
  totalCents: Cents;
  segments: MonthlyCategoryStackSegment[];
}

export interface MonthlyCategoryStack {
  categories: CategoryStackSeriesItem[];
  months: MonthlyCategoryStackPoint[];
  maxMonthTotalCents: Cents;
}

/**
 * Calcula a composição mensal de despesas empilhadas por categoria (Top N + "Outras").
 */
export function computeMonthlyCategoryStack(
  transactions: Transaction[],
  categoriesById: Map<string, Category>,
  anchorMonthKey: string,
  monthsCount: AnalyticsRangeMonths,
  topN = 5,
): MonthlyCategoryStack {
  const windowKeys = buildMonthWindow(anchorMonthKey, monthsCount);
  const windowSet = new Set(windowKeys);

  const totalByCategory = new Map<string, Cents>();
  const monthlyCategoryTotals = new Map<string, Map<string, Cents>>(
    windowKeys.map((key) => [key, new Map<string, Cents>()]),
  );

  for (const t of transactions) {
    if (t.type !== 'despesa') continue;
    const key = monthKeyFromDate(t.date);
    if (!windowSet.has(key)) continue;

    totalByCategory.set(
      t.categoryId,
      (totalByCategory.get(t.categoryId) ?? 0n) + t.amountCents,
    );

    const monthMap = monthlyCategoryTotals.get(key);
    if (monthMap) {
      monthMap.set(
        t.categoryId,
        (monthMap.get(t.categoryId) ?? 0n) + t.amountCents,
      );
    }
  }

  const ranked = Array.from(totalByCategory.entries())
    .map(([categoryId, totalCents]) => ({
      categoryId,
      categoryName: categoriesById.get(categoryId)?.name ?? 'Sem categoria',
      totalCents,
    }))
    .sort((a, b) => {
      if (b.totalCents !== a.totalCents) {
        return b.totalCents > a.totalCents ? 1 : -1;
      }
      return a.categoryName.localeCompare(b.categoryName, 'pt-BR');
    });

  const topCategories = ranked.slice(0, topN);
  const restCategories = ranked.slice(topN);
  const topIds = new Set(topCategories.map((c) => c.categoryId));

  const categories: CategoryStackSeriesItem[] = topCategories.map((c) => ({
    ...c,
    isOther: false,
  }));

  if (restCategories.length > 0) {
    const otherTotal = restCategories.reduce(
      (acc, item) => acc + item.totalCents,
      0n,
    );
    categories.push({
      categoryId: OTHER_CATEGORY_ID,
      categoryName: OTHER_CATEGORY_NAME,
      totalCents: otherTotal,
      isOther: true,
    });
  }

  let maxMonthTotalCents = 0n;

  const months: MonthlyCategoryStackPoint[] = windowKeys.map((monthKey) => {
    const monthMap = monthlyCategoryTotals.get(monthKey) ?? new Map<string, Cents>();
    const segments: MonthlyCategoryStackSegment[] = [];
    let monthTotal = 0n;
    let otherAmount = 0n;

    for (const [catId, amountCents] of monthMap.entries()) {
      monthTotal += amountCents;
      if (!topIds.has(catId)) {
        otherAmount += amountCents;
      }
    }

    for (const cat of topCategories) {
      const amountCents = monthMap.get(cat.categoryId) ?? 0n;
      if (amountCents > 0n) {
        segments.push({
          categoryId: cat.categoryId,
          categoryName: cat.categoryName,
          amountCents,
          isOther: false,
        });
      }
    }

    if (otherAmount > 0n) {
      segments.push({
        categoryId: OTHER_CATEGORY_ID,
        categoryName: OTHER_CATEGORY_NAME,
        amountCents: otherAmount,
        isOther: true,
      });
    }

    if (monthTotal > maxMonthTotalCents) {
      maxMonthTotalCents = monthTotal;
    }

    return {
      monthKey,
      shortLabel: formatMonthShortLabel(monthKey),
      totalCents: monthTotal,
      segments,
    };
  });

  return {
    categories,
    months,
    maxMonthTotalCents,
  };
}

export interface CategoryOption {
  categoryId: string;
  categoryName: string;
  totalCents: Cents;
}

/**
 * Lista as categorias de despesa que possuem gasto na janela selecionada,
 * ordenadas do maior gasto para o menor.
 */
export function listActiveExpenseCategoriesInWindow(
  transactions: Transaction[],
  categoriesById: Map<string, Category>,
  anchorMonthKey: string,
  monthsCount: AnalyticsRangeMonths,
): CategoryOption[] {
  const windowSet = new Set(buildMonthWindow(anchorMonthKey, monthsCount));
  const totals = new Map<string, Cents>();

  for (const t of transactions) {
    if (t.type !== 'despesa') continue;
    if (!windowSet.has(monthKeyFromDate(t.date))) continue;
    totals.set(t.categoryId, (totals.get(t.categoryId) ?? 0n) + t.amountCents);
  }

  return Array.from(totals.entries())
    .map(([categoryId, totalCents]) => ({
      categoryId,
      categoryName: categoriesById.get(categoryId)?.name ?? 'Sem categoria',
      totalCents,
    }))
    .sort((a, b) => {
      if (b.totalCents !== a.totalCents) {
        return b.totalCents > a.totalCents ? 1 : -1;
      }
      return a.categoryName.localeCompare(b.categoryName, 'pt-BR');
    });
}

export interface CategoryTrendPoint {
  monthKey: string;
  shortLabel: string;
  amountCents: Cents;
  isPeak: boolean;
  isMin: boolean;
}

export interface CategoryTrend {
  categoryId: string;
  categoryName: string;
  points: CategoryTrendPoint[];
  totalCents: Cents;
  averageCents: Cents;
  peakPoint: CategoryTrendPoint | null;
  minPoint: CategoryTrendPoint | null;
}

/**
 * Calcula a flutuação mensal de uma categoria de despesa na janela selecionada,
 * incluindo média mensal, mês de pico e mês mínimo.
 */
export function computeCategoryTrend(
  transactions: Transaction[],
  categoriesById: Map<string, Category>,
  categoryId: string,
  anchorMonthKey: string,
  monthsCount: AnalyticsRangeMonths,
): CategoryTrend {
  const windowKeys = buildMonthWindow(anchorMonthKey, monthsCount);
  const byMonth = new Map<string, Cents>(windowKeys.map((key) => [key, 0n]));

  for (const t of transactions) {
    if (t.type !== 'despesa' || t.categoryId !== categoryId) continue;
    const key = monthKeyFromDate(t.date);
    const current = byMonth.get(key);
    if (current !== undefined) {
      byMonth.set(key, current + t.amountCents);
    }
  }

  let totalCents = 0n;
  let maxCents = -1n;
  let minCents: Cents | null = null;
  let peakIndex = -1;
  let minIndex = -1;

  const rawPoints = windowKeys.map((monthKey, idx) => {
    const amountCents = byMonth.get(monthKey) ?? 0n;
    totalCents += amountCents;
    if (amountCents > maxCents) {
      maxCents = amountCents;
      peakIndex = idx;
    }
    if (minCents === null || amountCents < minCents) {
      minCents = amountCents;
      minIndex = idx;
    }
    return {
      monthKey,
      shortLabel: formatMonthShortLabel(monthKey),
      amountCents,
    };
  });

  const hasData = totalCents > 0n;
  const hasVariation = hasData && minCents !== null && maxCents > minCents;

  const points: CategoryTrendPoint[] = rawPoints.map((pt, idx) => ({
    ...pt,
    isPeak: hasData && idx === peakIndex,
    isMin: hasVariation && idx === minIndex,
  }));

  const countBig = BigInt(monthsCount);
  const averageCents = (totalCents + countBig / 2n) / countBig;

  return {
    categoryId,
    categoryName: categoriesById.get(categoryId)?.name ?? 'Sem categoria',
    points,
    totalCents,
    averageCents,
    peakPoint: hasData && peakIndex >= 0 ? (points[peakIndex] ?? null) : null,
    minPoint: hasVariation && minIndex >= 0 ? (points[minIndex] ?? null) : null,
  };
}

export interface CategoryDonutSlice {
  categoryId: string;
  categoryName: string;
  totalCents: Cents;
  sharePercent: number;
  isOther: boolean;
}

export interface CategoryDonut {
  totalExpenseCents: Cents;
  slices: CategoryDonutSlice[];
}

/**
 * Calcula a distribuição percentual de despesas por categoria para o gráfico de rosca (Donut),
 * agrupando categorias além do `topN` em "Outras".
 */
export function computeCategoryDonut(
  transactions: Transaction[],
  categoriesById: Map<string, Category>,
  scope: SummaryScope,
  selectedMonthKey: string,
  topN = 6,
): CategoryDonut {
  const scoped = getScopedTransactions(transactions, scope, selectedMonthKey);
  const totals = new Map<string, Cents>();
  let totalExpenseCents = 0n;

  for (const t of scoped) {
    if (t.type !== 'despesa') continue;
    totalExpenseCents += t.amountCents;
    totals.set(t.categoryId, (totals.get(t.categoryId) ?? 0n) + t.amountCents);
  }

  if (totalExpenseCents === 0n) {
    return { totalExpenseCents: 0n, slices: [] };
  }

  const ranked = Array.from(totals.entries())
    .map(([categoryId, totalCents]) => ({
      categoryId,
      categoryName: categoriesById.get(categoryId)?.name ?? 'Sem categoria',
      totalCents,
    }))
    .sort((a, b) => {
      if (b.totalCents !== a.totalCents) {
        return b.totalCents > a.totalCents ? 1 : -1;
      }
      return a.categoryName.localeCompare(b.categoryName, 'pt-BR');
    });

  const top = ranked.slice(0, topN);
  const rest = ranked.slice(topN);

  const slices: CategoryDonutSlice[] = top.map((item) => ({
    ...item,
    sharePercent: Number(
      (item.totalCents * 100n + totalExpenseCents / 2n) / totalExpenseCents,
    ),
    isOther: false,
  }));

  if (rest.length > 0) {
    const otherCents = rest.reduce((acc, item) => acc + item.totalCents, 0n);
    slices.push({
      categoryId: OTHER_CATEGORY_ID,
      categoryName: OTHER_CATEGORY_NAME,
      totalCents: otherCents,
      sharePercent: Number(
        (otherCents * 100n + totalExpenseCents / 2n) / totalExpenseCents,
      ),
      isOther: true,
    });
  }

  return {
    totalExpenseCents,
    slices,
  };
}
