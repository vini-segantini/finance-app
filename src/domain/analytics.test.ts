import { describe, expect, it } from 'vitest';
import {
  OTHER_CATEGORY_ID,
  OTHER_CATEGORY_NAME,
  buildMonthWindow,
  computeCategoryDonut,
  computeCategoryTrend,
  computeDeltaPercent,
  computeMonthOverMonthDeltas,
  computeMonthlyCategoryStack,
  computeMonthlySeries,
  listActiveExpenseCategoriesInWindow,
} from './analytics';
import type { Category } from './categories';
import type { Transaction } from './transactions';

function makeCategory(id: string, name: string, type: 'despesa' | 'receita' = 'despesa'): Category {
  return {
    id,
    type,
    name,
    sortOrder: 0,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };
}

function makeTxn(overrides: Partial<Transaction>): Transaction {
  return {
    id: 'txn-1',
    type: 'despesa',
    description: 'Item',
    amountCents: 10000n,
    date: '2026-12-10',
    categoryId: 'cat-1',
    method: 'dinheiro',
    cardId: null,
    installmentGroupId: null,
    installmentIndex: 1,
    installmentTotal: 1,
    createdAt: '2026-12-10T10:00:00Z',
    updatedAt: '2026-12-10T10:00:00Z',
    ...overrides,
  };
}

