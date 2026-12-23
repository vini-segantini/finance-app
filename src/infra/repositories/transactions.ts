import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  DeleteTransactionInput,
  NewTransactionItem,
  PaymentMethod,
  Transaction,
  TransactionType,
  UpdateTransactionInput,
} from '@/domain/transactions';

interface TransactionRow {
  id: string;
  type: TransactionType;
  description: string;
  amount_cents: number | string;
  date: string;
  category_id: string;
  method: PaymentMethod | null;
  card_id: string | null;
  installment_group_id: string | null;
  installment_index: number;
  installment_total: number;
  created_at: string;
  updated_at: string;
}

const TRANSACTION_COLUMNS =
  'id, type, description, amount_cents, date, category_id, method, card_id, installment_group_id, installment_index, installment_total, created_at, updated_at';

function mapTransactionRow(row: TransactionRow): Transaction {
  return {
    id: row.id,
    type: row.type,
    description: row.description,
    amountCents: BigInt(row.amount_cents),
    date: row.date,
    categoryId: row.category_id,
    method: row.method,
    cardId: row.card_id,
    installmentGroupId: row.installment_group_id,
    installmentIndex: row.installment_index,
    installmentTotal: row.installment_total,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listTransactions(
  supabase: SupabaseClient,
): Promise<Transaction[]> {
  const { data, error } = await supabase
    .from('transactions')
    .select(TRANSACTION_COLUMNS)
    .order('date', { ascending: false })
    .order('created_at', { ascending: false })
    .order('id', { ascending: false });

  if (error) {
    throw new Error('Não foi possível carregar os lançamentos.');
  }

  return ((data ?? []) as TransactionRow[]).map(mapTransactionRow);
}

export async function getTransactionById(
  supabase: SupabaseClient,
  transactionId: string,
): Promise<Transaction | null> {
  const { data, error } = await supabase
    .from('transactions')
    .select(TRANSACTION_COLUMNS)
    .eq('id', transactionId)
    .maybeSingle();

  if (error) {
    throw new Error('Não foi possível consultar o lançamento.');
  }

  return data ? mapTransactionRow(data as TransactionRow) : null;
}

export async function createTransactions(
  supabase: SupabaseClient,
  userId: string,
  items: NewTransactionItem[],
): Promise<Transaction[]> {
  const rows = items.map((item) => ({
    user_id: userId,
    type: item.type,
    description: item.description,
    amount_cents: item.amountCents.toString(),
    date: item.date,
    category_id: item.categoryId,
    method: item.method,
    card_id: item.cardId,
    installment_group_id: item.installmentGroupId,
    installment_index: item.installmentIndex,
    installment_total: item.installmentTotal,
  }));

  const { data, error } = await supabase
    .from('transactions')
    .insert(rows)
    .select(TRANSACTION_COLUMNS);

  if (error) {
    if (error.code === '23503') {
      throw new Error(
        'Categoria ou cartão selecionado não foi encontrado. Recarregue a página.',
      );
    }
    throw new Error('Não foi possível salvar o lançamento.');
  }

  return ((data ?? []) as TransactionRow[]).map(mapTransactionRow);
}

export async function updateTransaction(
  supabase: SupabaseClient,
  input: UpdateTransactionInput,
): Promise<{ updatedCount: number }> {
  const existing = await getTransactionById(supabase, input.transactionId);
  if (!existing) {
    throw new Error('Lançamento não encontrado.');
  }

  if (existing.type !== input.type) {
    throw new Error('Não é possível alterar o tipo do lançamento na edição.');
  }

  const nextMethod = existing.type === 'receita' ? null : input.method;
  const nextCardId = nextMethod === 'cartao' ? input.cardId : null;

  if (
    nextMethod === 'cartao' &&
    nextCardId === null &&
    !(existing.method === 'cartao' && existing.cardId === null)
  ) {
    throw new Error('Selecione um cartão de crédito válido.');
  }

  const isInstallmentGroup =
    existing.installmentGroupId !== null && existing.installmentTotal > 1;

  if (input.scope === 'future' && isInstallmentGroup) {
    const { data, error } = await supabase
      .from('transactions')
      .update({
        description: input.description,
        amount_cents: input.amount.toString(),
        category_id: input.categoryId,
        method: nextMethod,
        card_id: nextCardId,
      })
      .eq('installment_group_id', existing.installmentGroupId)
      .gte('installment_index', existing.installmentIndex)
      .select('id');

    if (error) {
      if (error.code === '23503') {
        throw new Error('Categoria ou cartão selecionado não foi encontrado.');
      }
      throw new Error('Não foi possível atualizar as parcelas.');
    }

    return { updatedCount: data?.length ?? 0 };
  }

  const { data, error } = await supabase
    .from('transactions')
    .update({
      description: input.description,
      amount_cents: input.amount.toString(),
      date: input.date,
      category_id: input.categoryId,
      method: nextMethod,
      card_id: nextCardId,
    })
    .eq('id', existing.id)
    .select('id');

  if (error) {
    if (error.code === '23503') {
      throw new Error('Categoria ou cartão selecionado não foi encontrado.');
    }
    throw new Error('Não foi possível atualizar o lançamento.');
  }

  return { updatedCount: data?.length ?? 0 };
}

export async function deleteTransaction(
  supabase: SupabaseClient,
  input: DeleteTransactionInput,
): Promise<{ deletedCount: number }> {
  const existing = await getTransactionById(supabase, input.transactionId);
  if (!existing) {
    throw new Error('Lançamento não encontrado.');
  }

  const isInstallmentGroup =
    existing.installmentGroupId !== null && existing.installmentTotal > 1;

  let query = supabase.from('transactions').delete();

  if (isInstallmentGroup && input.scope === 'all') {
    query = query.eq('installment_group_id', existing.installmentGroupId);
  } else if (isInstallmentGroup && input.scope === 'future') {
    query = query
      .eq('installment_group_id', existing.installmentGroupId)
      .gte('installment_index', existing.installmentIndex);
  } else {
    query = query.eq('id', existing.id);
  }

  const { data, error } = await query.select('id');

  if (error) {
    throw new Error('Não foi possível remover o lançamento.');
  }

  return { deletedCount: data?.length ?? 0 };
}
