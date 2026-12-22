import { redirect } from 'next/navigation';
import { formatUserGreeting } from '@/domain/user';
import { hasSupabasePublicEnv } from '@/infra/supabase/env';
import { createSupabaseServerClient } from '@/infra/supabase/server';
import { signOutAction } from './actions';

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

  return (
    <main className="page-shell">
      <section className="ledger-card" aria-labelledby="home-greeting">
        <span className="status-badge">
          <span className="status-dot" aria-hidden="true" />
          Sessão ativa
        </span>
        <p className="brand-eyebrow">Livro-Caixa</p>
        <h1 id="home-greeting" className="card-title">
          {greeting}
        </h1>
        <p className="card-subtitle">
          Autenticação com Google concluída com sucesso. As telas de
          lançamentos, extrato e resumo entram nos próximos PRs.
        </p>

        <hr className="divider" />

        <form action={signOutAction}>
          <button type="submit" className="btn-secondary">
            Sair
          </button>
        </form>
      </section>
    </main>
  );
}
