import { z } from 'zod';
import { type Card, CARD_NAME_MAX_LENGTH, normalizeCardName } from './cards';
import {
  type Category,
  CATEGORY_NAME_MAX_LENGTH,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  normalizeCategoryName,
} from './categories';
import { isValidIsoDate } from './dates';
import { type Cents, assertPositiveCents, parseBrlToCents } from './money';
import {
  DESCRIPTION_MAX_LENGTH,
  MAX_INSTALLMENTS,
  type PaymentMethod,
  type Transaction,
  type TransactionType,
  normalizeDescription,
  paymentMethodSchema,
  transactionTypeSchema,
} from './transactions';

export const MAX_BACKUP_JSON_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_IMPORT_CARDS = 100;
export const MAX_IMPORT_CATEGORIES_PER_TYPE = 200;
export const MAX_IMPORT_TRANSACTIONS = 10_000;
export const REPLACE_CONFIRMATION_WORD = 'SUBSTITUIR';

export const importModeSchema = z.enum(['merge', 'replace']);
export type ImportMode = z.infer<typeof importModeSchema>;

export interface LegacyBackupCard {
  id: string;
  name: string;
}

export interface LegacyBackupTransaction {
  id: string;
  type: TransactionType;
  description: string;
  amount: number;
  date: string;
  category: string;
  method: PaymentMethod | null;
  cardId: string | null;
  groupId: string | null;
  instIndex: number;
  instTotal: number;
}

export interface LegacyBackupPayload {
  cards: LegacyBackupCard[];
  categories: {
    despesa: string[];
    receita: string[];
  };
  transactions: LegacyBackupTransaction[];
}

export function centsToJsonAmount(cents: Cents): number {
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  const whole = abs / 100n;
  const frac = (abs % 100n).toString().padStart(2, '0');
  const num = Number(`${negative ? '-' : ''}${whole}.${frac}`);
  return num;
}

export function parseJsonAmountToCents(raw: unknown): Cents {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw <= 0) {
      throw new Error('Valor monetário deve ser um número positivo.');
    }
    const fixed = raw.toFixed(2);
    const [wholeStr = '0', fracStr = '00'] = fixed.split('.');
    const cents = BigInt(wholeStr) * 100n + BigInt(fracStr);
    return assertPositiveCents(cents);
  }

  if (typeof raw === 'string') {
    return assertPositiveCents(parseBrlToCents(raw));
  }

  throw new Error('Valor monetário inválido no arquivo JSON.');
}

/**
 * Gera o JSON compatível com `app_financas.html`.
 */
export function buildBackupPayload(
  cards: Card[],
  categories: Category[],
  transactions: Transaction[],
): LegacyBackupPayload {
  const categoriesById = new Map(categories.map((c) => [c.id, c]));

  const despesaCats = categories
    .filter((c) => c.type === 'despesa')
    .map((c) => c.name);
  const receitaCats = categories
    .filter((c) => c.type === 'receita')
    .map((c) => c.name);

  return {
    cards: cards.map((c) => ({ id: c.id, name: c.name })),
    categories: {
      despesa:
        despesaCats.length > 0 ? despesaCats : [...DEFAULT_EXPENSE_CATEGORIES],
      receita:
        receitaCats.length > 0 ? receitaCats : [...DEFAULT_INCOME_CATEGORIES],
    },
    transactions: transactions.map((t) => ({
      id: t.id,
      type: t.type,
      description: t.description,
      amount: centsToJsonAmount(t.amountCents),
      date: t.date,
      category: categoriesById.get(t.categoryId)?.name ?? 'Outros',
      method: t.type === 'receita' ? null : t.method,
      cardId: t.type === 'despesa' && t.method === 'cartao' ? t.cardId : null,
      groupId: t.installmentGroupId,
      instIndex: t.installmentIndex,
      instTotal: t.installmentTotal,
    })),
  };
}

const legacyCardSchema = z.object({
  id: z.string().trim().min(1, 'Cartão sem identificador no JSON.'),
  name: z
    .string()
    .transform(normalizeCardName)
    .refine(
      (v) => v.length >= 1 && v.length <= CARD_NAME_MAX_LENGTH,
      `Nome de cartão inválido no JSON (1 a ${CARD_NAME_MAX_LENGTH} caracteres).`,
    ),
});

const legacyCategoryNameSchema = z
  .string()
  .transform(normalizeCategoryName)
  .refine(
    (v) => v.length >= 1 && v.length <= CATEGORY_NAME_MAX_LENGTH,
    `Nome de categoria inválido no JSON (1 a ${CATEGORY_NAME_MAX_LENGTH} caracteres).`,
  );

