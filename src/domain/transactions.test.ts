import { describe, expect, it } from 'vitest';
import {
  type Transaction,
  buildTransactionBatch,
  computeCardTotals,
  computeMonthSummary,
  createTransactionInputSchema,
  deleteTransactionInputSchema,
  filterMonthTransactions,
  fromTransactionDTO,
  groupTransactionsByDate,
  normalizeDescription,
  toTransactionDTO,
  updateTransactionInputSchema,
} from './transactions';

const CAT_EXPENSE = '11111111-1111-4111-8111-111111111111';
const CAT_INCOME = '22222222-2222-4222-8222-222222222222';
const CARD_1 = '33333333-3333-4333-8333-333333333333';
const CARD_2 = '44444444-4444-4444-8444-444444444444';
const GROUP_1 = '55555555-5555-4555-8555-555555555555';
const TXN_1 = '66666666-6666-4666-8666-666666666666';

function makeTxn(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: TXN_1,
    type: 'despesa',
    description: 'Almoço',
    amountCents: 3500n,
    date: '2026-12-10',
    categoryId: CAT_EXPENSE,
    method: 'dinheiro',
    cardId: null,
    installmentGroupId: null,
    installmentIndex: 1,
    installmentTotal: 1,
    createdAt: '2026-12-10T15:00:00.000Z',
    updatedAt: '2026-12-10T15:00:00.000Z',
    ...overrides,
  };
}

