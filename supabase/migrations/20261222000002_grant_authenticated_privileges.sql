-- Garante privilégios explícitos no schema public (necessário no PostgreSQL 17 do Supabase Cloud):
-- revoga acesso direto de anon e concede CRUD controlado por RLS apenas para authenticated.

revoke all on table public.cards, public.categories, public.transactions from anon;

grant select, insert, update, delete
  on table public.cards, public.categories, public.transactions
  to authenticated;
