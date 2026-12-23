import { describe, expect, it } from 'vitest';
import {
  buildBackupPayload,
  centsToJsonAmount,
  importBackupInputSchema,
  parseBackupJson,
  parseJsonAmountToCents,
  planBackupImport,
} from './backup';
import type { Card } from './cards';
import type { Category } from './categories';
import type { Transaction } from './transactions';

const CARD_NU: Card = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Nubank',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const CAT_FOOD: Category = {
  id: '22222222-2222-4222-8222-222222222222',
  type: 'despesa',
  name: 'Alimentação',
  sortOrder: 0,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const CAT_SAL: Category = {
  id: '33333333-3333-4333-8333-333333333333',
  type: 'receita',
  name: 'Salário',
  sortOrder: 0,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const TXN_1: Transaction = {
  id: '44444444-4444-4444-8444-444444444444',
  type: 'despesa',
  description: 'Café',
  amountCents: 1999n,
  date: '2026-12-20',
  categoryId: CAT_FOOD.id,
  method: 'cartao',
  cardId: CARD_NU.id,
  installmentGroupId: null,
  installmentIndex: 1,
  installmentTotal: 1,
  createdAt: '2026-12-20T10:00:00Z',
  updatedAt: '2026-12-20T10:00:00Z',
};

describe('domain/backup', () => {
  it('converte centavos <-> número JSON sem perda de precisão', () => {
    expect(centsToJsonAmount(1999n)).toBe(19.99);
    expect(centsToJsonAmount(1n)).toBe(0.01);
    expect(centsToJsonAmount(10000n)).toBe(100);
    expect(parseJsonAmountToCents(19.99)).toBe(1999n);
    expect(parseJsonAmountToCents('33,34')).toBe(3334n);
    expect(() => parseJsonAmountToCents(0)).toThrow();
    expect(() => parseJsonAmountToCents(-10)).toThrow();
  });

  it('exporta JSON no formato exato do app_financas.html', () => {
    const payload = buildBackupPayload([CARD_NU], [CAT_FOOD, CAT_SAL], [TXN_1]);

    expect(payload).toEqual({
      cards: [{ id: CARD_NU.id, name: 'Nubank' }],
      categories: {
        despesa: ['Alimentação'],
        receita: ['Salário'],
      },
      transactions: [
        {
          id: TXN_1.id,
          type: 'despesa',
          description: 'Café',
          amount: 19.99,
          date: '2026-12-20',
          category: 'Alimentação',
          method: 'cartao',
          cardId: CARD_NU.id,
          groupId: null,
          instIndex: 1,
          instTotal: 1,
        },
      ],
    });
  });

  it('valida confirmação obrigatória no modo replace', () => {
    const missingConfirm = importBackupInputSchema.safeParse({
      rawJson: '{}',
      mode: 'replace',
      confirmationText: 'nao',
    });
    expect(missingConfirm.success).toBe(false);

    const validReplace = importBackupInputSchema.safeParse({
      rawJson: '{}',
      mode: 'replace',
      confirmationText: 'substituir',
    });
    expect(validReplace.success).toBe(true);
  });

  it('rejeita JSON malformado ou com campos inválidos', () => {
    expect(() => parseBackupJson('{invalido')).toThrow('Arquivo JSON inválido');
    expect(() =>
      parseBackupJson(
        JSON.stringify({
          transactions: [
            {
              type: 'despesa',
              description: 'Sem método',
              amount: 10,
              date: '2026-12-20',
              category: 'Alimentação',
              method: null,
            },
          ],
        }),
      ),
    ).toThrow('Despesa sem forma de pagamento');
  });

  it('planeja importação em modo merge com deduplicação em multiconjunto e preserva cartão removido', () => {
    const legacyJson = JSON.stringify({
      cards: [{ id: 'old-nu', name: 'Nubank' }],
      categories: { despesa: ['Alimentação'], receita: ['Salário'] },
      transactions: [
        // Duplicata exata de TXN_1
        {
          id: 'l1',
          type: 'despesa',
          description: 'Café',
          amount: 19.99,
          date: '2026-12-20',
          category: 'Alimentação',
          method: 'cartao',
          cardId: 'old-nu',
          groupId: null,
          instIndex: 1,
          instTotal: 1,
        },
        // Segundo café legítimo no mesmo dia (não deve ser descartado!)
        {
          id: 'l2',
          type: 'despesa',
          description: 'Café',
          amount: 19.99,
          date: '2026-12-20',
          category: 'Alimentação',
          method: 'cartao',
          cardId: 'old-nu',
          groupId: null,
          instIndex: 1,
          instTotal: 1,
        },
        // Compra em cartão já removido do arquivo + categoria nova fora da lista
        {
          id: 'l3',
          type: 'despesa',
          description: 'Livro',
          amount: 45.5,
          date: '2026-12-21',
          category: 'Cultura',
          method: 'cartao',
          cardId: 'deleted-card-id',
          groupId: 'legacy-grp-1',
          instIndex: 1,
          instTotal: 2,
        },
      ],
    });

    const parsed = parseBackupJson(legacyJson);
    const plan = planBackupImport(parsed, 'merge', {
      cards: [CARD_NU],
      categories: [CAT_FOOD, CAT_SAL],
      transactions: [TXN_1],
    });

    expect(plan.skippedDuplicates).toBe(1);
    expect(plan.transactionsToInsert).toHaveLength(2);
    expect(plan.categoriesToEnsure.despesa).toContain('Cultura');
    expect(plan.transactionsToInsert[1]).toMatchObject({
      description: 'Livro',
      amountCents: 4550n,
      cardName: null,
      method: 'cartao',
      legacyGroupId: 'legacy-grp-1',
      installmentIndex: 1,
      installmentTotal: 2,
    });
  });

  it('planeja importação em modo replace mantendo categorias padrão se arquivo vier vazio', () => {
    const parsed = parseBackupJson(JSON.stringify({ cards: [], transactions: [] }));
    const plan = planBackupImport(parsed, 'replace', {
      cards: [CARD_NU],
      categories: [CAT_FOOD, CAT_SAL],
      transactions: [TXN_1],
    });

    expect(plan.skippedDuplicates).toBe(0);
    expect(plan.categoriesToEnsure.despesa.length).toBeGreaterThan(0);
    expect(plan.categoriesToEnsure.receita.length).toBeGreaterThan(0);
  });
});
