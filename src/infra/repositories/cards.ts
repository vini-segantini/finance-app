import type { SupabaseClient } from '@supabase/supabase-js';
import type { Card } from '@/domain/cards';

interface CardRow {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

function mapCardRow(row: CardRow): Card {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listCards(supabase: SupabaseClient): Promise<Card[]> {
  const { data, error } = await supabase
    .from('cards')
    .select('id, name, created_at, updated_at')
    .order('name', { ascending: true });

  if (error) {
    throw new Error('Não foi possível carregar os cartões.');
  }

  return ((data ?? []) as CardRow[]).map(mapCardRow);
}

export async function getCardById(
  supabase: SupabaseClient,
  cardId: string,
): Promise<Card | null> {
  const { data, error } = await supabase
    .from('cards')
    .select('id, name, created_at, updated_at')
    .eq('id', cardId)
    .maybeSingle();

  if (error) {
    throw new Error('Não foi possível consultar o cartão.');
  }

  return data ? mapCardRow(data as CardRow) : null;
}

export async function createCard(
  supabase: SupabaseClient,
  userId: string,
  name: string,
): Promise<Card> {
  const { data, error } = await supabase
    .from('cards')
    .insert({ user_id: userId, name })
    .select('id, name, created_at, updated_at')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error('Já existe um cartão com esse nome.');
    }
    throw new Error('Não foi possível adicionar o cartão.');
  }

  return mapCardRow(data as CardRow);
}

export async function deleteCard(
  supabase: SupabaseClient,
  cardId: string,
): Promise<void> {
  const { error } = await supabase.from('cards').delete().eq('id', cardId);

  if (error) {
    throw new Error('Não foi possível remover o cartão.');
  }
}
