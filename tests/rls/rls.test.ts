import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const SUPABASE_URL = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

function assertLocalEnv(): {
  url: string;
  anonKey: string;
  serviceRoleKey: string;
} {
  if (!SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error(
      'Defina SUPABASE_ANON_KEY e SUPABASE_SERVICE_ROLE_KEY (via `supabase status`) para executar os testes reais de RLS.',
    );
  }
  return {
    url: SUPABASE_URL,
    anonKey: SUPABASE_ANON_KEY,
    serviceRoleKey: SUPABASE_SERVICE_ROLE_KEY,
  };
}

interface TestUserContext {
  id: string;
  email: string;
  client: SupabaseClient;
}

async function createSignedInUser(
  admin: SupabaseClient,
  url: string,
  anonKey: string,
  prefix: string,
): Promise<TestUserContext> {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const email = `${prefix}-${suffix}@rls.local`;
  const password = `RlsTest!${suffix}`;

  const { data: created, error: createError } =
    await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

  if (createError || !created.user) {
    throw new Error(
      `Falha ao criar usuário de teste ${prefix}: ${createError?.message}`,
    );
  }

  const client = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { error: signInError } = await client.auth.signInWithPassword({
    email,
    password,
  });

  if (signInError) {
    throw new Error(
      `Falha ao autenticar usuário de teste ${prefix}: ${signInError.message}`,
    );
  }

  return {
    id: created.user.id,
    email,
    client,
  };
}

