import { z } from 'zod';
import { addMonthsToDate, isValidIsoDate, monthKeyFromDate } from './dates';
import {
  type Cents,
  assertPositiveCents,
  parseBrlToCents,
  splitIntoInstallments,
} from './money';

export const DESCRIPTION_MAX_LENGTH = 200;
export const MAX_INSTALLMENTS = 48;

export const transactionTypeSchema = z.enum(['despesa', 'receita']);
export type TransactionType = z.infer<typeof transactionTypeSchema>;

export const paymentMethodSchema = z.enum(['dinheiro', 'debito', 'cartao']);
export type PaymentMethod = z.infer<typeof paymentMethodSchema>;

export const editInstallmentScopeSchema = z.enum(['single', 'future']);
export type EditInstallmentScope = z.infer<typeof editInstallmentScopeSchema>;

export const deleteInstallmentScopeSchema = z.enum(['single', 'future', 'all']);
export type DeleteInstallmentScope = z.infer<typeof deleteInstallmentScopeSchema>;

export interface Transaction {
  id: string;
  type: TransactionType;
  description: string;
  amountCents: Cents;
  date: string;
  categoryId: string;
  method: PaymentMethod | null;
  cardId: string | null;
  installmentGroupId: string | null;
  installmentIndex: number;
  installmentTotal: number;
  createdAt: string;
  updatedAt: string;
}

/**
 * Versão serializável (JSON-safe) de Transaction para trafegar entre Server Components
 * e Client Components preservando precisão exata de centavos via string.
 */
export interface TransactionDTO {
  id: string;
  type: TransactionType;
  description: string;
  amountCents: string;
  date: string;
  categoryId: string;
  method: PaymentMethod | null;
  cardId: string | null;
  installmentGroupId: string | null;
  installmentIndex: number;
  installmentTotal: number;
  createdAt: string;
  updatedAt: string;
}

export function toTransactionDTO(t: Transaction): TransactionDTO {
  return {
    ...t,
    amountCents: t.amountCents.toString(),
  };
}

export function fromTransactionDTO(dto: TransactionDTO): Transaction {
  return {
    ...dto,
    amountCents: BigInt(dto.amountCents),
  };
}

