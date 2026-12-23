'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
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
  createCard,
  deleteCard,
  getCardById,
} from '@/infra/repositories/cards';
import {
  createCategory,
  deleteCategory,
  renameCategory,
} from '@/infra/repositories/categories';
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
