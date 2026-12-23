'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  importBackupInputSchema,
  parseBackupJson,
} from '@/domain/backup';
import {
  createCardInputSchema,
  deleteCardInputSchema,
  doesDeleteConfirmationMatch,
} from '@/domain/cards';
import {
  createCategoryInputSchema,
  deleteCategoryInputSchema,
  renameCategoryInputSchema,
} from '@/domain/categories';
import {
  buildTransactionBatch,
  createTransactionInputSchema,
  deleteTransactionInputSchema,
  updateTransactionInputSchema,
} from '@/domain/transactions';
import { importBackupData } from '@/infra/repositories/backup';
import {
  createCard,
  deleteCard,
  getCardById,
} from '@/infra/repositories/cards';
import {
  createCategory,
  deleteCategory,
  renameCategory,
} from '@/infra/repositories/categories';
import {
  createTransactions,
  deleteTransaction,
  updateTransaction,
} from '@/infra/repositories/transactions';
import { hasSupabasePublicEnv } from '@/infra/supabase/env';
import { createSupabaseServerClient } from '@/infra/supabase/server';

export type ActionResult =
  | { ok: true; message: string }
  | { ok: false; error: string };

async function requireAuthenticatedClient() {
  if (!hasSupabasePublicEnv()) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  return { supabase, user };
}

function toErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

export async function signOutAction() {
  if (hasSupabasePublicEnv()) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  }
  redirect('/login');
}

export async function createCardAction(rawInput: {
  name: string;
}): Promise<ActionResult> {
  const auth = await requireAuthenticatedClient();
  if (!auth) {
    return { ok: false, error: 'Sessão expirada. Faça login novamente.' };
  }

  const parsed = createCardInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Dados do cartão inválidos.',
    };
  }

  try {
    await createCard(auth.supabase, auth.user.id, parsed.data.name);
    revalidatePath('/');
    return { ok: true, message: 'Cartão adicionado.' };
  } catch (error) {
    return {
      ok: false,
      error: toErrorMessage(error, 'Não foi possível adicionar o cartão.'),
    };
  }
}

export async function deleteCardAction(rawInput: {
  cardId: string;
  confirmationName: string;
}): Promise<ActionResult> {
  const auth = await requireAuthenticatedClient();
  if (!auth) {
    return { ok: false, error: 'Sessão expirada. Faça login novamente.' };
  }

  const parsed = deleteCardInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Confirmação inválida.',
    };
  }

  try {
    const card = await getCardById(auth.supabase, parsed.data.cardId);
    if (!card) {
      return { ok: false, error: 'Cartão não encontrado.' };
    }

    if (
      !doesDeleteConfirmationMatch(card.name, parsed.data.confirmationName)
    ) {
      return {
        ok: false,
        error: `Digite "${card.name}" exatamente para confirmar a exclusão.`,
      };
    }

    await deleteCard(auth.supabase, card.id);
    revalidatePath('/');
    return {
      ok: true,
      message: 'Cartão removido. O histórico de lançamentos foi preservado.',
    };
  } catch (error) {
    return {
      ok: false,
      error: toErrorMessage(error, 'Não foi possível remover o cartão.'),
    };
  }
}

export async function createCategoryAction(rawInput: {
  type: string;
  name: string;
}): Promise<ActionResult> {
  const auth = await requireAuthenticatedClient();
  if (!auth) {
    return { ok: false, error: 'Sessão expirada. Faça login novamente.' };
  }

  const parsed = createCategoryInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Dados da categoria inválidos.',
    };
  }

  try {
    await createCategory(
      auth.supabase,
      auth.user.id,
      parsed.data.type,
      parsed.data.name,
    );
    revalidatePath('/');
    return { ok: true, message: 'Categoria adicionada.' };
  } catch (error) {
    return {
      ok: false,
      error: toErrorMessage(error, 'Não foi possível adicionar a categoria.'),
    };
  }
}

export async function renameCategoryAction(rawInput: {
  categoryId: string;
  name: string;
}): Promise<ActionResult> {
  const auth = await requireAuthenticatedClient();
  if (!auth) {
    return { ok: false, error: 'Sessão expirada. Faça login novamente.' };
  }

  const parsed = renameCategoryInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Nome de categoria inválido.',
    };
  }

  try {
    await renameCategory(
      auth.supabase,
      parsed.data.categoryId,
      parsed.data.name,
    );
    revalidatePath('/');
    return { ok: true, message: 'Categoria renomeada.' };
  } catch (error) {
    return {
      ok: false,
      error: toErrorMessage(error, 'Não foi possível renomear a categoria.'),
    };
  }
}