export function normalizeDescription(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

const descriptionSchema = z
  .string()
  .transform(normalizeDescription)
  .refine((v) => v.length >= 1, 'Digite uma descrição.')
  .refine(
    (v) => v.length <= DESCRIPTION_MAX_LENGTH,
    `A descrição deve ter no máximo ${DESCRIPTION_MAX_LENGTH} caracteres.`,
  );

const positiveBrlAmountSchema = z.string().transform((raw, ctx) => {
  try {
    return assertPositiveCents(parseBrlToCents(raw));
  } catch (error) {
    ctx.addIssue({
      code: 'custom',
      message:
        error instanceof Error ? error.message : 'Valor monetário inválido.',
    });
    return z.NEVER;
  }
});

const isoDateSchema = z
  .string()
  .refine(isValidIsoDate, 'Selecione uma data válida.');

export const createTransactionInputSchema = z
  .object({
    type: transactionTypeSchema,
    description: descriptionSchema,
    amount: positiveBrlAmountSchema,
    date: isoDateSchema,
    categoryId: z.string().uuid('Selecione uma categoria válida.'),
    method: paymentMethodSchema.nullable().optional().default(null),
    cardId: z.string().uuid('Cartão inválido.').nullable().optional().default(null),
    installments: z
      .number()
      .int('O número de parcelas deve ser inteiro.')
      .min(1, 'Mínimo de 1 parcela.')
      .max(MAX_INSTALLMENTS, `Máximo de ${MAX_INSTALLMENTS} parcelas.`)
      .optional()
      .default(1),
  })
  .superRefine((data, ctx) => {
    if (data.type === 'receita') {
      if (data.method !== null) {
        ctx.addIssue({
          code: 'custom',
          path: ['method'],
          message: 'Receitas não possuem forma de pagamento.',
        });
      }
      if (data.cardId !== null) {
        ctx.addIssue({
          code: 'custom',
          path: ['cardId'],
          message: 'Receitas não podem ser vinculadas a um cartão.',
        });
      }
      if (data.installments !== 1) {
        ctx.addIssue({
          code: 'custom',
          path: ['installments'],
          message: 'Receitas não podem ser parceladas.',
        });
      }
      return;
    }

    // type === 'despesa'
    if (data.method === null) {
      ctx.addIssue({
        code: 'custom',
        path: ['method'],
        message: 'Selecione a forma de pagamento.',
      });
      return;
    }

    if (data.method === 'cartao') {
      if (data.cardId === null) {
        ctx.addIssue({
          code: 'custom',
          path: ['cardId'],
          message: 'Selecione um cartão de crédito.',
        });
      }
      if (data.amount < BigInt(data.installments)) {
        ctx.addIssue({
          code: 'custom',
          path: ['installments'],
          message: 'O valor total deve ser de pelo menos R$ 0,01 por parcela.',
        });
      }
    } else {
      if (data.cardId !== null) {
        ctx.addIssue({
          code: 'custom',
          path: ['cardId'],
          message: 'Cartão só pode ser informado em compras no crédito.',
        });
      }
      if (data.installments !== 1) {
        ctx.addIssue({
          code: 'custom',
          path: ['installments'],
          message: 'Parcelamento está disponível apenas para cartão de crédito.',
        });
      }
    }
  });

export type CreateTransactionInput = z.infer<typeof createTransactionInputSchema>;

export const updateTransactionInputSchema = z
  .object({
    transactionId: z.string().uuid('Lançamento inválido.'),
    type: transactionTypeSchema,
    description: descriptionSchema,
    amount: positiveBrlAmountSchema,
    date: isoDateSchema,
    categoryId: z.string().uuid('Selecione uma categoria válida.'),
    method: paymentMethodSchema.nullable().optional().default(null),
    cardId: z.string().uuid('Cartão inválido.').nullable().optional().default(null),
    scope: editInstallmentScopeSchema.optional().default('single'),
  })
  .superRefine((data, ctx) => {
    if (data.type === 'receita') {
      if (data.method !== null || data.cardId !== null) {
        ctx.addIssue({
          code: 'custom',
          path: ['method'],
          message: 'Receitas não possuem forma de pagamento nem cartão.',
        });
      }
      return;
    }

    if (data.method === null) {
      ctx.addIssue({
        code: 'custom',
        path: ['method'],
        message: 'Selecione a forma de pagamento.',
      });
      return;
    }

    if (data.method !== 'cartao' && data.cardId !== null) {
      ctx.addIssue({
        code: 'custom',
        path: ['cardId'],
        message: 'Cartão só pode ser informado em compras no crédito.',
      });
    }
  });

export type UpdateTransactionInput = z.infer<typeof updateTransactionInputSchema>;

export const deleteTransactionInputSchema = z.object({
  transactionId: z.string().uuid('Lançamento inválido.'),
  scope: deleteInstallmentScopeSchema.optional().default('single'),
});

export type DeleteTransactionInput = z.infer<typeof deleteTransactionInputSchema>;

export interface NewTransactionItem {
  type: TransactionType;
  description: string;
  amountCents: Cents;
  date: string;
  categoryId: string;
  method: PaymentMethod | null;
  cardId: string | null;
  installmentGroupId: string | null;
  installmentIndex: number;
  installmentTotal: number;
}

/**
 * Expande um lançamento validado em 1 ou N parcelas com datas mensais
 * e distribuição exata de centavos (resto na 1ª parcela).
 */
export function buildTransactionBatch(
  input: CreateTransactionInput,
  installmentGroupId: string | null,
): NewTransactionItem[] {
  const total = input.installments;
  if (total === 1) {
    return [
      {
        type: input.type,
        description: input.description,
        amountCents: input.amount,
        date: input.date,
        categoryId: input.categoryId,
        method: input.type === 'receita' ? null : input.method,
        cardId: input.method === 'cartao' ? input.cardId : null,
        installmentGroupId: null,
        installmentIndex: 1,
        installmentTotal: 1,
      },
    ];
  }

  if (!installmentGroupId) {
    throw new Error('installmentGroupId é obrigatório para lançamentos parcelados.');
  }

  const amounts = splitIntoInstallments(input.amount, total);
  return amounts.map((amountCents, index) => ({
    type: input.type,
    description: input.description,
    amountCents,
    date: addMonthsToDate(input.date, index),
    categoryId: input.categoryId,
    method: 'cartao',
    cardId: input.cardId,
    installmentGroupId,
    installmentIndex: index + 1,
    installmentTotal: total,
  }));
}

export interface ExtratoFilters {
  type: 'all' | TransactionType;
  categoryId: 'all' | string;
  method: 'all' | 'dinheiro' | 'debito' | 'removed_card' | `card:${string}`;
}

export function sortTransactionsDesc(transactions: Transaction[]): Transaction[] {
  return [...transactions].sort((a, b) => {
    const dateCmp = b.date.localeCompare(a.date);
    if (dateCmp !== 0) return dateCmp;
    const createdCmp = b.createdAt.localeCompare(a.createdAt);
    if (createdCmp !== 0) return createdCmp;
    return b.id.localeCompare(a.id);
  });
}

export function filterMonthTransactions(
  transactions: Transaction[],
  monthKey: string,
  filters: ExtratoFilters,
): Transaction[] {
  const filtered = transactions.filter((t) => {
    if (monthKeyFromDate(t.date) !== monthKey) return false;
    if (filters.type !== 'all' && t.type !== filters.type) return false;
    if (filters.categoryId !== 'all' && t.categoryId !== filters.categoryId) {
      return false;
    }
    if (filters.method !== 'all') {
      if (filters.method === 'dinheiro' || filters.method === 'debito') {
        if (t.method !== filters.method) return false;
      } else if (filters.method === 'removed_card') {
        if (t.method !== 'cartao' || t.cardId !== null) return false;
      } else if (filters.method.startsWith('card:')) {
        const targetCardId = filters.method.slice(5);
        if (t.cardId !== targetCardId) return false;
      }
    }
    return true;
  });

  return sortTransactionsDesc(filtered);
}

export interface DayGroup {
  date: string;
  items: Transaction[];
}

export function groupTransactionsByDate(transactions: Transaction[]): DayGroup[] {
  const ordered = sortTransactionsDesc(transactions);
  const map = new Map<string, Transaction[]>();

  for (const t of ordered) {
    const existing = map.get(t.date);
    if (existing) {
      existing.push(t);
    } else {
      map.set(t.date, [t]);
    }
  }

  return Array.from(map.entries()).map(([date, items]) => ({ date, items }));
}

export interface MonthSummary {
  incomeCents: Cents;
  expenseCents: Cents;
  balanceCents: Cents;
  savingsRatePercent: number | null;
}

export function computeMonthSummary(
  transactions: Transaction[],
  monthKey: string,
): MonthSummary {
  let incomeCents = 0n;
  let expenseCents = 0n;

  for (const t of transactions) {
    if (monthKeyFromDate(t.date) !== monthKey) continue;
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

export interface CardTotals {
  selectedMonthCents: Cents;
  pendingInstallmentsCents: Cents;
}

export function computeCardTotals(
  transactions: Transaction[],
  cardId: string,
  selectedMonthKey: string,
  currentMonthKey: string,
): CardTotals {
  const currentMonthStart = `${currentMonthKey}-01`;
  let selectedMonthCents = 0n;
  let pendingInstallmentsCents = 0n;

  for (const t of transactions) {
    if (t.cardId !== cardId) continue;
    if (monthKeyFromDate(t.date) === selectedMonthKey) {
      selectedMonthCents += t.amountCents;
    }
    if (t.installmentTotal > 1 && t.date >= currentMonthStart) {
      pendingInstallmentsCents += t.amountCents;
    }
  }

  return {
    selectedMonthCents,
    pendingInstallmentsCents,
  };
}