const legacyAmountSchema = z.union([z.number(), z.string()]).transform((raw, ctx) => {
  try {
    return parseJsonAmountToCents(raw);
  } catch (error) {
    ctx.addIssue({
      code: 'custom',
      message:
        error instanceof Error ? error.message : 'Valor inválido no JSON.',
    });
    return z.NEVER;
  }
});

const legacyTransactionSchema = z
  .object({
    id: z.string().optional(),
    type: transactionTypeSchema,
    description: z
      .string()
      .transform(normalizeDescription)
      .refine(
        (v) => v.length >= 1 && v.length <= DESCRIPTION_MAX_LENGTH,
        `Descrição inválida no JSON (1 a ${DESCRIPTION_MAX_LENGTH} caracteres).`,
      ),
    amount: legacyAmountSchema,
    date: z.string().refine(isValidIsoDate, 'Data inválida no JSON (use YYYY-MM-DD).'),
    category: legacyCategoryNameSchema,
    method: paymentMethodSchema.nullable().optional().default(null),
    cardId: z.string().nullable().optional().default(null),
    groupId: z.string().nullable().optional().default(null),
    instIndex: z.number().int().min(1).max(MAX_INSTALLMENTS).optional().default(1),
    instTotal: z.number().int().min(1).max(MAX_INSTALLMENTS).optional().default(1),
  })
  .superRefine((t, ctx) => {
    if (t.instIndex > t.instTotal) {
      ctx.addIssue({
        code: 'custom',
        path: ['instIndex'],
        message: 'Índice de parcela não pode ser maior que o total de parcelas.',
      });
    }
    if (t.type === 'despesa' && t.method === null) {
      ctx.addIssue({
        code: 'custom',
        path: ['method'],
        message: 'Despesa sem forma de pagamento no JSON.',
      });
    }
  });

export const legacyBackupPayloadSchema = z.object({
  cards: z
    .array(legacyCardSchema)
    .max(MAX_IMPORT_CARDS, `Máximo de ${MAX_IMPORT_CARDS} cartões por importação.`)
    .optional()
    .default([]),
  categories: z
    .object({
      despesa: z
        .array(legacyCategoryNameSchema)
        .max(MAX_IMPORT_CATEGORIES_PER_TYPE)
        .optional()
        .default([]),
      receita: z
        .array(legacyCategoryNameSchema)
        .max(MAX_IMPORT_CATEGORIES_PER_TYPE)
        .optional()
        .default([]),
    })
    .nullable()
    .optional()
    .default({ despesa: [], receita: [] }),
  transactions: z
    .array(legacyTransactionSchema)
    .max(
      MAX_IMPORT_TRANSACTIONS,
      `Máximo de ${MAX_IMPORT_TRANSACTIONS} lançamentos por importação.`,
    )
    .optional()
    .default([]),
});

export type ParsedLegacyBackup = z.infer<typeof legacyBackupPayloadSchema>;

export const importBackupInputSchema = z
  .object({
    rawJson: z
      .string()
      .min(2, 'Selecione um arquivo JSON válido.')
      .refine(
        (s) => new TextEncoder().encode(s).byteLength <= MAX_BACKUP_JSON_BYTES,
        'O arquivo JSON excede o limite de 2 MB.',
      ),
    mode: importModeSchema.default('merge'),
    confirmationText: z.string().optional().default(''),
  })
  .superRefine((data, ctx) => {
    if (
      data.mode === 'replace' &&
      data.confirmationText.trim().toUpperCase() !== REPLACE_CONFIRMATION_WORD
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['confirmationText'],
        message: `Digite "${REPLACE_CONFIRMATION_WORD}" para confirmar a substituição completa dos dados.`,
      });
    }
  });

export type ImportBackupInput = z.infer<typeof importBackupInputSchema>;

export function parseBackupJson(rawJson: string): ParsedLegacyBackup {
  let decoded: unknown;
  try {
    decoded = JSON.parse(rawJson);
  } catch {
    throw new Error('Arquivo JSON inválido ou malformado.');
  }

  const parsed = legacyBackupPayloadSchema.safeParse(decoded);
  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ??
        'Estrutura do arquivo JSON não é compatível com o Livro-Caixa.',
    );
  }

  return parsed.data;
}

export interface NormalizedImportTransaction {
  type: TransactionType;
  description: string;
  amountCents: Cents;
  date: string;
  categoryName: string;
  method: PaymentMethod | null;
  cardName: string | null;
  legacyGroupId: string | null;
  installmentIndex: number;
  installmentTotal: number;
}

export interface ImportPlan {
  cardsToEnsure: string[];
  categoriesToEnsure: {
    despesa: string[];
    receita: string[];
  };
  transactionsToInsert: NormalizedImportTransaction[];
  skippedDuplicates: number;
}

