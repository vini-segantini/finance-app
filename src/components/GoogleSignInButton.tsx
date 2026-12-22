'use client';

import { useState } from 'react';
import { createSupabaseBrowserClient } from '@/infra/supabase/browser';

interface GoogleSignInButtonProps {
  disabled?: boolean;
}

export function GoogleSignInButton({
  disabled = false,
}: GoogleSignInButtonProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleGoogleLogin() {
    setErrorMessage(null);
    setIsLoading(true);

    try {
      const supabase = createSupabaseBrowserClient();
      const redirectTo = `${window.location.origin}/auth/callback`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
        },
      });

      if (error) {
        setErrorMessage(
          'Não foi possível iniciar o login com Google. Tente novamente.',
        );
        setIsLoading(false);
      }
    } catch {
      setErrorMessage(
        'Configuração de autenticação indisponível no momento.',
      );
      setIsLoading(false);
    }
  }

  return (
    <div>
      {errorMessage ? (
        <div className="alert alert-error" role="alert">
          {errorMessage}
        </div>
      ) : null}
      <button
        type="button"
        className="btn-primary"
        onClick={handleGoogleLogin}
        disabled={disabled || isLoading}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          aria-hidden="true"
          focusable="false"
        >
          <path
            fill="currentColor"
            d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.48-1.72 4.35-5.27 4.35-3.17 0-5.76-2.63-5.76-5.88s2.59-5.88 5.76-5.88c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.14 14.69 3.2 12.17 3.2 7.21 3.2 3.2 7.21 3.2 12.17s4.01 8.97 8.97 8.97c5.18 0 8.61-3.64 8.61-8.77 0-.59-.06-1.04-.14-1.27z"
          />
        </svg>
        {isLoading ? 'Redirecionando...' : 'Entrar com Google'}
      </button>
    </div>
  );
}