export async function deleteCategoryAction(rawInput: {
  categoryId: string;
}): Promise<ActionResult> {
  const auth = await requireAuthenticatedClient();
  if (!auth) {
    return { ok: false, error: 'Sessão expirada. Faça login novamente.' };
  }

  const parsed = deleteCategoryInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Categoria inválida.',
    };
  }

  try {
    await deleteCategory(auth.supabase, parsed.data.categoryId);
    revalidatePath('/');
    return { ok: true, message: 'Categoria removida.' };
  } catch (error) {
    return {
      ok: false,
      error: toErrorMessage(error, 'Não foi possível remover a categoria.'),
    };
  }
}

export async function createTransactionAction(rawInput: {
  type: string;
  description: string;
  amount: string;
  date: string;
  categoryId: string;
  method?: string | null;
  cardId?: string | null;
  installments?: number;
}): Promise<ActionResult> {
  const auth = await requireAuthenticatedClient();
  if (!auth) {
    return { ok: false, error: 'Sessão expirada. Faça login novamente.' };
  }

  const parsed = createTransactionInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ?? 'Dados do lançamento inválidos.',
    };
  }

  try {
    const installmentGroupId =
      parsed.data.installments > 1 ? randomUUID() : null;
    const batch = buildTransactionBatch(parsed.data, installmentGroupId);
    await createTransactions(auth.supabase, auth.user.id, batch);
    revalidatePath('/');

    if (batch.length > 1) {
      return {
        ok: true,
        message: `Compra parcelada em ${batch.length}x lançada.`,
      };
    }

    return {
      ok: true,
      message:
        parsed.data.type === 'receita'
          ? 'Receita lançada.'
          : 'Despesa lançada.',
    };
  } catch (error) {
    return {
      ok: false,
      error: toErrorMessage(error, 'Não foi possível salvar o lançamento.'),
    };
  }
}

export async function updateTransactionAction(rawInput: {
  transactionId: string;
  type: string;
  description: string;
  amount: string;
  date: string;
  categoryId: string;
  method?: string | null;
  cardId?: string | null;
  scope?: string;
}): Promise<ActionResult> {
  const auth = await requireAuthenticatedClient();
  if (!auth) {
    return { ok: false, error: 'Sessão expirada. Faça login novamente.' };
  }

  const parsed = updateTransactionInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        'Dados da edição do lançamento inválidos.',
    };
  }

  try {
    const { updatedCount } = await updateTransaction(auth.supabase, parsed.data);
    revalidatePath('/');
    return {
      ok: true,
      message:
        updatedCount > 1
          ? `${updatedCount} parcelas atualizadas.`
          : 'Lançamento atualizado.',
    };
  } catch (error) {
    return {
      ok: false,
      error: toErrorMessage(error, 'Não foi possível atualizar o lançamento.'),
    };
  }
}

export async function deleteTransactionAction(rawInput: {
  transactionId: string;
  scope?: string;
}): Promise<ActionResult> {
  const auth = await requireAuthenticatedClient();
  if (!auth) {
    return { ok: false, error: 'Sessão expirada. Faça login novamente.' };
  }

  const parsed = deleteTransactionInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Dados de exclusão inválidos.',
    };
  }

  try {
    const { deletedCount } = await deleteTransaction(auth.supabase, parsed.data);
    revalidatePath('/');
    return {
      ok: true,
      message:
        deletedCount > 1
          ? `${deletedCount} parcelas removidas.`
          : 'Lançamento removido.',
    };
  } catch (error) {
    return {
      ok: false,
      error: toErrorMessage(error, 'Não foi possível remover o lançamento.'),
    };
  }
}

export async function importBackupJsonAction(rawInput: {
  rawJson: string;
  mode?: string;
  confirmationText?: string;
}): Promise<ActionResult> {
  const auth = await requireAuthenticatedClient();
  if (!auth) {
    return { ok: false, error: 'Sessão expirada. Faça login novamente.' };
  }

  const parsedInput = importBackupInputSchema.safeParse(rawInput);
  if (!parsedInput.success) {
    return {
      ok: false,
      error:
        parsedInput.error.issues[0]?.message ?? 'Dados de importação inválidos.',
    };
  }

  try {
    const backupPayload = parseBackupJson(parsedInput.data.rawJson);
    const result = await importBackupData(
      auth.supabase,
      auth.user.id,
      backupPayload,
      parsedInput.data.mode,
    );
    revalidatePath('/');

    if (parsedInput.data.mode === 'replace') {
      return {
        ok: true,
        message: `Dados substituídos: ${result.importedTransactions} lançamento(s), ${result.createdCards} cartão(ões) e ${result.createdCategories} categoria(s) importados.`,
      };
    }

    const skippedText =
      result.skippedDuplicates > 0
        ? ` (${result.skippedDuplicates} duplicado(s) ignorado(s))`
        : '';

    return {
      ok: true,
      message: `Importação concluída: ${result.importedTransactions} lançamento(s) adicionado(s)${skippedText}.`,
    };
  } catch (error) {
    return {
      ok: false,
      error: toErrorMessage(error, 'Não foi possível importar o arquivo JSON.'),
    };
  }
}
