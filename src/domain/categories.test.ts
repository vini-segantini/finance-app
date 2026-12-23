import { describe, expect, it } from 'vitest';
import {
  CATEGORY_NAME_MAX_LENGTH,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  canDeleteCategory,
  createCategoryInputSchema,
  deleteCategoryInputSchema,
  getDefaultCategoriesSeed,
  isDuplicateCategoryName,
  normalizeCategoryName,
  renameCategoryInputSchema,
} from './categories';

describe('domain/categories', () => {
  describe('getDefaultCategoriesSeed', () => {
    it('retorna todas as categorias padrão de despesa e receita em ordem', () => {
      const seed = getDefaultCategoriesSeed();
      const expenses = seed.filter((c) => c.type === 'despesa');
      const incomes = seed.filter((c) => c.type === 'receita');

      expect(expenses.map((c) => c.name)).toEqual([
        ...DEFAULT_EXPENSE_CATEGORIES,
      ]);
      expect(incomes.map((c) => c.name)).toEqual([
        ...DEFAULT_INCOME_CATEGORIES,
      ]);
      expect(expenses[0]?.sortOrder).toBe(0);
      expect(incomes[0]?.sortOrder).toBe(0);
    });
  });

  describe('normalizeCategoryName', () => {
    it('remove espaços nas pontas e espaços duplicados', () => {
      expect(normalizeCategoryName('  Saúde   Pessoal ')).toBe('Saúde Pessoal');
    });
  });

  describe('schemas Zod', () => {
    it('valida criação de categoria', () => {
      const parsed = createCategoryInputSchema.parse({
        type: 'despesa',
        name: '  Pets  ',
      });
      expect(parsed).toEqual({ type: 'despesa', name: 'Pets' });
    });

    it('rejeita tipo inválido ou nome excedendo o limite', () => {
      expect(
        createCategoryInputSchema.safeParse({ type: 'outro', name: 'Pets' })
          .success,
      ).toBe(false);
      expect(
        createCategoryInputSchema.safeParse({
          type: 'receita',
          name: 'x'.repeat(CATEGORY_NAME_MAX_LENGTH + 1),
        }).success,
      ).toBe(false);
    });

    it('valida renomeação e exclusão por UUID', () => {
      const id = '22222222-2222-4222-8222-222222222222';
      expect(
        renameCategoryInputSchema.safeParse({
          categoryId: id,
          name: 'Mercado',
        }).success,
      ).toBe(true);
      expect(
        deleteCategoryInputSchema.safeParse({ categoryId: id }).success,
      ).toBe(true);
      expect(
        deleteCategoryInputSchema.safeParse({ categoryId: 'invalido' }).success,
      ).toBe(false);
    });
  });

  describe('isDuplicateCategoryName', () => {
    const categories = [
      { id: '1', type: 'despesa' as const, name: 'Outros' },
      { id: '2', type: 'receita' as const, name: 'Outros' },
      { id: '3', type: 'despesa' as const, name: 'Alimentação' },
    ];

    it('detecta duplicidade apenas dentro do mesmo tipo', () => {
      expect(isDuplicateCategoryName(categories, 'despesa', 'alimentação')).toBe(
        true,
      );
      expect(isDuplicateCategoryName(categories, 'receita', 'Alimentação')).toBe(
        false,
      );
    });

    it('permite ignorar a própria categoria ao renomear', () => {
      expect(
        isDuplicateCategoryName(categories, 'despesa', 'Alimentação', '3'),
      ).toBe(false);
      expect(
        isDuplicateCategoryName(categories, 'despesa', 'Outros', '3'),
      ).toBe(true);
    });

    it('retorna false para string vazia', () => {
      expect(isDuplicateCategoryName(categories, 'despesa', '   ')).toBe(false);
    });
  });

  describe('canDeleteCategory', () => {
    it('bloqueia categoria em uso por lançamentos', () => {
      const result = canDeleteCategory(5, 2);
      expect(result.allowed).toBe(false);
    });

    it('bloqueia remoção da última categoria restante', () => {
      const result = canDeleteCategory(1, 0);
      expect(result.allowed).toBe(false);
    });

    it('permite remoção quando não está em uso e há outras categorias', () => {
      const result = canDeleteCategory(3, 0);
      expect(result).toEqual({ allowed: true });
    });
  });
});
