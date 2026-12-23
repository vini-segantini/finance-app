'use client';

import { useState } from 'react';
import type { Card } from '@/domain/cards';
import type { Category } from '@/domain/categories';
import { signOutAction } from '@/app/actions';
import { CardsManager } from './CardsManager';
import { CategoriesManager } from './CategoriesManager';

type ActiveTab = 'cartoes' | 'config';

interface LedgerAppShellProps {
  greeting: string;
  cards: Card[];
  categories: Category[];
  dbError?: string | null;
}

export function LedgerAppShell({
  greeting,
  cards,
  categories,
  dbError,
}: LedgerAppShellProps) {
  const [activeTab, setActiveTab] = useState<ActiveTab>('cartoes');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  function handleFeedback(next: { type: 'success' | 'error'; text: string }) {
    setFeedback(next);
  }

  return (
    <main className="app-container">
      <header className="app-header">
        <div className="app-header-top">
          <div>
            <p className="brand-eyebrow" style={{ marginBottom: 4 }}>
              Livro-caixa pessoal
            </p>
            <h1 className="app-greeting">{greeting}</h1>
          </div>

          <form action={signOutAction}>
            <button type="submit" className="btn-signout">
              Sair
            </button>
          </form>
        </div>

        <p className="app-subnote">
          Configure seus cartões e categorias. As abas Lançar, Extrato e Resumo
          entram nos próximos PRs.
        </p>
      </header>

      <nav className="tabs" aria-label="Navegação principal">
        <button
          type="button"
          className={`tab ${activeTab === 'cartoes' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('cartoes');
            setFeedback(null);
          }}
        >
          Cartões ({cards.length})
        </button>
        <button
          type="button"
          className={`tab ${activeTab === 'config' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('config');
            setFeedback(null);
          }}
        >
          Config
        </button>
      </nav>

      <div className="app-content">
        {dbError && (
          <div className="alert alert-error" role="alert">
            {dbError}
          </div>
        )}

        {feedback && (
          <div
            className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}
            role="status"
          >
            {feedback.text}
          </div>
        )}

        {activeTab === 'cartoes' ? (
          <CardsManager cards={cards} onFeedback={handleFeedback} />
        ) : (
          <CategoriesManager
            categories={categories}
            onFeedback={handleFeedback}
          />
        )}
      </div>
    </main>
  );
}
