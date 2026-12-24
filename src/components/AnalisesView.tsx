'use client';

import { useMemo, useState } from 'react';
import {
  type AnalyticsRangeMonths,
  computeCategoryDonut,
  computeCategoryTrend,
  computeMonthlyCategoryStack,
  computeMonthlySeries,
  listActiveExpenseCategoriesInWindow,
} from '@/domain/analytics';
import type { Category } from '@/domain/categories';
import { formatMonthLabel, formatMonthShortLabel } from '@/domain/dates';
import { type Cents, formatCentsToBrl } from '@/domain/money';
import type { SummaryScope } from '@/domain/summary';
import type { Transaction } from '@/domain/transactions';

interface AnalisesViewProps {
  scope: SummaryScope;
  selectedMonthKey: string;
  transactions: Transaction[];
  categoriesById: Map<string, Category>;
}

const RANGE_OPTIONS: AnalyticsRangeMonths[] = [3, 6, 12];

const CATEGORY_PALETTE = [
  '#b4443e', // terracota (--rule)
  '#2f6b4e', // verde musgo (--income)
  '#8a6420', // ocre (--gold)
  '#3e5c76', // azul ardósia
  '#7a3b3b', // vinho (--expense)
  '#5d6d4e', // oliva
] as const;

const OTHER_CATEGORY_COLOR = '#9b9586';

function formatCompactAxisBrl(cents: Cents): string {
  const value = Number(cents) / 100;
  if (value === 0) return '0';
  if (value >= 1000) {
    const k = value / 1000;
    const formatted = k >= 10 ? Math.round(k).toString() : k.toFixed(1).replace('.', ',');
    return `${formatted}k`;
  }
  return Math.round(value).toString();
}

function shouldShowXAxisLabel(index: number, total: number): boolean {
  if (total <= 6) return true;
  return index % 2 === 0 || index === total - 1;
}