describe('domain/analytics', () => {
  const categories = [
    makeCategory('cat-food', 'Alimentação'),
    makeCategory('cat-home', 'Moradia'),
    makeCategory('cat-trans', 'Transporte'),
    makeCategory('cat-health', 'Saúde'),
    makeCategory('cat-fun', 'Lazer'),
    makeCategory('cat-edu', 'Educação'),
    makeCategory('cat-misc', 'Outros gastos'),
    makeCategory('cat-sal', 'Salário', 'receita'),
  ];
  const categoriesById = new Map(categories.map((c) => [c.id, c]));

  describe('buildMonthWindow', () => {
    it('gera janelas cronológicas encerrando no mês âncora', () => {
      expect(buildMonthWindow('2026-02', 3)).toEqual([
        '2025-12',
        '2026-01',
        '2026-02',
      ]);
      expect(buildMonthWindow('2026-12', 6)).toHaveLength(6);
      expect(buildMonthWindow('2026-12', 12)[0]).toBe('2026-01');
    });

    it('rejeita janela inválida', () => {
      expect(() => buildMonthWindow('2026-12', 0)).toThrow();
      expect(() => buildMonthWindow('2026-12', 1.5)).toThrow();
    });
  });

  describe('computeDeltaPercent', () => {
    it('retorna null quando valor anterior é zero', () => {
      expect(computeDeltaPercent(50000n, 0n)).toBeNull();
      expect(computeDeltaPercent(0n, 0n)).toBeNull();
    });

    it('calcula aumento, queda e estabilidade corretamente', () => {
      expect(computeDeltaPercent(12500n, 10000n)).toBe(25);
      expect(computeDeltaPercent(7500n, 10000n)).toBe(-25);
      expect(computeDeltaPercent(10000n, 10000n)).toBe(0);
      expect(computeDeltaPercent(0n, 10000n)).toBe(-100);
    });

    it('trata base negativa sem inverter o sentido da melhora', () => {
      // Saiu de -100,00 para -50,00 => melhorou +50%
      expect(computeDeltaPercent(-5000n, -10000n)).toBe(50);
      // Saiu de -100,00 para -150,00 => piorou -50%
      expect(computeDeltaPercent(-15000n, -10000n)).toBe(-50);
    });
  });

  describe('computeMonthlySeries', () => {
    const txns: Transaction[] = [
      makeTxn({
        id: 't1',
        type: 'receita',
        amountCents: 500000n,
        date: '2026-10-05',
        categoryId: 'cat-sal',
        method: null,
      }),
      makeTxn({
        id: 't2',
        type: 'despesa',
        amountCents: 200000n,
        date: '2026-10-12',
        categoryId: 'cat-food',
      }),
      makeTxn({
        id: 't3',
        type: 'receita',
        amountCents: 520000n,
        date: '2026-12-05',
        categoryId: 'cat-sal',
        method: null,
      }),
      makeTxn({
        id: 't4',
        type: 'despesa',
        amountCents: 300000n,
        date: '2026-12-18',
        categoryId: 'cat-home',
      }),
      // Fora da janela 3M
      makeTxn({
        id: 't5',
        type: 'despesa',
        amountCents: 999999n,
        date: '2026-08-01',
        categoryId: 'cat-home',
      }),
    ];

    it('agrega receitas, despesas e saldo por mês respeitando a janela', () => {
      const series = computeMonthlySeries(txns, '2026-12', 3);
      expect(series).toEqual([
        {
          monthKey: '2026-10',
          shortLabel: 'out/26',
          incomeCents: 500000n,
          expenseCents: 200000n,
          balanceCents: 300000n,
        },
        {
          monthKey: '2026-11',
          shortLabel: 'nov/26',
          incomeCents: 0n,
          expenseCents: 0n,
          balanceCents: 0n,
        },
        {
          monthKey: '2026-12',
          shortLabel: 'dez/26',
          incomeCents: 520000n,
          expenseCents: 300000n,
          balanceCents: 220000n,
        },
      ]);
    });
  });

  describe('computeMonthOverMonthDeltas', () => {
    it('calcula deltas gerais e por categoria comparando com o mês anterior', () => {
      const txns: Transaction[] = [
        makeTxn({
          id: 'prev-inc',
          type: 'receita',
          amountCents: 400000n,
          date: '2026-11-05',
          categoryId: 'cat-sal',
          method: null,
        }),
        makeTxn({
          id: 'prev-food',
          type: 'despesa',
          amountCents: 100000n,
          date: '2026-11-10',
          categoryId: 'cat-food',
        }),
        makeTxn({
          id: 'curr-inc',
          type: 'receita',
          amountCents: 500000n,
          date: '2026-12-05',
          categoryId: 'cat-sal',
          method: null,
        }),
        makeTxn({
          id: 'curr-food',
          type: 'despesa',
          amountCents: 80000n,
          date: '2026-12-10',
          categoryId: 'cat-food',
        }),
        makeTxn({
          id: 'curr-fun',
          type: 'despesa',
          amountCents: 20000n,
          date: '2026-12-15',
          categoryId: 'cat-fun',
        }),
      ];

      const deltas = computeMonthOverMonthDeltas(txns, '2026-12');
      expect(deltas.previousMonthKey).toBe('2026-11');
      expect(deltas.incomeDeltaPercent).toBe(25);
      expect(deltas.expenseDeltaPercent).toBe(0);
      expect(deltas.balanceDeltaPercent).toBe(33); // 300k -> 400k
      expect(deltas.categoryDeltas.get('cat-food')).toBe(-20);
      expect(deltas.categoryDeltas.get('cat-fun')).toBeNull();
    });
  });

  describe('computeMonthlyCategoryStack', () => {
    it('agrupa categorias excedentes em "Outras" mantendo top N ordenado', () => {
      const txns: Transaction[] = [
        makeTxn({ id: '1', date: '2026-12-01', categoryId: 'cat-home', amountCents: 200000n }),
        makeTxn({ id: '2', date: '2026-12-02', categoryId: 'cat-food', amountCents: 150000n }),
        makeTxn({ id: '3', date: '2026-12-03', categoryId: 'cat-trans', amountCents: 100000n }),
        makeTxn({ id: '4', date: '2026-12-04', categoryId: 'cat-health', amountCents: 80000n }),
        makeTxn({ id: '5', date: '2026-12-05', categoryId: 'cat-fun', amountCents: 60000n }),
        makeTxn({ id: '6', date: '2026-12-06', categoryId: 'cat-edu', amountCents: 40000n }),
        makeTxn({ id: '7', date: '2026-12-07', categoryId: 'cat-misc', amountCents: 20000n }),
        makeTxn({ id: '8', date: '2026-11-10', categoryId: 'cat-food', amountCents: 50000n }),
      ];

      const stack = computeMonthlyCategoryStack(txns, categoriesById, '2026-12', 3, 5);
      expect(stack.categories.map((c) => c.categoryName)).toEqual([
        'Alimentação', // 150k + 50k = 200k (empate com Moradia -> ordem alfabética)
        'Moradia',
        'Transporte',
        'Saúde',
        'Lazer',
        OTHER_CATEGORY_NAME,
      ]);
      expect(stack.categories[5]).toMatchObject({
        categoryId: OTHER_CATEGORY_ID,
        totalCents: 60000n,
        isOther: true,
      });
      expect(stack.maxMonthTotalCents).toBe(650000n);

      const dec = stack.months[2]!;
      expect(dec.monthKey).toBe('2026-12');
      expect(dec.totalCents).toBe(650000n);
      const otherSeg = dec.segments.find((s) => s.isOther);
      expect(otherSeg?.amountCents).toBe(60000n);
    });
  });

  describe('listActiveExpenseCategoriesInWindow & computeCategoryTrend', () => {
    const txns: Transaction[] = [
      makeTxn({ id: '1', date: '2026-10-05', categoryId: 'cat-food', amountCents: 100000n }),
      makeTxn({ id: '2', date: '2026-11-05', categoryId: 'cat-food', amountCents: 250000n }),
      makeTxn({ id: '3', date: '2026-12-05', categoryId: 'cat-food', amountCents: 100000n }),
      makeTxn({ id: '4', date: '2026-12-08', categoryId: 'cat-trans', amountCents: 50000n }),
    ];

    it('lista apenas categorias com gasto na janela ordenadas por total', () => {
      const active = listActiveExpenseCategoriesInWindow(txns, categoriesById, '2026-12', 3);
      expect(active.map((c) => c.categoryId)).toEqual(['cat-food', 'cat-trans']);
    });

    it('calcula média, pico e mínimo para a categoria escolhida', () => {
      const trend = computeCategoryTrend(txns, categoriesById, 'cat-food', '2026-12', 3);
      expect(trend.totalCents).toBe(450000n);
      expect(trend.averageCents).toBe(150000n);
      expect(trend.peakPoint?.monthKey).toBe('2026-11');
      expect(trend.peakPoint?.isPeak).toBe(true);
      expect(trend.minPoint?.monthKey).toBe('2026-10');
      expect(trend.minPoint?.isMin).toBe(true);
    });

    it('lida com categoria sem despesas no período', () => {
      const trend = computeCategoryTrend(txns, categoriesById, 'cat-fun', '2026-12', 3);
      expect(trend.totalCents).toBe(0n);
      expect(trend.averageCents).toBe(0n);
      expect(trend.peakPoint).toBeNull();
      expect(trend.minPoint).toBeNull();
    });
  });

  describe('computeCategoryDonut', () => {
    it('calcula fatias com percentual e agrupa excedentes em Outras', () => {
      const txns: Transaction[] = [
        makeTxn({ id: '1', date: '2026-12-01', categoryId: 'cat-home', amountCents: 50000n }),
        makeTxn({ id: '2', date: '2026-12-02', categoryId: 'cat-food', amountCents: 30000n }),
        makeTxn({ id: '3', date: '2026-12-03', categoryId: 'cat-trans', amountCents: 10000n }),
        makeTxn({ id: '4', date: '2026-12-04', categoryId: 'cat-fun', amountCents: 10000n }),
      ];

      const donut = computeCategoryDonut(txns, categoriesById, 'month', '2026-12', 2);
      expect(donut.totalExpenseCents).toBe(100000n);
      expect(donut.slices).toEqual([
        {
          categoryId: 'cat-home',
          categoryName: 'Moradia',
          totalCents: 50000n,
          sharePercent: 50,
          isOther: false,
        },
        {
          categoryId: 'cat-food',
          categoryName: 'Alimentação',
          totalCents: 30000n,
          sharePercent: 30,
          isOther: false,
        },
        {
          categoryId: OTHER_CATEGORY_ID,
          categoryName: OTHER_CATEGORY_NAME,
          totalCents: 20000n,
          sharePercent: 20,
          isOther: true,
        },
      ]);
    });

    it('retorna fatias vazias quando não há despesas no escopo', () => {
      const donut = computeCategoryDonut([], categoriesById, 'month', '2026-12');
      expect(donut).toEqual({ totalExpenseCents: 0n, slices: [] });
    });
  });
});
