import { randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  type ImportMode,
  type ParsedLegacyBackup,
  planBackupImport,
} from '@/domain/backup';
import type { CategoryType } from '@/domain/categories';
import { listCards } from './cards';
import { listCategories } from './categories';
import { listTransactions } from './transactions';

export interface ImportBackupResult {
  importedTransactions: number;
  skippedDuplicates: number;
  createdCards: number;
  createdCategories: number;
}

const INSERT_CHUNK_SIZE = 500;

export async function importBackupData(
  supabase: SupabaseClient,
  userId: string,
  parsed: ParsedLegacyBackup,
  mode: ImportMode,
): Promise<ImportBackupResult> {
  const [existingCards, existingCategories, existingTransactions] =
    await Promise.all([
      listCards(supabase),
      listCategories(supabase),
      listTransactions(supabase),
    ]);

  const plan = planBackupImport(parsed, mode, {
    cards: existingCards,
    categories: existingCategories,
    transactions: existingTransactions,
  });

  let activeCards = existingCards;
  let activeCategories = existingCategories;

  if (mode === 'replace') {
    const { error: delTxnErr } = await supabase
      .from('transactions')
      .delete()
      .eq('user_id', userId);
    if (delTxnErr) {
      throw new Error('Não foi possível limpar os lançamentos atuais.');
    }

    const { error: delCardsErr } = await supabase
      .from('cards')
      .delete()
      .eq('user_id', userId);
    if (delCardsErr) {
      throw new Error('Não foi possível limpar os cartões atuais.');
    }

    const { error: delCatsErr } = await supabase
      .from('categories')
      .delete()
      .eq('user_id', userId);
    if (delCatsErr) {
      throw new Error('Não foi possível limpar as categorias atuais.');
    }

    activeCards = [];
    activeCategories = [];
  }

  // 1. Garantir cartões
  const cardIdByLower = new Map<string, string>(
    activeCards.map((c) => [c.name.toLowerCase(), c.id]),
  );

  const missingCards = plan.cardsToEnsure.filter(
    (name) => !cardIdByLower.has(name.toLowerCase()),
  );

  let createdCards = 0;
  if (missingCards.length > 0) {
    const { data: insertedCards, error: insertCardsErr } = await supabase
      .from('cards')
      .insert(missingCards.map((name) => ({ user_id: userId, name })))
      .select('id, name');

    if (insertCardsErr) {
      throw new Error('Não foi possível importar os cartões.');
    }

    for (const row of (insertedCards ?? []) as { id: string; name: string }[]) {
      cardIdByLower.set(row.name.toLowerCase(), row.id);
      createdCards += 1;
    }
  }

  // 2. Garantir categorias (despesa e receita)
  const catIdByKey = new Map<string, string>(
    activeCategories.map((c) => [`${c.type}:${c.name.toLowerCase()}`, c.id]),
  );

  const maxSortByType: Record<CategoryType, number> = {
    despesa: -1,
    receita: -1,
  };
  for (const c of activeCategories) {
    if (c.sortOrder > maxSortByType[c.type]) {
      maxSortByType[c.type] = c.sortOrder;
    }
  }

  const missingCatRows: {
    user_id: string;
    type: CategoryType;
    name: string;
    sort_order: number;
  }[] = [];

  for (const type of ['despesa', 'receita'] as const) {
    for (const name of plan.categoriesToEnsure[type]) {
      const key = `${type}:${name.toLowerCase()}`;
      if (!catIdByKey.has(key)) {
        maxSortByType[type] += 1;
        missingCatRows.push({
          user_id: userId,
          type,
          name,
          sort_order: maxSortByType[type],
        });
      }
    }
  }

  let createdCategories = 0;
  if (missingCatRows.length > 0) {
    const { data: insertedCats, error: insertCatsErr } = await supabase
      .from('categories')
      .insert(missingCatRows)
      .select('id, type, name');

    if (insertCatsErr) {
      throw new Error('Não foi possível importar as categorias.');
    }

    for (const row of (insertedCats ?? []) as {
      id: string;
      type: CategoryType;
      name: string;
    }[]) {
      catIdByKey.set(`${row.type}:${row.name.toLowerCase()}`, row.id);
      createdCategories += 1;
    }
  }

  // 3. Inserir transações em lotes preservando grupos parcelados
  const groupUuidByLegacyId = new Map<string, string>();
  const rowsToInsert = plan.transactionsToInsert.map((item) => {
    const categoryId = catIdByKey.get(
      `${item.type}:${item.categoryName.toLowerCase()}`,
    );
    if (!categoryId) {
      throw new Error(
        `Categoria "${item.categoryName}" não pôde ser resolvida na importação.`,
      );
    }

    const cardId = item.cardName
      ? cardIdByLower.get(item.cardName.toLowerCase()) ?? null
      : null;

    let installmentGroupId: string | null = null;
    if (item.legacyGroupId) {
      let mapped = groupUuidByLegacyId.get(item.legacyGroupId);
      if (!mapped) {
        mapped = randomUUID();
        groupUuidByLegacyId.set(item.legacyGroupId, mapped);
      }
      installmentGroupId = mapped;
    }

    return {
      user_id: userId,
      type: item.type,
      description: item.description,
      amount_cents: item.amountCents.toString(),
      date: item.date,
      category_id: categoryId,
      method: item.method,
      card_id: cardId,
      installment_group_id: installmentGroupId,
      installment_index: item.installmentIndex,
      installment_total: item.installmentTotal,
    };
  });

  for (let i = 0; i < rowsToInsert.length; i += INSERT_CHUNK_SIZE) {
    const chunk = rowsToInsert.slice(i, i + INSERT_CHUNK_SIZE);
    const { error: insertTxnErr } = await supabase
      .from('transactions')
      .insert(chunk);

    if (insertTxnErr) {
      throw new Error('Não foi possível importar os lançamentos do arquivo.');
    }
  }

  return {
    importedTransactions: rowsToInsert.length,
    skippedDuplicates: plan.skippedDuplicates,
    createdCards,
    createdCategories,
  };
}
