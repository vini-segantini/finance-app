import type { SupabaseClient } from '@supabase/supabase-js';
import {
  type Category,
  type CategoryType,
  canDeleteCategory,
  getDefaultCategoriesSeed,
} from '@/domain/categories';

interface CategoryRow {
  id: string;
  type: CategoryType;
  name: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

function mapCategoryRow(row: CategoryRow): Category {
  return {
    id: row.id,
    type: row.type,
    name: row.name,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Garante que o usuário possua as categorias padrão de `despesa` e `receita`,
 * verificando cada tipo separadamente (operação idempotente).
 */
export async function ensureDefaultCategories(
  supabase: SupabaseClient,
  userId: string,
): Promise<void> {
  const [expenseCountRes, incomeCountRes] = await Promise.all([
    supabase
      .from('categories')
      .select('id', { count: 'exact', head: true })
      .eq('type', 'despesa'),
    supabase
      .from('categories')
      .select('id', { count: 'exact', head: true })
      .eq('type', 'receita'),
  ]);

  if (expenseCountRes.error || incomeCountRes.error) {
    throw new Error('Não foi possível verificar as categorias iniciais.');
  }

  const missingTypes = new Set<CategoryType>();
  if ((expenseCountRes.count ?? 0) === 0) {
    missingTypes.add('despesa');
  }
  if ((incomeCountRes.count ?? 0) === 0) {
    missingTypes.add('receita');
  }

  if (missingTypes.size === 0) {
    return;
  }

  const seedRows = getDefaultCategoriesSeed()
    .filter((item) => missingTypes.has(item.type))
    .map((item) => ({
      user_id: userId,
      type: item.type,
      name: item.name,
      sort_order: item.sortOrder,
    }));

  const { error: insertError } = await supabase
    .from('categories')
    .insert(seedRows);

  // Em caso de concorrência no primeiro acesso (23505), o seed já foi aplicado por outra requisição.
  if (insertError && insertError.code !== '23505') {
    throw new Error('Não foi possível inicializar as categorias padrão.');
  }
}

export async function listCategories(
  supabase: SupabaseClient,
): Promise<Category[]> {
  const { data, error } = await supabase
    .from('categories')
    .select('id, type, name, sort_order, created_at, updated_at')
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });

  if (error) {
    throw new Error('Não foi possível carregar as categorias.');
  }

  return ((data ?? []) as CategoryRow[]).map(mapCategoryRow);
}

export async function createCategory(
  supabase: SupabaseClient,
  userId: string,
  type: CategoryType,
  name: string,
): Promise<Category> {
  const { data: existing, error: listError } = await supabase
    .from('categories')
    .select('sort_order')
    .eq('type', type)
    .order('sort_order', { ascending: false })
    .limit(1);

  if (listError) {
    throw new Error('Não foi possível preparar a nova categoria.');
  }

  const maxSortOrder =
    existing && existing.length > 0
      ? Number((existing[0] as { sort_order: number }).sort_order)
      : -1;

  const { data, error } = await supabase
    .from('categories')
    .insert({
      user_id: userId,
      type,
      name,
      sort_order: maxSortOrder + 1,
    })
    .select('id, type, name, sort_order, created_at, updated_at')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error('Já existe uma categoria com esse nome.');
    }
    throw new Error('Não foi possível adicionar a categoria.');
  }

  return mapCategoryRow(data as CategoryRow);
}

export async function renameCategory(
  supabase: SupabaseClient,
  categoryId: string,
  name: string,
): Promise<Category> {
  const { data, error } = await supabase
    .from('categories')
    .update({ name })
    .eq('id', categoryId)
    .select('id, type, name, sort_order, created_at, updated_at')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error('Já existe uma categoria com esse nome.');
    }
    throw new Error('Não foi possível renomear a categoria.');
  }

  return mapCategoryRow(data as CategoryRow);
}

export async function deleteCategory(
  supabase: SupabaseClient,
  categoryId: string,
): Promise<void> {
  const { data: target, error: targetError } = await supabase
    .from('categories')
    .select('id, type')
    .eq('id', categoryId)
    .maybeSingle();

  if (targetError) {
    throw new Error('Não foi possível consultar a categoria.');
  }

  if (!target) {
    throw new Error('Categoria não encontrada.');
  }

  const { count: sameTypeCount, error: sameTypeError } = await supabase
    .from('categories')
    .select('id', { count: 'exact', head: true })
    .eq('type', (target as { type: CategoryType }).type);

  if (sameTypeError) {
    throw new Error('Não foi possível validar a remoção da categoria.');
  }

  const { count: linkedCount, error: linkedError } = await supabase
    .from('transactions')
    .select('id', { count: 'exact', head: true })
    .eq('category_id', categoryId);

  if (linkedError) {
    throw new Error('Não foi possível verificar lançamentos vinculados.');
  }

  const check = canDeleteCategory(sameTypeCount ?? 0, linkedCount ?? 0);
  if (!check.allowed) {
    throw new Error(check.reason);
  }

  const { error: deleteError } = await supabase
    .from('categories')
    .delete()
    .eq('id', categoryId);

  if (deleteError) {
    if (deleteError.code === '23503') {
      throw new Error(
        'Categoria em uso por lançamentos. Altere os lançamentos antes de remover.',
      );
    }
    throw new Error('Não foi possível remover a categoria.');
  }
}