export function AnalisesView({
  scope,
  selectedMonthKey,
  transactions,
  categoriesById,
}: AnalisesViewProps) {
  const [rangeMonths, setRangeMonths] = useState<AnalyticsRangeMonths>(6);
  const [selectedTimelineMonth, setSelectedTimelineMonth] = useState<string | null>(null);
  const [selectedStackMonth, setSelectedStackMonth] = useState<string | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [selectedTrendMonth, setSelectedTrendMonth] = useState<string | null>(null);
  const [selectedDonutId, setSelectedDonutId] = useState<string | null>(null);

  const monthlySeries = useMemo(
    () => computeMonthlySeries(transactions, selectedMonthKey, rangeMonths),
    [rangeMonths, selectedMonthKey, transactions],
  );

  const categoryStack = useMemo(
    () =>
      computeMonthlyCategoryStack(
        transactions,
        categoriesById,
        selectedMonthKey,
        rangeMonths,
        5,
      ),
    [categoriesById, rangeMonths, selectedMonthKey, transactions],
  );

  const activeCategories = useMemo(
    () =>
      listActiveExpenseCategoriesInWindow(
        transactions,
        categoriesById,
        selectedMonthKey,
        rangeMonths,
      ),
    [categoriesById, rangeMonths, selectedMonthKey, transactions],
  );

  const effectiveCategoryId = useMemo(() => {
    if (
      selectedCategoryId &&
      activeCategories.some((c) => c.categoryId === selectedCategoryId)
    ) {
      return selectedCategoryId;
    }
    return activeCategories[0]?.categoryId ?? null;
  }, [activeCategories, selectedCategoryId]);

  const categoryTrend = useMemo(() => {
    if (!effectiveCategoryId) return null;
    return computeCategoryTrend(
      transactions,
      categoriesById,
      effectiveCategoryId,
      selectedMonthKey,
      rangeMonths,
    );
  }, [
    categoriesById,
    effectiveCategoryId,
    rangeMonths,
    selectedMonthKey,
    transactions,
  ]);

  const donut = useMemo(
    () =>
      computeCategoryDonut(
        transactions,
        categoriesById,
        scope,
        selectedMonthKey,
        6,
      ),
    [categoriesById, scope, selectedMonthKey, transactions],
  );

  const stackColorById = useMemo(() => {
    const map = new Map<string, string>();
    categoryStack.categories.forEach((cat, idx) => {
      map.set(
        cat.categoryId,
        cat.isOther
          ? OTHER_CATEGORY_COLOR
          : CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length]!,
      );
    });
    return map;
  }, [categoryStack.categories]);

  // Seleções ativas com fallback seguro para o mês mais recente da janela
  const activeTimelinePoint =
    monthlySeries.find((p) => p.monthKey === selectedTimelineMonth) ??
    monthlySeries[monthlySeries.length - 1] ??
    null;

  const activeStackPoint =
    categoryStack.months.find((p) => p.monthKey === selectedStackMonth) ??
    categoryStack.months[categoryStack.months.length - 1] ??
    null;

  const activeTrendPoint =
    categoryTrend?.points.find((p) => p.monthKey === selectedTrendMonth) ??
    categoryTrend?.points[categoryTrend.points.length - 1] ??
    null;

  const activeDonutSlice =
    donut.slices.find((s) => s.categoryId === selectedDonutId) ?? null;

  const hasTimelineData = monthlySeries.some(
    (p) => p.incomeCents > 0n || p.expenseCents > 0n,
  );

  // Dimensões comuns dos gráficos cartesianos (viewBox responsivo)
  const chartW = 360;
  const chartH = 185;
  const padL = 38;
  const padR = 14;
  const padT = 16;
  const padB = 28;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  // --- Cálculos SVG: Linha do Tempo ---
  const timelineMaxCents = monthlySeries.reduce((max, p) => {
    let next = max;
    if (p.incomeCents > next) next = p.incomeCents;
    if (p.expenseCents > next) next = p.expenseCents;
    return next;
  }, 0n);
  const timelineScaleMax = timelineMaxCents > 0n ? Number(timelineMaxCents) : 1;

  const timelineCoords = monthlySeries.map((pt, idx) => {
    const x =
      monthlySeries.length === 1
        ? padL + plotW / 2
        : padL + (idx / (monthlySeries.length - 1)) * plotW;
    const yIncome = padT + plotH - (Number(pt.incomeCents) / timelineScaleMax) * plotH;
    const yExpense = padT + plotH - (Number(pt.expenseCents) / timelineScaleMax) * plotH;
    return { pt, x, yIncome, yExpense };
  });

  const incomeLinePath = timelineCoords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.yIncome.toFixed(1)}`)
    .join(' ');
  const expenseLinePath = timelineCoords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.yExpense.toFixed(1)}`)
    .join(' ');

  // --- Cálculos SVG: Flutuação por Categoria ---
  const trendMaxCents = categoryTrend
    ? categoryTrend.points.reduce(
        (max, p) => (p.amountCents > max ? p.amountCents : max),
        categoryTrend.averageCents,
      )
    : 0n;
  const trendScaleMax = trendMaxCents > 0n ? Number(trendMaxCents) : 1;
  const trendCoords = categoryTrend
    ? categoryTrend.points.map((pt, idx) => {
        const x =
          categoryTrend.points.length === 1
            ? padL + plotW / 2
            : padL + (idx / (categoryTrend.points.length - 1)) * plotW;
        const y = padT + plotH - (Number(pt.amountCents) / trendScaleMax) * plotH;
        return { pt, x, y };
      })
    : [];
  const trendLinePath = trendCoords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const trendAvgY = categoryTrend
    ? padT + plotH - (Number(categoryTrend.averageCents) / trendScaleMax) * plotH
    : padT + plotH;

  // --- Cálculos SVG: Donut ---
  const donutRadius = 62;
  const donutStroke = 26;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const donutArcs = donut.slices.reduce<
    Array<{
      slice: (typeof donut.slices)[number];
      color: string;
      dashLength: number;
      dashOffset: number;
    }>
  >((acc, slice, idx) => {
    const fraction =
      donut.totalExpenseCents > 0n
        ? Number(slice.totalCents) / Number(donut.totalExpenseCents)
        : 0;
    const dashLength = fraction * donutCircumference;
    const prevUsed = acc.reduce((sum, item) => sum + item.dashLength, 0);
    acc.push({
      slice,
      color: slice.isOther
        ? OTHER_CATEGORY_COLOR
        : CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length]!,
      dashLength,
      dashOffset: -prevUsed,
    });
    return acc;
  }, []);

  const rangeSubtitle = `Últimos ${rangeMonths} meses até ${formatMonthShortLabel(selectedMonthKey)}`;

  return (
    <section aria-label="Análises financeiras" className="analytics-stack">
      <div className="analytics-toolbar">
        <div>
          <h2 className="analytics-heading">Análises</h2>
          <p className="analytics-subtitle">{rangeSubtitle}</p>
        </div>

        <div
          className="range-toggle"
          role="group"
          aria-label="Janela de tempo das análises"
        >
          {RANGE_OPTIONS.map((months) => (
            <button
              key={months}
              type="button"
              className={rangeMonths === months ? 'active' : ''}
              aria-pressed={rangeMonths === months}
              onClick={() => setRangeMonths(months)}
            >
              {months}M
            </button>
          ))}
        </div>
      </div>

      {/* 1. Linha do tempo: Entradas vs. Saídas */}
      <article className="chart-card" aria-label="Linha do tempo de entradas e saídas">
        <div className="chart-card-head">
          <div>
            <h3 className="chart-title">Entradas vs. Saídas</h3>
            <p className="chart-caption">Toque ou clique em um mês para detalhar</p>
          </div>
          <div className="chart-inline-legend">
            <span className="legend-pill">
              <span className="legend-dot" style={{ background: 'var(--income)' }} />
              Entradas
            </span>
            <span className="legend-pill">
              <span className="legend-dot" style={{ background: 'var(--rule)' }} />
              Saídas
            </span>
          </div>
        </div>

        {hasTimelineData ? (
          <>
            <svg
              className="chart-svg"
              viewBox={`0 0 ${chartW} ${chartH}`}
              role="img"
              aria-label={`Gráfico de linha comparando entradas e saídas nos últimos ${rangeMonths} meses`}
            >
              {[0, 0.5, 1].map((ratio) => {
                const y = padT + plotH * (1 - ratio);
                const valCents = BigInt(Math.round(timelineScaleMax * ratio));
                return (
                  <g key={ratio}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={chartW - padR}
                      y2={y}
                      className="chart-grid-line"
                    />
                    <text
                      x={padL - 6}
                      y={y + 3}
                      textAnchor="end"
                      className="chart-axis-text mono"
                    >
                      {formatCompactAxisBrl(valCents)}
                    </text>
                  </g>
                );
              })}

              <path
                d={incomeLinePath}
                fill="none"
                stroke="var(--income)"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={expenseLinePath}
                fill="none"
                stroke="var(--rule)"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {timelineCoords.map(({ pt, x, yIncome, yExpense }, idx) => {
                const isSelected = activeTimelinePoint?.monthKey === pt.monthKey;
                const slotWidth = plotW / Math.max(monthlySeries.length, 1);
                return (
                  <g
                    key={pt.monthKey}
                    className="chart-hit-group"
                    onClick={() => setSelectedTimelineMonth(pt.monthKey)}
                  >
                    {isSelected && (
                      <line
                        x1={x}
                        y1={padT}
                        x2={x}
                        y2={padT + plotH}
                        className="chart-cursor-line"
                      />
                    )}
                    <circle
                      cx={x}
                      cy={yIncome}
                      r={isSelected ? 4.5 : 3}
                      fill="var(--income)"
                      stroke="var(--paper)"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx={x}
                      cy={yExpense}
                      r={isSelected ? 4.5 : 3}
                      fill="var(--rule)"
                      stroke="var(--paper)"
                      strokeWidth="1.5"
                    />
                    {shouldShowXAxisLabel(idx, monthlySeries.length) && (
                      <text
                        x={x}
                        y={chartH - 6}
                        textAnchor="middle"
                        className={`chart-axis-text ${isSelected ? 'chart-axis-text-active' : ''}`}
                      >
                        {pt.shortLabel}
                      </text>
                    )}
                    <rect
                      x={Math.max(padL, x - slotWidth / 2)}
                      y={padT}
                      width={slotWidth}
                      height={plotH + padB}
                      fill="transparent"
                    >
                      <title>
                        {`${pt.shortLabel}: Entradas ${formatCentsToBrl(pt.incomeCents)} · Saídas ${formatCentsToBrl(pt.expenseCents)}`}
                      </title>
                    </rect>
                  </g>
                );
              })}
            </svg>

            {activeTimelinePoint && (
              <div className="chart-detail-bar">
                <span className="chart-detail-month">
                  {formatMonthLabel(activeTimelinePoint.monthKey)}
                </span>
                <div className="chart-detail-metrics">
                  <span>
                    Entradas{' '}
                    <b className="mono" style={{ color: 'var(--income)' }}>
                      {formatCentsToBrl(activeTimelinePoint.incomeCents)}
                    </b>
                  </span>
                  <span>
                    Saídas{' '}
                    <b className="mono" style={{ color: 'var(--expense)' }}>
                      {formatCentsToBrl(activeTimelinePoint.expenseCents)}
                    </b>
                  </span>
                  <span>
                    Saldo{' '}
                    <b className="mono">
                      {formatCentsToBrl(activeTimelinePoint.balanceCents)}
                    </b>
                  </span>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="empty-state" style={{ padding: '18px 0' }}>
            Sem lançamentos nesta janela de {rangeMonths} meses.
          </div>
        )}
      </article>

      {/* 2. Barras empilhadas por mês (composição por categoria) */}
      <article className="chart-card" aria-label="Composição mensal de gastos por categoria">
        <div className="chart-card-head">
          <div>
            <h3 className="chart-title">Composição mensal por categoria</h3>
            <p className="chart-caption">Top 5 categorias do período + Outras</p>
          </div>
        </div>

        {categoryStack.maxMonthTotalCents > 0n ? (
          <>
            <svg
              className="chart-svg"
              viewBox={`0 0 ${chartW} ${chartH}`}
              role="img"
              aria-label={`Gráfico de barras empilhadas de despesas por categoria nos últimos ${rangeMonths} meses`}
            >
              {[0, 0.5, 1].map((ratio) => {
                const y = padT + plotH * (1 - ratio);
                const valCents = BigInt(
                  Math.round(Number(categoryStack.maxMonthTotalCents) * ratio),
                );
                return (
                  <g key={ratio}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={chartW - padR}
                      y2={y}
                      className="chart-grid-line"
                    />
                    <text
                      x={padL - 6}
                      y={y + 3}
                      textAnchor="end"
                      className="chart-axis-text mono"
                    >
                      {formatCompactAxisBrl(valCents)}
                    </text>
                  </g>
                );
              })}

              {categoryStack.months.map((m, idx) => {
                const slotW = plotW / categoryStack.months.length;
                const barW = Math.min(34, Math.max(10, slotW * 0.58));
                const barX = padL + idx * slotW + (slotW - barW) / 2;
                const isSelected = activeStackPoint?.monthKey === m.monthKey;
                const maxVal = Number(categoryStack.maxMonthTotalCents);
                let currentY = padT + plotH;

                return (
                  <g
                    key={m.monthKey}
                    className="chart-hit-group"
                    onClick={() => setSelectedStackMonth(m.monthKey)}
                  >
                    {isSelected && (
                      <rect
                        x={barX - 3}
                        y={padT - 2}
                        width={barW + 6}
                        height={plotH + 4}
                        rx="4"
                        fill="rgba(32, 40, 31, 0.06)"
                      />
                    )}
                    {m.segments.map((seg) => {
                      const segH = (Number(seg.amountCents) / maxVal) * plotH;
                      currentY -= segH;
                      return (
                        <rect
                          key={seg.categoryId}
                          x={barX}
                          y={currentY}
                          width={barW}
                          height={Math.max(1, segH)}
                          fill={stackColorById.get(seg.categoryId) ?? OTHER_CATEGORY_COLOR}
                          opacity={isSelected ? 1 : 0.86}
                        />
                      );
                    })}
                    {shouldShowXAxisLabel(idx, categoryStack.months.length) && (
                      <text
                        x={barX + barW / 2}
                        y={chartH - 6}
                        textAnchor="middle"
                        className={`chart-axis-text ${isSelected ? 'chart-axis-text-active' : ''}`}
                      >
                        {m.shortLabel}
                      </text>
                    )}
                    <rect
                      x={padL + idx * slotW}
                      y={padT}
                      width={slotW}
                      height={plotH + padB}
                      fill="transparent"
                    >
                      <title>{`${m.shortLabel}: ${formatCentsToBrl(m.totalCents)}`}</title>
                    </rect>
                  </g>
                );
              })}
            </svg>

            <div className="chart-legend-wrap">
              {categoryStack.categories.map((cat) => (
                <span key={cat.categoryId} className="legend-pill">
                  <span
                    className="legend-dot"
                    style={{
                      background:
                        stackColorById.get(cat.categoryId) ?? OTHER_CATEGORY_COLOR,
                    }}
                  />
                  <span className="legend-pill-name" title={cat.categoryName}>
                    {cat.categoryName}
                  </span>
                </span>
              ))}
            </div>

            {activeStackPoint && (
              <div className="chart-detail-bar">
                <span className="chart-detail-month">
                  {formatMonthLabel(activeStackPoint.monthKey)} ·{' '}
                  <b className="mono">{formatCentsToBrl(activeStackPoint.totalCents)}</b>
                </span>
                {activeStackPoint.segments.length > 0 ? (
                  <div className="chart-detail-metrics">
                    {activeStackPoint.segments.map((seg) => (
                      <span key={seg.categoryId} className="legend-pill">
                        <span
                          className="legend-dot"
                          style={{
                            background:
                              stackColorById.get(seg.categoryId) ??
                              OTHER_CATEGORY_COLOR,
                          }}
                        />
                        <span className="legend-pill-name" title={seg.categoryName}>
                          {seg.categoryName}
                        </span>
                        <b className="mono legend-pill-val">
                          {formatCentsToBrl(seg.amountCents)}
                        </b>
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="chart-caption">Sem despesas neste mês.</span>
                )}
              </div>
            )}
          </>
        ) : (
          <div className="empty-state" style={{ padding: '18px 0' }}>
            Sem despesas nesta janela de {rangeMonths} meses.
          </div>
        )}
      </article>

      {/* 3. Flutuação por categoria */}
      <article className="chart-card" aria-label="Flutuação de gastos por categoria">
        <div className="chart-card-head">
          <div>
            <h3 className="chart-title">Flutuação por categoria</h3>
            <p className="chart-caption">
              Linha tracejada indica a média mensal do período
            </p>
          </div>
        </div>

        {activeCategories.length > 0 && categoryTrend ? (
          <>
            <div
              className="category-chips"
              role="group"
              aria-label="Selecionar categoria para análise de flutuação"
            >
              {activeCategories.map((cat) => {
                const active = cat.categoryId === categoryTrend.categoryId;
                return (
                  <button
                    key={cat.categoryId}
                    type="button"
                    className={`category-chip ${active ? 'active' : ''}`}
                    aria-pressed={active}
                    title={cat.categoryName}
                    onClick={() => {
                      setSelectedCategoryId(cat.categoryId);
                      setSelectedTrendMonth(null);
                    }}
                  >
                    {cat.categoryName}
                  </button>
                );
              })}
            </div>

            <svg
              className="chart-svg"
              viewBox={`0 0 ${chartW} ${chartH}`}
              role="img"
              aria-label={`Flutuação mensal da categoria ${categoryTrend.categoryName}`}
            >
              {[0, 0.5, 1].map((ratio) => {
                const y = padT + plotH * (1 - ratio);
                const valCents = BigInt(Math.round(trendScaleMax * ratio));
                return (
                  <g key={ratio}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={chartW - padR}
                      y2={y}
                      className="chart-grid-line"
                    />
                    <text
                      x={padL - 6}
                      y={y + 3}
                      textAnchor="end"
                      className="chart-axis-text mono"
                    >
                      {formatCompactAxisBrl(valCents)}
                    </text>
                  </g>
                );
              })}

              {/* Linha tracejada da média mensal */}
              <line
                x1={padL}
                y1={trendAvgY}
                x2={chartW - padR}
                y2={trendAvgY}
                stroke="var(--gold)"
                strokeWidth="1.6"
                strokeDasharray="5 4"
              />

              <path
                d={trendLinePath}
                fill="none"
                stroke="var(--ink)"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {trendCoords.map(({ pt, x, y }, idx) => {
                const isSelected = activeTrendPoint?.monthKey === pt.monthKey;
                const slotWidth = plotW / Math.max(categoryTrend.points.length, 1);
                const dotColor = pt.isPeak
                  ? 'var(--rule)'
                  : pt.isMin
                    ? 'var(--income)'
                    : 'var(--ink)';
                return (
                  <g
                    key={pt.monthKey}
                    className="chart-hit-group"
                    onClick={() => setSelectedTrendMonth(pt.monthKey)}
                  >
                    {isSelected && (
                      <line
                        x1={x}
                        y1={padT}
                        x2={x}
                        y2={padT + plotH}
                        className="chart-cursor-line"
                      />
                    )}
                    <circle
                      cx={x}
                      cy={y}
                      r={pt.isPeak || pt.isMin || isSelected ? 4.8 : 3.2}
                      fill={dotColor}
                      stroke="var(--paper)"
                      strokeWidth="1.5"
                    />
                    {shouldShowXAxisLabel(idx, categoryTrend.points.length) && (
                      <text
                        x={x}
                        y={chartH - 6}
                        textAnchor="middle"
                        className={`chart-axis-text ${isSelected ? 'chart-axis-text-active' : ''}`}
                      >
                        {pt.shortLabel}
                      </text>
                    )}
                    <rect
                      x={Math.max(padL, x - slotWidth / 2)}
                      y={padT}
                      width={slotWidth}
                      height={plotH + padB}
                      fill="transparent"
                    >
                      <title>{`${pt.shortLabel}: ${formatCentsToBrl(pt.amountCents)}`}</title>
                    </rect>
                  </g>
                );
              })}
            </svg>

            <div className="trend-stats-grid">
              <div className="trend-stat">
                <span className="trend-stat-label">Média mensal</span>
                <b className="mono" style={{ color: 'var(--gold)' }}>
                  {formatCentsToBrl(categoryTrend.averageCents)}
                </b>
              </div>
              {categoryTrend.peakPoint && (
                <div className="trend-stat">
                  <span className="trend-stat-label">
                    Pico ({categoryTrend.peakPoint.shortLabel})
                  </span>
                  <b className="mono" style={{ color: 'var(--rule)' }}>
                    {formatCentsToBrl(categoryTrend.peakPoint.amountCents)}
                  </b>
                </div>
              )}
              {categoryTrend.minPoint && (
                <div className="trend-stat">
                  <span className="trend-stat-label">
                    Mínimo ({categoryTrend.minPoint.shortLabel})
                  </span>
                  <b className="mono" style={{ color: 'var(--income)' }}>
                    {formatCentsToBrl(categoryTrend.minPoint.amountCents)}
                  </b>
                </div>
              )}
              {activeTrendPoint && (
                <div className="trend-stat">
                  <span className="trend-stat-label">
                    Selecionado ({activeTrendPoint.shortLabel})
                  </span>
                  <b className="mono">
                    {formatCentsToBrl(activeTrendPoint.amountCents)}
                  </b>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="empty-state" style={{ padding: '18px 0' }}>
            Sem despesas nesta janela para analisar flutuação por categoria.
          </div>
        )}
      </article>

      {/* 4. Gráfico de Rosca (Donut) */}
      <article className="chart-card" aria-label="Distribuição de gastos por categoria">
        <div className="chart-card-head">
          <div>
            <h3 className="chart-title">Distribuição por categoria</h3>
            <p className="chart-caption">
              {scope === 'total'
                ? 'Visão total'
                : formatMonthLabel(selectedMonthKey)}
            </p>
          </div>
        </div>

        {donut.slices.length > 0 ? (
          <div className="donut-layout">
            <div className="donut-svg-wrap">
              <svg
                className="donut-svg"
                viewBox="0 0 180 180"
                role="img"
                aria-label="Gráfico de rosca de despesas por categoria"
              >
                <g transform="rotate(-90 90 90)">
                  {donutArcs.map(({ slice, color, dashLength, dashOffset }) => {
                    const isSelected = activeDonutSlice?.categoryId === slice.categoryId;
                    const dimmed = activeDonutSlice !== null && !isSelected;
                    return (
                      <circle
                        key={slice.categoryId}
                        cx="90"
                        cy="90"
                        r={donutRadius}
                        fill="none"
                        stroke={color}
                        strokeWidth={isSelected ? donutStroke + 4 : donutStroke}
                        strokeDasharray={`${dashLength} ${donutCircumference}`}
                        strokeDashoffset={dashOffset}
                        opacity={dimmed ? 0.35 : 1}
                        className="donut-slice"
                        onClick={() =>
                          setSelectedDonutId((prev) =>
                            prev === slice.categoryId ? null : slice.categoryId,
                          )
                        }
                      >
                        <title>
                          {`${slice.categoryName}: ${slice.sharePercent}% (${formatCentsToBrl(slice.totalCents)})`}
                        </title>
                      </circle>
                    );
                  })}
                </g>

                <text x="90" y="82" textAnchor="middle" className="donut-center-label">
                  {activeDonutSlice
                    ? activeDonutSlice.categoryName.length > 14
                      ? `${activeDonutSlice.categoryName.slice(0, 13)}…`
                      : activeDonutSlice.categoryName
                    : 'Total'}
                </text>
                <text x="90" y="102" textAnchor="middle" className="donut-center-value mono">
                  {activeDonutSlice
                    ? `${activeDonutSlice.sharePercent}%`
                    : formatCentsToBrl(donut.totalExpenseCents)}
                </text>
              </svg>
            </div>

            <div className="donut-legend">
              {donutArcs.map(({ slice, color }) => {
                const isSelected = activeDonutSlice?.categoryId === slice.categoryId;
                const shareLabel =
                  slice.sharePercent === 0 && slice.totalCents > 0n
                    ? '<1%'
                    : `${slice.sharePercent}%`;
                return (
                  <button
                    key={slice.categoryId}
                    type="button"
                    className={`donut-legend-row ${isSelected ? 'active' : ''}`}
                    aria-pressed={isSelected}
                    onClick={() =>
                      setSelectedDonutId((prev) =>
                        prev === slice.categoryId ? null : slice.categoryId,
                      )
                    }
                  >
                    <span className="donut-legend-left">
                      <span
                        className="legend-dot"
                        style={{ background: color }}
                      />
                      <span className="donut-legend-name" title={slice.categoryName}>
                        {slice.categoryName}
                      </span>
                    </span>
                    <span className="donut-legend-right mono">
                      <span className="donut-legend-pct">{shareLabel}</span>
                      <span>{formatCentsToBrl(slice.totalCents)}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="empty-state" style={{ padding: '18px 0' }}>
            Sem despesas {scope === 'total' ? 'registradas' : 'neste mês'}.
          </div>
        )}
      </article>
    </section>
  );
}
