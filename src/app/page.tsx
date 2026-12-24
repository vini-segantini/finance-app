import { redirect } from 'next/navigation';
import { LedgerAppShell } from '@/components/LedgerAppShell';
import type { Card } from '@/domain/cards';
import type { Category } from '@/domain/categories';
import {
  currentMonthKeyInSaoPaulo,
  todayIsoInSaoPaulo,
} from '@/domain/dates';
import {
  type DriveBackupStatus,
  buildDriveBackupStatus,
  parseDriveCallbackNotice,
} from '@/domain/drive-backup';
import {
  type TransactionDTO,
  toTransactionDTO,
} from '@/domain/transactions';
import { formatUserGreeting } from '@/domain/user';
import { isDriveBackupConfigured } from '@/infra/drive/env';
import { listCards } from '@/infra/repositories/cards';
import {
  ensureDefaultCategories,
  listCategories,
} from '@/infra/repositories/categories';
import { getDriveBackupStatusForUser } from '@/infra/repositories/drive-backup';
import { listTransactions } from '@/infra/repositories/transactions';
import { hasSupabasePublicEnv } from '@/infra/supabase/env';
import { createSupabaseServerClient } from '@/infra/supabase/server';

export const dynamic = 'force-dynamic';

interface HomePageProps {
  searchParams?: Promise<{
    tab?: string;
    drive?: string;
  }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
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

  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const initialTab =
    resolvedSearchParams?.tab === 'config'
      ? 'config'
      : resolvedSearchParams?.tab === 'extrato'
        ? 'extrato'
        : resolvedSearchParams?.tab === 'analises'
          ? 'analises'
          : 'resumo';
  const initialDriveNotice = parseDriveCallbackNotice(
    resolvedSearchParams?.drive,
  );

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
  let driveBackupStatus: DriveBackupStatus = buildDriveBackupStatus({
    configured: isDriveBackupConfigured(),
    record: null,
  });
  let dbError: string | null = null;

  try {
    await ensureDefaultCategories(supabase, user.id);
    const [
      loadedCards,
      loadedCategories,
      loadedTransactions,
      loadedDriveStatus,
    ] = await Promise.all([
      listCards(supabase),
      listCategories(supabase),
      listTransactions(supabase),
      getDriveBackupStatusForUser(supabase, user.id),
    ]);
    cards = loadedCards;
    categories = loadedCategories;
    transactions = loadedTransactions.map(toTransactionDTO);
    driveBackupStatus = loadedDriveStatus;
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
      initialTab={initialTab}
      initialFeedback={initialDriveNotice}
      cards={cards}
      categories={categories}
      transactions={transactions}
      driveBackupStatus={driveBackupStatus}
      dbError={dbError}
    />
  );
}
