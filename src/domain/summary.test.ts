import { describe, expect, it } from 'vitest';
import type { Card } from './cards';
import type { Category } from './categories';
import {
  computeExpensesByCard,
  computeExpensesByCategory,
  computeFutureInstallmentsProjection,
  computeScopedSummary,
  getScopedTransactions,
} from './summary';
import type { Transaction } from './transactions';

const CAT_FOOD: Category = {
  id: 'cat-food',
  type: 'despesa',
  name: 'Alimentação',
  sortOrder: 0,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const CAT_TRANS: Category = {
  id: 'cat-trans',
  type: 'despesa',
  name: 'Transporte',
  sortOrder: 1,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const CAT_SAL: Category = {
  id: 'cat-sal',
  type: 'receita',
  name: 'Salário',
  sortOrder: 0,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const CARD_NU: Card = {
  id: 'card-nu',
  name: 'Nubank',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const CARD_INTER: Card = {
  id: 'card-inter',
  name: 'Inter',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

function makeTxn(overrides: Partial<Transaction>): Transaction {
  return {
    id: 'txn-1',
    type: 'despesa',
    description: 'Item',
    amountCents: 1000n,
    date: '2026-12-10',
    categoryId: CAT_FOOD.id,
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

describe('domain/summary', () => {
  const categoriesById = new Map<string, Category>([
    [CAT_FOOD.id, CAT_FOOD],
    [CAT_TRANS.id, CAT_TRANS],
    [CAT_SAL.id, CAT_SAL],
  ]);

  const cardsById = new Map<string, Card>([
    [CARD_NU.id, CARD_NU],
    [CARD_INTER.id, CARD_INTER],
  ]);

  const sampleTransactions: Transaction[] = [
    makeTxn({
      id: 't1',
      type: 'receita',
      description: 'Salário Dez',
      amountCents: 500000n,
      date: '2026-12-05',
      categoryId: CAT_SAL.id,
      method: null,
    }),
    makeTxn({
      id: 't2',
      type: 'despesa',
      description: 'Mercado',
      amountCents: 100000n,
      date: '2026-12-08',
      categoryId: CAT_FOOD.id,
      method: 'cartao',
      cardId: CARD_NU.id,
    }),
    makeTxn({
      id: 't3',
      type: 'despesa',
      description: 'Uber',
      amountCents: 50000n,
      date: '2026-12-12',
      categoryId: CAT_TRANS.id,
      method: 'cartao',
      cardId: null, // cartão removido
    }),
    makeTxn({
      id: 't4',
      type: 'despesa',
      description: 'Notebook 1/3',
      amountCents: 100000n,
      date: '2026-12-15',
      categoryId: CAT_FOOD.id,
      method: 'cartao',
      cardId: CARD_INTER.id,
      installmentGroupId: 'grp-1',
      installmentIndex: 1,
      installmentTotal: 3,
    }),
    makeTxn({
      id: 't5',
      type: 'despesa',
      description: 'Notebook 2/3',
      amountCents: 100000n,
      date: '2027-01-15',
      categoryId: CAT_FOOD.id,
      method: 'cartao',
      cardId: CARD_INTER.id,
      installmentGroupId: 'grp-1',
      installmentIndex: 2,
      installmentTotal: 3,
    }),
    makeTxn({
      id: 't6',
      type: 'despesa',
      description: 'Notebook 3/3',
      amountCents: 100000n,
      date: '2027-02-15',
      categoryId: CAT_FOOD.id,
      method: 'cartao',
      cardId: CARD_INTER.id,
      installmentGroupId: 'grp-1',
      installmentIndex: 3,
      installmentTotal: 3,
    }),
    makeTxn({
      id: 't7',
      type: 'despesa',
      description: 'Parcela distante 8/8',
      amountCents: 25000n,
      date: '2027-08-15',
      categoryId: CAT_TRANS.id,
      method: 'cartao',
      cardId: CARD_NU.id,
      installmentGroupId: 'grp-2',
      installmentIndex: 8,
      installmentTotal: 8,
    }),
  ];

  it('filtra transações pelo escopo mês ou total', () => {
    expect(getScopedTransactions(sampleTransactions, 'month', '2026-12')).toHaveLength(4);
    expect(getScopedTransactions(sampleTransactions, 'total', '2026-12')).toHaveLength(7);
  });

  it('calcula resumo no escopo mês e no escopo total', () => {
    const month = computeScopedSummary(sampleTransactions, 'month', '2026-12');
    expect(month.incomeCents).toBe(500000n);
    expect(month.expenseCents).toBe(250000n);
    expect(month.balanceCents).toBe(250000n);
    expect(month.savingsRatePercent).toBe(50);

    const total = computeScopedSummary(sampleTransactions, 'total', '2026-12');
    expect(total.incomeCents).toBe(500000n);
    expect(total.expenseCents).toBe(475000n);
    expect(total.balanceCents).toBe(25000n);
    expect(total.savingsRatePercent).toBe(5);

    const empty = computeScopedSummary([], 'total', '2026-12');
    expect(empty.savingsRatePercent).toBeNull();
  });

  it('agrupa gastos por categoria ordenados e com percentual proporcional em bigint', () => {
    const byCat = computeExpensesByCategory(
      sampleTransactions,
      categoriesById,
      'month',
      '2026-12',
    );

    expect(byCat).toHaveLength(2);
    expect(byCat[0]).toMatchObject({
      categoryId: CAT_FOOD.id,
      categoryName: 'Alimentação',
      totalCents: 200000n,
      sharePercent: 80,
      barWidthPercent: 100,
    });
    expect(byCat[0]?.transactions.map((t) => t.id)).toEqual(['t4', 't2']);

    expect(byCat[1]).toMatchObject({
      categoryId: CAT_TRANS.id,
      categoryName: 'Transporte',
      totalCents: 50000n,
      sharePercent: 20,
      barWidthPercent: 25,
    });
  });

  it('agrupa gastos por cartão incluindo cartão removido', () => {
    const byCard = computeExpensesByCard(
      sampleTransactions,
      cardsById,
      'month',
      '2026-12',
    );

    expect(byCard).toHaveLength(3);
    // Inter e Nubank empatam em 100000n -> ordenação alfabética
    expect(byCard[0]).toEqual({
      cardId: CARD_INTER.id,
      cardName: 'Inter',
      totalCents: 100000n,
      isRemoved: false,
    });
    expect(byCard[1]).toEqual({
      cardId: CARD_NU.id,
      cardName: 'Nubank',
      totalCents: 100000n,
      isRemoved: false,
    });
    expect(byCard[2]).toEqual({
      cardId: null,
      cardName: 'Cartão removido',
      totalCents: 50000n,
      isRemoved: true,
    });
  });

  it('projeta parcelas futuras para os próximos 6 meses e total comprometido além da janela', () => {
    const projection = computeFutureInstallmentsProjection(
      sampleTransactions,
      '2026-12',
      6,
    );

    expect(projection.months).toEqual([
      { monthKey: '2027-01', totalCents: 100000n },
      { monthKey: '2027-02', totalCents: 100000n },
      { monthKey: '2027-03', totalCents: 0n },
      { monthKey: '2027-04', totalCents: 0n },
      { monthKey: '2027-05', totalCents: 0n },
      { monthKey: '2027-06', totalCents: 0n },
    ]);

    // Inclui 2027-01 (100000) + 2027-02 (100000) + 2027-08 (25000)
    expect(projection.totalCommittedCents).toBe(225000n);
  });
});
