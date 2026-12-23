import { z } from 'zod';

export const CATEGORY_NAME_MAX_LENGTH = 60;

export const CATEGORY_TYPES = ['despesa', 'receita'] as const;
export type CategoryType = (typeof CATEGORY_TYPES)[number];

export interface Category {
  id: string;
  type: CategoryType;
  name: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export const DEFAULT_EXPENSE_CATEGORIES = [
  'Alimentação',
  'Transporte',
  'Moradia',
  'Lazer',
  'Saúde',
  'Educação',
  'Assinaturas',
  'Compras',
  'Contas',
  'Outros',
] as const;

export const DEFAULT_INCOME_CATEGORIES = [
  'Salário',
  'Freelance',
  'Investimentos',
  'Reembolso',
  'Outros',
] as const;

export interface DefaultCategorySeed {
  type: CategoryType;
  name: string;
  sortOrder: number;
}

/**
 * Retorna a lista ordenada das categorias padrão (compatíveis com app_financas.html)
 * para inicialização da conta de um novo usuário.
 */
export function getDefaultCategoriesSeed(): DefaultCategorySeed[] {
  const expenses: DefaultCategorySeed[] = DEFAULT_EXPENSE_CATEGORIES.map(
    (name, index) => ({
      type: 'despesa',
      name,
      sortOrder: index,
    }),
  );

  const incomes: DefaultCategorySeed[] = DEFAULT_INCOME_CATEGORIES.map(
    (name, index) => ({
      type: 'receita',
      name,
      sortOrder: index,
    }),
  );

  return [...expenses, ...incomes];
}

/**
 * Normaliza o nome de uma categoria removendo espaços nas pontas e colapsando espaços múltiplos.
 */
export function normalizeCategoryName(rawName: string): string {
  return rawName.trim().replace(/\s+/g, ' ');
}

export const categoryTypeSchema = z.enum(CATEGORY_TYPES, {
  message: 'Tipo de categoria inválido.',
});

export const categoryNameSchema = z
  .string()
  .transform(normalizeCategoryName)
  .pipe(
    z
      .string()
      .min(1, 'Digite um nome para a categoria.')
      .max(
        CATEGORY_NAME_MAX_LENGTH,
        `O nome da categoria deve ter no máximo ${CATEGORY_NAME_MAX_LENGTH} caracteres.`,
      ),
  );

export const createCategoryInputSchema = z.object({
  type: categoryTypeSchema,
  name: categoryNameSchema,
});

export const renameCategoryInputSchema = z.object({
  categoryId: z.string().uuid('Categoria inválida.'),
  name: categoryNameSchema,
});

export const deleteCategoryInputSchema = z.object({
  categoryId: z.string().uuid('Categoria inválida.'),
});

export type CreateCategoryInput = z.infer<typeof createCategoryInputSchema>;
export type RenameCategoryInput = z.infer<typeof renameCategoryInputSchema>;
export type DeleteCategoryInput = z.infer<typeof deleteCategoryInputSchema>;

/**
 * Verifica duplicidade de nome dentro do mesmo tipo (despesa ou receita), case-insensitive.
 */
export function isDuplicateCategoryName(
  categories: readonly Pick<Category, 'id' | 'type' | 'name'>[],
  type: CategoryType,
  candidateName: string,
  excludeCategoryId?: string,
): boolean {
  const target = normalizeCategoryName(candidateName).toLowerCase();
  if (target.length === 0) {
    return false;
  }

  return categories.some(
    (cat) =>
      cat.type === type &&
      cat.id !== excludeCategoryId &&
      normalizeCategoryName(cat.name).toLowerCase() === target,
  );
}

export type DeleteCategoryCheck =
  | { allowed: true }
  | { allowed: false; reason: string };

/**
 * Regras de negócio para exclusão de categoria:
 * 1. Não pode remover se houver lançamentos vinculados.
 * 2. Deve manter ao menos uma categoria daquele tipo.
 */
export function canDeleteCategory(
  sameTypeCount: number,
  linkedTransactionsCount: number,
): DeleteCategoryCheck {
  if (linkedTransactionsCount > 0) {
    return {
      allowed: false,
      reason:
        'Categoria em uso por lançamentos. Altere os lançamentos antes de remover.',
    };
  }

  if (sameTypeCount <= 1) {
    return {
      allowed: false,
      reason: 'Mantenha ao menos uma categoria cadastrada.',
    };
  }

  return { allowed: true };
}
