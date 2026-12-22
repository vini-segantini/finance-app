import { redirect } from 'next/navigation';
import { GoogleSignInButton } from '@/components/GoogleSignInButton';
import { hasSupabasePublicEnv } from '@/infra/supabase/env';
import { createSupabaseServerClient } from '@/infra/supabase/server';

export const dynamic = 'force-dynamic';

interface LoginPageProps {
  searchParams: Promise<{ error?: string }>;
}

const ERROR_MESSAGES: Record<string, string> = {
  auth_callback_failed:
    'Não foi possível concluir a autenticação com Google. Tente entrar novamente.',
  missing_code:
    'Retorno de autenticação incompleto. Tente entrar novamente.',
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const isConfigured = hasSupabasePublicEnv();

  if (isConfigured) {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      redirect('/');
    }
  }

  const params = await searchParams;
  const errorKey = params.error;
  const errorMessage = errorKey
    ? (ERROR_MESSAGES[errorKey] ??
      'Ocorreu um erro ao autenticar. Tente novamente.')
    : null;

  return (
    <main className="page-shell">
      <section className="ledger-card" aria-labelledby="login-title">
        <p className="brand-eyebrow">Livro-Caixa</p>
        <h1 id="login-title" className="card-title">
          Suas finanças em um só lugar
        </h1>
        <p className="card-subtitle">
          Entre com sua conta Google para acessar seus lançamentos com
          segurança e privacidade.
        </p>

        {errorMessage ? (
          <div className="alert alert-error" role="alert">
            {errorMessage}
          </div>
        ) : null}

        {!isConfigured ? (
          <div className="alert alert-warn" role="status">
            Supabase ainda não configurado neste ambiente. Preencha{' '}
            <code>.env.local</code> a partir de <code>.env.example</code> para
            habilitar o login com Google.
          </div>
        ) : null}

        <GoogleSignInButton disabled={!isConfigured} />

        <p className="meta-note">
          Sessão protegida via cookies seguros no servidor.
        </p>
      </section>
    </main>
  );
}
