-- Migration inicial do Livro-Caixa (PR 2)
-- Tabelas: cards, categories, transactions
-- Isolamento estrito por usuário via RLS + FKs compostas por user_id.

-- Função utilitária de updated_at com search_path fixo por segurança
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- 1. Tabela: cards (cartões de crédito do usuário)
-- ============================================================================
create table public.cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cards_user_id_id_unique unique (user_id, id)
);

-- Unicidade de nome de cartão por usuário (case-insensitive, ignorando espaços extras)
create unique index cards_user_id_name_unique_idx
  on public.cards (user_id, lower(btrim(name)));

create index cards_user_id_idx
  on public.cards (user_id);

create trigger set_cards_updated_at
  before update on public.cards
  for each row
  execute function public.set_updated_at();

alter table public.cards enable row level security;

create policy cards_select_own
  on public.cards
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy cards_insert_own
  on public.cards
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy cards_update_own
  on public.cards
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy cards_delete_own
  on public.cards
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================================
-- 2. Tabela: categories (categorias de despesa e receita por usuário)
-- ============================================================================
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null check (type in ('despesa', 'receita')),
  name text not null check (length(btrim(name)) between 1 and 60),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint categories_user_id_id_unique unique (user_id, id)
);

-- Unicidade de nome por usuário e tipo (case-insensitive)
create unique index categories_user_id_type_name_unique_idx
  on public.categories (user_id, type, lower(btrim(name)));

create index categories_user_id_type_sort_idx
  on public.categories (user_id, type, sort_order, name);

create trigger set_categories_updated_at
  before update on public.categories
  for each row
  execute function public.set_updated_at();

alter table public.categories enable row level security;

create policy categories_select_own
  on public.categories
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy categories_insert_own
  on public.categories
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy categories_update_own
  on public.categories
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy categories_delete_own
  on public.categories
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================================
-- 3. Tabela: transactions (lançamentos financeiros em centavos)
-- ============================================================================
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null check (type in ('despesa', 'receita')),
  description text not null check (length(btrim(description)) between 1 and 200),
  amount_cents bigint not null check (amount_cents > 0),
  date date not null,
  category_id uuid not null,
  method text check (method is null or method in ('dinheiro', 'debito', 'cartao')),
  card_id uuid,
  installment_group_id uuid,
  installment_index smallint not null default 1 check (installment_index >= 1),
  installment_total smallint not null default 1 check (installment_total between 1 and 48),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint transactions_installment_bounds check (installment_index <= installment_total),
  constraint transactions_method_rules check (
    (type = 'receita' and method is null and card_id is null)
    or (
      type = 'despesa'
      and method is not null
      and (method = 'cartao' or card_id is null)
    )
  ),
  -- FKs compostas impedem vincular categoria ou cartão de outro usuário.
  -- Categoria em uso não pode ser removida (ON DELETE RESTRICT).
  constraint transactions_category_fk
    foreign key (user_id, category_id)
    references public.categories (user_id, id)
    on delete restrict,
  -- Remover um cartão preserva o histórico, zerando apenas card_id (exibe "Cartão removido").
  constraint transactions_card_fk
    foreign key (user_id, card_id)
    references public.cards (user_id, id)
    on delete set null (card_id)
);

create index transactions_user_id_date_idx
  on public.transactions (user_id, date desc);

create index transactions_user_id_category_id_idx
  on public.transactions (user_id, category_id);

create index transactions_user_id_card_id_idx
  on public.transactions (user_id, card_id)
  where card_id is not null;

create index transactions_user_id_installment_group_idx
  on public.transactions (user_id, installment_group_id)
  where installment_group_id is not null;

create trigger set_transactions_updated_at
  before update on public.transactions
  for each row
  execute function public.set_updated_at();

alter table public.transactions enable row level security;

create policy transactions_select_own
  on public.transactions
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy transactions_insert_own
  on public.transactions
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy transactions_update_own
  on public.transactions
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy transactions_delete_own
  on public.transactions
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