describe('transactions domain', () => {
  it('normaliza descrição e converte DTO preservando centavos em bigint', () => {
    expect(normalizeDescription('  Super   Mercado  ')).toBe('Super Mercado');
    const original = makeTxn({ amountCents: 9876543210123n });
    const dto = toTransactionDTO(original);
    expect(dto.amountCents).toBe('9876543210123');
    expect(fromTransactionDTO(dto)).toEqual(original);
  });

  it('valida criação de despesa à vista, parcelada no cartão e receita', () => {
    const expenseCash = createTransactionInputSchema.parse({
      type: 'despesa',
      description: '  Padaria ',
      amount: '24,50',
      date: '2026-12-22',
      categoryId: CAT_EXPENSE,
      method: 'dinheiro',
    });
    expect(expenseCash.description).toBe('Padaria');
    expect(expenseCash.amount).toBe(2450n);
    expect(expenseCash.installments).toBe(1);

    const expenseCard = createTransactionInputSchema.parse({
      type: 'despesa',
      description: 'Notebook',
      amount: '100,00',
      date: '2026-01-31',
      categoryId: CAT_EXPENSE,
      method: 'cartao',
      cardId: CARD_1,
      installments: 3,
    });
    const batch = buildTransactionBatch(expenseCard, GROUP_1);
    expect(batch).toHaveLength(3);
    expect(batch.map((b) => b.amountCents)).toEqual([3334n, 3333n, 3333n]);
    expect(batch.map((b) => b.date)).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
    ]);
    expect(batch.map((b) => b.installmentIndex)).toEqual([1, 2, 3]);
    expect(batch.every((b) => b.installmentGroupId === GROUP_1)).toBe(true);

    const income = createTransactionInputSchema.parse({
      type: 'receita',
      description: 'Salário',
      amount: '5.000,00',
      date: '2026-12-05',
      categoryId: CAT_INCOME,
    });
    const incomeBatch = buildTransactionBatch(income, null);
    expect(incomeBatch).toHaveLength(1);
    expect(incomeBatch[0]?.method).toBeNull();
    expect(incomeBatch[0]?.cardId).toBeNull();
    expect(incomeBatch[0]?.installmentGroupId).toBeNull();
  });

  it('rejeita combinações inválidas na criação de lançamento', () => {
    // Receita com método/cartão/parcelas
    expect(
      createTransactionInputSchema.safeParse({
        type: 'receita',
        description: 'Freela',
        amount: '100,00',
        date: '2026-12-22',
        categoryId: CAT_INCOME,
        method: 'dinheiro',
        cardId: CARD_1,
        installments: 2,
      }).success,
    ).toBe(false);

    // Despesa sem método
    expect(
      createTransactionInputSchema.safeParse({
        type: 'despesa',
        description: 'Café',
        amount: '10,00',
        date: '2026-12-22',
        categoryId: CAT_EXPENSE,
      }).success,
    ).toBe(false);

    // Despesa no cartão sem cardId
    expect(
      createTransactionInputSchema.safeParse({
        type: 'despesa',
        description: 'Tênis',
        amount: '200,00',
        date: '2026-12-22',
        categoryId: CAT_EXPENSE,
        method: 'cartao',
        cardId: null,
      }).success,
    ).toBe(false);

    // Despesa no débito parcelada ou com cartão
    expect(
      createTransactionInputSchema.safeParse({
        type: 'despesa',
        description: 'Mercado',
        amount: '100,00',
        date: '2026-12-22',
        categoryId: CAT_EXPENSE,
        method: 'debito',
        cardId: CARD_1,
        installments: 2,
      }).success,
    ).toBe(false);

    // Valor muito baixo para número de parcelas
    expect(
      createTransactionInputSchema.safeParse({
        type: 'despesa',
        description: 'Mini',
        amount: '0,02',
        date: '2026-12-22',
        categoryId: CAT_EXPENSE,
        method: 'cartao',
        cardId: CARD_1,
        installments: 3,
      }).success,
    ).toBe(false);

    // Valor zero ou inválido
    expect(
      createTransactionInputSchema.safeParse({
        type: 'despesa',
        description: 'Zero',
        amount: '0,00',
        date: '2026-12-22',
        categoryId: CAT_EXPENSE,
        method: 'dinheiro',
      }).success,
    ).toBe(false);

    // buildTransactionBatch parcelado sem installmentGroupId
    const parsedCard = createTransactionInputSchema.parse({
      type: 'despesa',
      description: 'Parcelado',
      amount: '100,00',
      date: '2026-12-22',
      categoryId: CAT_EXPENSE,
      method: 'cartao',
      cardId: CARD_1,
      installments: 2,
    });
    expect(() => buildTransactionBatch(parsedCard, null)).toThrow();
  });

  it('valida schemas de edição e exclusão com escopos de parcela', () => {
    const validUpdate = updateTransactionInputSchema.parse({
      transactionId: TXN_1,
      type: 'despesa',
      description: 'Compra atualizada',
      amount: '55,00',
      date: '2026-12-22',
      categoryId: CAT_EXPENSE,
      method: 'cartao',
      cardId: null, // permitido para cartão removido
      scope: 'future',
    });
    expect(validUpdate.scope).toBe('future');
    expect(validUpdate.amount).toBe(5500n);

    expect(
      updateTransactionInputSchema.safeParse({
        transactionId: TXN_1,
        type: 'receita',
        description: 'Salário',
        amount: '1000,00',
        date: '2026-12-22',
        categoryId: CAT_INCOME,
        method: 'dinheiro',
      }).success,
    ).toBe(false);

    expect(
      updateTransactionInputSchema.safeParse({
        transactionId: TXN_1,
        type: 'despesa',
        description: 'Sem método',
        amount: '10,00',
        date: '2026-12-22',
        categoryId: CAT_EXPENSE,
        method: null,
      }).success,
    ).toBe(false);

    expect(
      updateTransactionInputSchema.safeParse({
        transactionId: TXN_1,
        type: 'despesa',
        description: 'Débito com cartão',
        amount: '10,00',
        date: '2026-12-22',
        categoryId: CAT_EXPENSE,
        method: 'debito',
        cardId: CARD_1,
      }).success,
    ).toBe(false);

    expect(
      deleteTransactionInputSchema.parse({
        transactionId: TXN_1,
        scope: 'all',
      }),
    ).toEqual({ transactionId: TXN_1, scope: 'all' });
  });

  it('filtra extrato por mês, tipo, categoria e forma de pagamento e agrupa por dia', () => {
    const list: Transaction[] = [
      makeTxn({ id: 'a', date: '2026-12-20', method: 'dinheiro', amountCents: 1000n }),
      makeTxn({
        id: 'b',
        date: '2026-12-20',
        method: 'cartao',
        cardId: CARD_1,
        amountCents: 2000n,
        createdAt: '2026-12-20T18:00:00.000Z',
      }),
      makeTxn({
        id: 'c',
        date: '2026-12-15',
        method: 'cartao',
        cardId: null,
        amountCents: 3000n,
      }),
      makeTxn({
        id: 'd',
        type: 'receita',
        date: '2026-12-05',
        categoryId: CAT_INCOME,
        method: null,
        cardId: null,
        amountCents: 10000n,
      }),
      makeTxn({ id: 'e', date: '2026-11-28', amountCents: 500n }),
    ];

    const allDec = filterMonthTransactions(list, '2026-12', {
      type: 'all',
      categoryId: 'all',
      method: 'all',
    });
    expect(allDec.map((t) => t.id)).toEqual(['b', 'a', 'c', 'd']);

    const groups = groupTransactionsByDate(allDec);
    expect(groups.map((g) => g.date)).toEqual([
      '2026-12-20',
      '2026-12-15',
      '2026-12-05',
    ]);
    expect(groups[0]?.items.map((t) => t.id)).toEqual(['b', 'a']);

    expect(
      filterMonthTransactions(list, '2026-12', {
        type: 'receita',
        categoryId: CAT_INCOME,
        method: 'all',
      }).map((t) => t.id),
    ).toEqual(['d']);

    expect(
      filterMonthTransactions(list, '2026-12', {
        type: 'all',
        categoryId: 'all',
        method: 'dinheiro',
      }).map((t) => t.id),
    ).toEqual(['a']);

    expect(
      filterMonthTransactions(list, '2026-12', {
        type: 'all',
        categoryId: 'all',
        method: `card:${CARD_1}`,
      }).map((t) => t.id),
    ).toEqual(['b']);

    expect(
      filterMonthTransactions(list, '2026-12', {
        type: 'all',
        categoryId: 'all',
        method: 'removed_card',
      }).map((t) => t.id),
    ).toEqual(['c']);
  });

  it('calcula resumo mensal e totais por cartão corretamente', () => {
    const list: Transaction[] = [
      makeTxn({
        id: '1',
        type: 'receita',
        date: '2026-12-05',
        categoryId: CAT_INCOME,
        method: null,
        cardId: null,
        amountCents: 100000n,
      }),
      makeTxn({
        id: '2',
        date: '2026-12-10',
        method: 'cartao',
        cardId: CARD_1,
        amountCents: 25000n,
        installmentTotal: 3,
        installmentIndex: 1,
      }),
      makeTxn({
        id: '3',
        date: '2027-01-10',
        method: 'cartao',
        cardId: CARD_1,
        amountCents: 25000n,
        installmentTotal: 3,
        installmentIndex: 2,
      }),
      makeTxn({
        id: '4',
        date: '2026-11-10',
        method: 'cartao',
        cardId: CARD_1,
        amountCents: 10000n,
        installmentTotal: 2,
        installmentIndex: 1,
      }),
      makeTxn({
        id: '5',
        date: '2026-12-12',
        method: 'cartao',
        cardId: CARD_2,
        amountCents: 5000n,
      }),
    ];

    const summary = computeMonthSummary(list, '2026-12');
    expect(summary).toEqual({
      incomeCents: 100000n,
      expenseCents: 30000n,
      balanceCents: 70000n,
      savingsRatePercent: 70,
    });

    const emptyMonth = computeMonthSummary(list, '2026-06');
    expect(emptyMonth.savingsRatePercent).toBeNull();

    const card1Totals = computeCardTotals(list, CARD_1, '2026-12', '2026-12');
    expect(card1Totals).toEqual({
      selectedMonthCents: 25000n,
      pendingInstallmentsCents: 50000n,
    });
  });
});
