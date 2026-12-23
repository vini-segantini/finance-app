import { redirect } from 'next/navigation';
import { LedgerAppShell } from '@/components/LedgerAppShell';
import type { Card } from '@/domain/cards';
import type { Category } from '@/domain/categories';
import {
  currentMonthKeyInSaoPaulo,
  todayIsoInSaoPaulo,
} from '@/domain/dates';
import {
  type TransactionDTO,
  toTransactionDTO,
} from '@/domain/transactions';
import { formatUserGreeting } from '@/domain/user';
import { listCards } from '@/infra/repositories/cards';
import {
  ensureDefaultCategories,
  listCategories,
} from '@/infra/repositories/categories';
import { listTransactions } from '@/infra/repositories/transactions';
import { hasSupabasePublicEnv } from '@/infra/supabase/env';
import { createSupabaseServerClient } from '@/infra/supabase/server';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  if (!hasSupabasePublicEnv()) {
    redirect('/login');
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const metadata = user.user_metadata as
    | { full_name?: string; name?: string }
    | undefined;

  const greeting = formatUserGreeting({
    fullName: metadata?.full_name,
    name: metadata?.name,
    email: user.email,
  });

  const todayIso = todayIsoInSaoPaulo();
  const currentMonthKey = currentMonthKeyInSaoPaulo();

  let cards: Card[] = [];
  let categories: Category[] = [];
  let transactions: TransactionDTO[] = [];
  let dbError: string | null = null;

  try {
    await ensureDefaultCategories(supabase, user.id);
    const [loadedCards, loadedCategories, loadedTransactions] =
      await Promise.all([
        listCards(supabase),
        listCategories(supabase),
        listTransactions(supabase),
      ]);
    cards = loadedCards;
    categories = loadedCategories;
    transactions = loadedTransactions.map(toTransactionDTO);
  } catch (error) {
    dbError =
      error instanceof Error
        ? error.message
        : 'Não foi possível carregar os dados do banco.';
  }

  return (
    <LedgerAppShell
      greeting={greeting}
      initialTodayIso={todayIso}
      initialMonthKey={currentMonthKey}
      cards={cards}
      categories={categories}
      transactions={transactions}
      dbError={dbError}
    />
  );
}