export function buildTransactionSignature(params: {
  type: TransactionType;
  date: string;
  amountCents: Cents;
  description: string;
  categoryName: string;
  method: PaymentMethod | null;
  cardName: string | null;
  installmentIndex: number;
  installmentTotal: number;
}): string {
  return [
    params.type,
    params.date,
    params.amountCents.toString(),
    normalizeDescription(params.description).toLowerCase(),
    normalizeCategoryName(params.categoryName).toLowerCase(),
    params.method ?? '',
    params.cardName ? normalizeCardName(params.cardName).toLowerCase() : '',
    String(params.installmentIndex),
    String(params.installmentTotal),
  ].join('|');
}

function dedupeNamesCaseInsensitive(names: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const name of names) {
    const key = name.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(name);
    }
  }
  return result;
}

/**
 * Prepara o plano determinístico de importação (cards, categories e transactions),
 * resolvendo referências de cartões/categorias e aplicando deduplicação em multiconjunto
 * no modo `merge`.
 */
export function planBackupImport(
  parsed: ParsedLegacyBackup,
  mode: ImportMode,
  existing: {
    cards: Card[];
    categories: Category[];
    transactions: Transaction[];
  },
): ImportPlan {
  const legacyCardNameById = new Map<string, string>();
  for (const card of parsed.cards) {
    legacyCardNameById.set(card.id, card.name);
  }

  const cardsToEnsure = dedupeNamesCaseInsensitive(parsed.cards.map((c) => c.name));

  const despesaNames = [...(parsed.categories?.despesa ?? [])];
  const receitaNames = [...(parsed.categories?.receita ?? [])];

  const normalizedTxns: NormalizedImportTransaction[] = parsed.transactions.map((t) => {
    if (t.type === 'despesa') {
      despesaNames.push(t.category);
    } else {
      receitaNames.push(t.category);
    }

    const method: PaymentMethod | null = t.type === 'receita' ? null : t.method;
    const cardName =
      t.type === 'despesa' && method === 'cartao' && t.cardId
        ? legacyCardNameById.get(t.cardId) ?? null
        : null;

    return {
      type: t.type,
      description: t.description,
      amountCents: t.amount,
      date: t.date,
      categoryName: t.category,
      method,
      cardName,
      legacyGroupId: t.instTotal > 1 ? t.groupId : null,
      installmentIndex: t.type === 'receita' ? 1 : t.instIndex,
      installmentTotal: t.type === 'receita' ? 1 : t.instTotal,
    };
  });

  const finalDespesa = dedupeNamesCaseInsensitive(despesaNames);
  const finalReceita = dedupeNamesCaseInsensitive(receitaNames);

  if (mode === 'replace') {
    return {
      cardsToEnsure,
      categoriesToEnsure: {
        despesa:
          finalDespesa.length > 0 ? finalDespesa : [...DEFAULT_EXPENSE_CATEGORIES],
        receita:
          finalReceita.length > 0 ? finalReceita : [...DEFAULT_INCOME_CATEGORIES],
      },
      transactionsToInsert: normalizedTxns,
      skippedDuplicates: 0,
    };
  }

  // Modo merge: deduplicação em multiconjunto contra transações existentes
  const existingCatById = new Map(existing.categories.map((c) => [c.id, c.name]));
  const existingCardById = new Map(existing.cards.map((c) => [c.id, c.name]));

  const existingCounts = new Map<string, number>();
  for (const t of existing.transactions) {
    const sig = buildTransactionSignature({
      type: t.type,
      date: t.date,
      amountCents: t.amountCents,
      description: t.description,
      categoryName: existingCatById.get(t.categoryId) ?? 'Outros',
      method: t.method,
      cardName: t.cardId ? existingCardById.get(t.cardId) ?? null : null,
      installmentIndex: t.installmentIndex,
      installmentTotal: t.installmentTotal,
    });
    existingCounts.set(sig, (existingCounts.get(sig) ?? 0) + 1);
  }

  const transactionsToInsert: NormalizedImportTransaction[] = [];
  let skippedDuplicates = 0;

  for (const item of normalizedTxns) {
    const sig = buildTransactionSignature({
      type: item.type,
      date: item.date,
      amountCents: item.amountCents,
      description: item.description,
      categoryName: item.categoryName,
      method: item.method,
      cardName: item.cardName,
      installmentIndex: item.installmentIndex,
      installmentTotal: item.installmentTotal,
    });

    const remaining = existingCounts.get(sig) ?? 0;
    if (remaining > 0) {
      existingCounts.set(sig, remaining - 1);
      skippedDuplicates += 1;
    } else {
      transactionsToInsert.push(item);
    }
  }

  return {
    cardsToEnsure,
    categoriesToEnsure: {
      despesa: finalDespesa,
      receita: finalReceita,
    },
    transactionsToInsert,
    skippedDuplicates,
  };
}