describe('RLS e Integridade Referencial (PostgreSQL + Supabase Local)', () => {
  let admin: SupabaseClient;
  let anonClient: SupabaseClient;
  let userA: TestUserContext;
  let userB: TestUserContext;

  let cardAId: string;
  let categoryAId: string;
  let categoryBId: string;
  let txnAId: string;

  beforeAll(async () => {
    const { url, anonKey, serviceRoleKey } = assertLocalEnv();

    admin = createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    anonClient = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    userA = await createSignedInUser(admin, url, anonKey, 'user-a');
    userB = await createSignedInUser(admin, url, anonKey, 'user-b');
  });

  afterAll(async () => {
    if (admin && userA?.id) {
      await admin.auth.admin.deleteUser(userA.id);
    }
    if (admin && userB?.id) {
      await admin.auth.admin.deleteUser(userB.id);
    }
  });

  it('bloqueia leitura e escrita para clientes não autenticados (anon)', async () => {
    const { data: anonCards } = await anonClient.from('cards').select('*');
    expect(anonCards ?? []).toHaveLength(0);

    const { error: anonInsertCard } = await anonClient
      .from('cards')
      .insert({ user_id: userA.id, name: 'Cartão Anônimo' });
    expect(anonInsertCard).not.toBeNull();

    const { error: anonInsertCat } = await anonClient
      .from('categories')
      .insert({ user_id: userA.id, type: 'despesa', name: 'Cat Anônima' });
    expect(anonInsertCat).not.toBeNull();

    const { data: anonDrive } = await anonClient
      .from('user_drive_backups')
      .select('*');
    expect(anonDrive ?? []).toHaveLength(0);

    const { error: anonInsertDrive } = await anonClient
      .from('user_drive_backups')
      .insert({
        user_id: userA.id,
        encrypted_refresh_token: 'v1:fake:fake:fake',
      });
    expect(anonInsertDrive).not.toBeNull();
  });

  it('isola cartões entre Usuário A e Usuário B (SELECT, INSERT, UPDATE, DELETE)', async () => {
    const { data: createdCard, error: createErr } = await userA.client
      .from('cards')
      .insert({ user_id: userA.id, name: 'Nubank A' })
      .select('id, name')
      .single();

    expect(createErr).toBeNull();
    expect(createdCard?.name).toBe('Nubank A');
    cardAId = createdCard!.id;

    // Usuário B não vê o cartão de A
    const { data: bCards, error: bSelectErr } = await userB.client
      .from('cards')
      .select('id');
    expect(bSelectErr).toBeNull();
    expect(bCards).toEqual([]);

    // Usuário B não consegue inserir cartão em nome de A
    const { error: bForgeErr } = await userB.client
      .from('cards')
      .insert({ user_id: userA.id, name: 'Forjado' });
    expect(bForgeErr).not.toBeNull();

    // Usuário B não consegue alterar nem excluir o cartão de A
    await userB.client
      .from('cards')
      .update({ name: 'Hackeado' })
      .eq('id', cardAId);
    await userB.client.from('cards').delete().eq('id', cardAId);

    const { data: checkCard } = await userA.client
      .from('cards')
      .select('id, name')
      .eq('id', cardAId)
      .single();
    expect(checkCard?.name).toBe('Nubank A');
  });

  it('isola categorias entre Usuário A e Usuário B', async () => {
    const { data: catA, error: catAErr } = await userA.client
      .from('categories')
      .insert({ user_id: userA.id, type: 'despesa', name: 'Alimentação' })
      .select('id, name')
      .single();

    expect(catAErr).toBeNull();
    categoryAId = catA!.id;

    const { data: catB, error: catBErr } = await userB.client
      .from('categories')
      .insert({ user_id: userB.id, type: 'despesa', name: 'Alimentação' })
      .select('id, name')
      .single();

    expect(catBErr).toBeNull();
    categoryBId = catB!.id;

    // Usuário B vê apenas a sua própria categoria
    const { data: bList } = await userB.client.from('categories').select('id');
    expect(bList?.map((c) => c.id)).toEqual([categoryBId]);

    // Usuário B não consegue renomear nem excluir a categoria de A
    await userB.client
      .from('categories')
      .update({ name: 'Alterada por B' })
      .eq('id', categoryAId);
    await userB.client.from('categories').delete().eq('id', categoryAId);

    const { data: checkCatA } = await userA.client
      .from('categories')
      .select('name')
      .eq('id', categoryAId)
      .single();
    expect(checkCatA?.name).toBe('Alimentação');
  });

  it('isola transações e impede referenciar categoria ou cartão de outro usuário', async () => {
    const { data: txnA, error: txnAErr } = await userA.client
      .from('transactions')
      .insert({
        user_id: userA.id,
        type: 'despesa',
        description: 'Supermercado',
        amount_cents: 15990,
        date: '2026-12-22',
        category_id: categoryAId,
        method: 'cartao',
        card_id: cardAId,
      })
      .select('id, card_id')
      .single();

    expect(txnAErr).toBeNull();
    txnAId = txnA!.id;

    // Usuário B não vê transações de A
    const { data: bTxns } = await userB.client
      .from('transactions')
      .select('id');
    expect(bTxns).toEqual([]);

    // Usuário B não pode criar transação usando category_id de A (FK composta)
    const { error: crossCatErr } = await userB.client
      .from('transactions')
      .insert({
        user_id: userB.id,
        type: 'despesa',
        description: 'Tentativa categoria cruzada',
        amount_cents: 1000,
        date: '2026-12-22',
        category_id: categoryAId,
        method: 'dinheiro',
      });
    expect(crossCatErr).not.toBeNull();

    // Usuário B não pode criar transação usando card_id de A (FK composta)
    const { error: crossCardErr } = await userB.client
      .from('transactions')
      .insert({
        user_id: userB.id,
        type: 'despesa',
        description: 'Tentativa cartão cruzado',
        amount_cents: 1000,
        date: '2026-12-22',
        category_id: categoryBId,
        method: 'cartao',
        card_id: cardAId,
      });
    expect(crossCardErr).not.toBeNull();
  });

  it('bloqueia exclusão de categoria em uso (RESTRICT) e preserva histórico ao remover cartão (SET NULL)', async () => {
    // Categoria em uso não pode ser excluída
    const { error: deleteCatErr } = await userA.client
      .from('categories')
      .delete()
      .eq('id', categoryAId);
    expect(deleteCatErr).not.toBeNull();
    expect(deleteCatErr?.code).toBe('23503');

    // Remover cartão em uso funciona e zera apenas card_id na transação
    const { error: deleteCardErr } = await userA.client
      .from('cards')
      .delete()
      .eq('id', cardAId);
    expect(deleteCardErr).toBeNull();

    const { data: preservedTxn, error: checkTxnErr } = await userA.client
      .from('transactions')
      .select('id, description, method, card_id, amount_cents')
      .eq('id', txnAId)
      .single();

    expect(checkTxnErr).toBeNull();
    expect(preservedTxn).toMatchObject({
      id: txnAId,
      description: 'Supermercado',
      method: 'cartao',
      card_id: null,
      amount_cents: 15990,
    });
  });

  it('isola edição e exclusão de grupos parcelados entre Usuário A e Usuário B', async () => {
    const { data: cardA2, error: cardErr } = await userA.client
      .from('cards')
      .insert({ user_id: userA.id, name: 'Inter A' })
      .select('id')
      .single();
    expect(cardErr).toBeNull();

    const groupId = crypto.randomUUID();
    const { data: inserted, error: batchErr } = await userA.client
      .from('transactions')
      .insert([
        {
          user_id: userA.id,
          type: 'despesa',
          description: 'Celular',
          amount_cents: 3334,
          date: '2026-12-22',
          category_id: categoryAId,
          method: 'cartao',
          card_id: cardA2!.id,
          installment_group_id: groupId,
          installment_index: 1,
          installment_total: 3,
        },
        {
          user_id: userA.id,
          type: 'despesa',
          description: 'Celular',
          amount_cents: 3333,
          date: '2027-01-22',
          category_id: categoryAId,
          method: 'cartao',
          card_id: cardA2!.id,
          installment_group_id: groupId,
          installment_index: 2,
          installment_total: 3,
        },
        {
          user_id: userA.id,
          type: 'despesa',
          description: 'Celular',
          amount_cents: 3333,
          date: '2027-02-22',
          category_id: categoryAId,
          method: 'cartao',
          card_id: cardA2!.id,
          installment_group_id: groupId,
          installment_index: 3,
          installment_total: 3,
        },
      ])
      .select('id, installment_index');

    expect(batchErr).toBeNull();
    expect(inserted).toHaveLength(3);

    // Usuário B não consegue alterar nem excluir o grupo parcelado de A
    await userB.client
      .from('transactions')
      .update({ description: 'Invadido' })
      .eq('installment_group_id', groupId);
    await userB.client
      .from('transactions')
      .delete()
      .eq('installment_group_id', groupId);

    const { data: stillIntact } = await userA.client
      .from('transactions')
      .select('description, installment_index')
      .eq('installment_group_id', groupId)
      .order('installment_index', { ascending: true });
    expect(stillIntact).toHaveLength(3);
    expect(stillIntact?.every((r) => r.description === 'Celular')).toBe(true);

    // Usuário A atualiza parcelas futuras (>= 2) e exclui todas as do grupo
    const { data: updatedFuture, error: updateErr } = await userA.client
      .from('transactions')
      .update({ description: 'Smartphone' })
      .eq('installment_group_id', groupId)
      .gte('installment_index', 2)
      .select('installment_index, description');
    expect(updateErr).toBeNull();
    expect(updatedFuture).toHaveLength(2);

    const { data: deletedAll, error: deleteErr } = await userA.client
      .from('transactions')
      .delete()
      .eq('installment_group_id', groupId)
      .select('id');
    expect(deleteErr).toBeNull();
    expect(deletedAll).toHaveLength(3);
  });

  it('isola configuração e tokens de backup no Google Drive entre Usuário A e Usuário B', async () => {
    const { data: created, error: insertErr } = await userA.client
      .from('user_drive_backups')
      .insert({
        user_id: userA.id,
        encrypted_refresh_token: 'v1:ivA:tagA:cipherA',
        drive_folder_id: 'folder-a',
        drive_file_id: 'file-a',
        auto_sync_enabled: true,
      })
      .select('user_id, drive_file_id, auto_sync_enabled')
      .single();

    expect(insertErr).toBeNull();
    expect(created).toMatchObject({
      user_id: userA.id,
      drive_file_id: 'file-a',
      auto_sync_enabled: true,
    });

    // Usuário B não vê o registro de A
    const { data: bRows, error: bSelectErr } = await userB.client
      .from('user_drive_backups')
      .select('*');
    expect(bSelectErr).toBeNull();
    expect(bRows).toEqual([]);

    // Usuário B não pode inserir registro em nome de A
    const { error: bForgeErr } = await userB.client
      .from('user_drive_backups')
      .insert({
        user_id: userA.id,
        encrypted_refresh_token: 'v1:forged:forged:forged',
      });
    expect(bForgeErr).not.toBeNull();

    // Usuário B não pode alterar nem excluir o registro de A
    await userB.client
      .from('user_drive_backups')
      .update({ auto_sync_enabled: false, last_error: 'invadido' })
      .eq('user_id', userA.id);
    await userB.client
      .from('user_drive_backups')
      .delete()
      .eq('user_id', userA.id);

    const { data: stillIntact } = await userA.client
      .from('user_drive_backups')
      .select('encrypted_refresh_token, auto_sync_enabled, last_error')
      .eq('user_id', userA.id)
      .single();
    expect(stillIntact).toMatchObject({
      encrypted_refresh_token: 'v1:ivA:tagA:cipherA',
      auto_sync_enabled: true,
      last_error: null,
    });

    // Usuário A pode atualizar e remover o próprio registro
    const { error: aUpdateErr } = await userA.client
      .from('user_drive_backups')
      .update({ auto_sync_enabled: false })
      .eq('user_id', userA.id);
    expect(aUpdateErr).toBeNull();

    const { error: aDeleteErr } = await userA.client
      .from('user_drive_backups')
      .delete()
      .eq('user_id', userA.id);
    expect(aDeleteErr).toBeNull();
  });
});
