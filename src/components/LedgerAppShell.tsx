'use client';

import { useMemo, useState } from 'react';
import type { Card } from '@/domain/cards';
import type { Category } from '@/domain/categories';
import { formatMonthLabel, shiftMonthKey } from '@/domain/dates';
import type {
  DriveBackupStatus,
  DriveCallbackNotice,
} from '@/domain/drive-backup';
import { formatCentsToBrl } from '@/domain/money';
import {
  type SummaryScope,
  computeScopedSummary,
} from '@/domain/summary';
import {
  type Transaction,
  type TransactionDTO,
  fromTransactionDTO,
} from '@/domain/transactions';
import { signOutAction } from '@/app/actions';
import { AnalisesView } from './AnalisesView';
import { ConfigView } from './ConfigView';
import { ExtratoView } from './ExtratoView';
import { LaunchModal } from './LaunchModal';
import { ResumoView } from './ResumoView';
import {
  DeleteTransactionModal,
  EditTransactionModal,
} from './TransactionModals';

type ActiveTab = 'resumo' | 'extrato' | 'analises' | 'config';

interface LedgerAppShellProps {
  greeting: string;
  initialTodayIso: string;
  initialMonthKey: string;
  initialTab?: ActiveTab;
  initialFeedback?: DriveCallbackNotice | null;
  cards: Card[];
  categories: Category[];
  transactions: TransactionDTO[];
  driveBackupStatus: DriveBackupStatus;
  dbError?: string | null;
}

export function LedgerAppShell({
  greeting,
  initialTodayIso,
  initialMonthKey,
  initialTab = 'resumo',
  initialFeedback = null,
  cards,
  categories,
  transactions: transactionDTOs,
  driveBackupStatus,
  dbError,
}: LedgerAppShellProps) {
  const [activeTab, setActiveTab] = useState<ActiveTab>(initialTab);
  const [selectedMonthKey, setSelectedMonthKey] = useState(initialMonthKey);
  const [viewScope, setViewScope] = useState<SummaryScope>('month');
  const [isLaunchOpen, setIsLaunchOpen] = useState(false);
  const [editingTxn, setEditingTxn] = useState<Transaction | null>(null);
  const [deletingTxn, setDeletingTxn] = useState<Transaction | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(initialFeedback);

  const transactions = useMemo(
    () => transactionDTOs.map(fromTransactionDTO),
    [transactionDTOs],
  );

  const categoriesById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const cardsById = useMemo(
    () => new Map(cards.map((c) => [c.id, c])),
    [cards],
  );

  const scopedSummary = useMemo(
    () => computeScopedSummary(transactions, viewScope, selectedMonthKey),
    [selectedMonthKey, transactions, viewScope],
  );

  const isTotalView = viewScope === 'total';

  function handleFeedback(next: { type: 'success' | 'error'; text: string }) {
    setFeedback(next);
  }

  function handleTabChange(nextTab: ActiveTab) {
    setActiveTab(nextTab);
    setFeedback(null);
  }

  return (
    <main className="app-container">
      <header className="app-header">
        <div className="app-header-top">
          <p className="brand-eyebrow app-greeting-eyebrow">
            Livro-caixa pessoal · {greeting}
          </p>

          <form action={signOutAction} className="signout-form">
            <button type="submit" className="btn-signout">
              Sair
            </button>
          </form>
        </div>

        <div className="month-row">
          <div className="month-nav">
            {!isTotalView && (
              <button
                type="button"
                className="month-nav-btn"
                aria-label="Mês anterior"
                onClick={() =>
                  setSelectedMonthKey((prev) => shiftMonthKey(prev, -1))
                }
              >
                ‹
              </button>
            )}
            <h1 className="month-label">
              {isTotalView ? 'Visão total' : formatMonthLabel(selectedMonthKey)}
            </h1>
            {!isTotalView && (
              <button
                type="button"
                className="month-nav-btn"
                aria-label="Próximo mês"
                onClick={() =>
                  setSelectedMonthKey((prev) => shiftMonthKey(prev, 1))
                }
              >
                ›
              </button>
            )}
            {!isTotalView && selectedMonthKey !== initialMonthKey && (
              <button
                type="button"
                className="month-today-btn"
                onClick={() => setSelectedMonthKey(initialMonthKey)}
              >
                Hoje
              </button>
            )}
          </div>

          <div className="scope-toggle" role="group" aria-label="Escopo da visão">
            <button
              type="button"
              className={!isTotalView ? 'active' : ''}
              aria-pressed={!isTotalView}
              onClick={() => setViewScope('month')}
            >
              Mês
            </button>
            <button
              type="button"
              className={isTotalView ? 'active' : ''}
              aria-pressed={isTotalView}
              onClick={() => setViewScope('total')}
            >
              Total
            </button>
          </div>
        </div>

        <div className="balance-row">
          <span
            className="balance-num mono"
            style={{
              color:
                scopedSummary.balanceCents >= 0n
                  ? 'var(--income)'
                  : 'var(--expense)',
            }}
          >
            {formatCentsToBrl(scopedSummary.balanceCents)}
          </span>
          <span className="balance-sub">
            saldo {isTotalView ? 'total' : 'do mês'}
          </span>
        </div>

        <div className="mini-stats">
          <span>
            Entradas{' '}
            <b className="mono">{formatCentsToBrl(scopedSummary.incomeCents)}</b>
          </span>
          <span>
            Saídas{' '}
            <b className="mono">
              {formatCentsToBrl(scopedSummary.expenseCents)}
            </b>
          </span>
          {scopedSummary.savingsRatePercent !== null && (
            <span>
              Poupança{' '}
              <b className="mono">{scopedSummary.savingsRatePercent}%</b>
            </span>
          )}
        </div>
      </header>

      <nav className="tabs desktop-tabs" aria-label="Navegação principal">
        <div className="tabs-group">
          <button
            type="button"
            className={`tab ${activeTab === 'resumo' ? 'active' : ''}`}
            aria-current={activeTab === 'resumo' ? 'page' : undefined}
            onClick={() => handleTabChange('resumo')}
          >
            Resumo
          </button>
          <button
            type="button"
            className={`tab ${activeTab === 'extrato' ? 'active' : ''}`}
            aria-current={activeTab === 'extrato' ? 'page' : undefined}
            onClick={() => handleTabChange('extrato')}
          >
            Extrato
          </button>
          <button
            type="button"
            className={`tab ${activeTab === 'analises' ? 'active' : ''}`}
            aria-current={activeTab === 'analises' ? 'page' : undefined}
            onClick={() => handleTabChange('analises')}
          >
            Análises
          </button>
          <button
            type="button"
            className={`tab ${activeTab === 'config' ? 'active' : ''}`}
            aria-current={activeTab === 'config' ? 'page' : undefined}
            onClick={() => handleTabChange('config')}
          >
            Config
          </button>
        </div>

        <button
          type="button"
          className="tab-launch-btn"
          onClick={() => setIsLaunchOpen(true)}
        >
          + Novo lançamento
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

        {activeTab === 'resumo' && (
          <ResumoView
            scope={viewScope}
            selectedMonthKey={selectedMonthKey}
            transactions={transactions}
            categoriesById={categoriesById}
            cardsById={cardsById}
            onEdit={setEditingTxn}
            onDelete={setDeletingTxn}
          />
        )}

        {activeTab === 'extrato' && (
          <ExtratoView
            selectedMonthKey={selectedMonthKey}
            cards={cards}
            categories={categories}
            transactions={transactions}
            categoriesById={categoriesById}
            cardsById={cardsById}
            onEdit={setEditingTxn}
            onDelete={setDeletingTxn}
            onFeedback={handleFeedback}
          />
        )}

        {activeTab === 'analises' && (
          <AnalisesView
            scope={viewScope}
            selectedMonthKey={selectedMonthKey}
            transactions={transactions}
            categoriesById={categoriesById}
          />
        )}

        {activeTab === 'config' && (
          <ConfigView
            cards={cards}
            categories={categories}
            transactions={transactions}
            categoriesById={categoriesById}
            cardsById={cardsById}
            selectedMonthKey={selectedMonthKey}
            currentMonthKey={initialMonthKey}
            driveBackupStatus={driveBackupStatus}
            initialOpenSection={initialFeedback ? 'drive' : null}
            onFeedback={handleFeedback}
          />
        )}
      </div>

      <nav className="bottom-nav" aria-label="Navegação inferior">
        <button
          type="button"
          className={`bottom-nav-item ${activeTab === 'resumo' ? 'active' : ''}`}
          aria-current={activeTab === 'resumo' ? 'page' : undefined}
          onClick={() => handleTabChange('resumo')}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 3v18h18" />
            <path d="M7 15v-4" />
            <path d="M12 15V8" />
            <path d="M17 15v-7" />
          </svg>
          <span>Resumo</span>
        </button>

        <button
          type="button"
          className={`bottom-nav-item ${activeTab === 'extrato' ? 'active' : ''}`}
          aria-current={activeTab === 'extrato' ? 'page' : undefined}
          onClick={() => handleTabChange('extrato')}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <line x1="8" y1="6" x2="21" y2="6" />
            <line x1="8" y1="12" x2="21" y2="12" />
            <line x1="8" y1="18" x2="21" y2="18" />
            <circle cx="4" cy="6" r="1" fill="currentColor" />
            <circle cx="4" cy="12" r="1" fill="currentColor" />
            <circle cx="4" cy="18" r="1" fill="currentColor" />
          </svg>
          <span>Extrato</span>
        </button>

        <button
          type="button"
          className="bottom-nav-fab"
          aria-label="Novo lançamento"
          onClick={() => setIsLaunchOpen(true)}
        >
          <span aria-hidden="true">+</span>
        </button>

        <button
          type="button"
          className={`bottom-nav-item ${activeTab === 'analises' ? 'active' : ''}`}
          aria-current={activeTab === 'analises' ? 'page' : undefined}
          onClick={() => handleTabChange('analises')}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 3v18h18" />
            <path d="m7 14 4-4 3 3 5-6" />
          </svg>
          <span>Análises</span>
        </button>

        <button
          type="button"
          className={`bottom-nav-item ${activeTab === 'config' ? 'active' : ''}`}
          aria-current={activeTab === 'config' ? 'page' : undefined}
          onClick={() => handleTabChange('config')}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
          <span>Config</span>
        </button>
      </nav>

      {isLaunchOpen && (
        <LaunchModal
          todayIso={initialTodayIso}
          cards={cards}
          categories={categories}
          onClose={() => setIsLaunchOpen(false)}
          onSuccessFeedback={(message) =>
            handleFeedback({ type: 'success', text: message })
          }
        />
      )}

      {editingTxn && (
        <EditTransactionModal
          transaction={editingTxn}
          categories={categories}
          cards={cards}
          onClose={() => setEditingTxn(null)}
          onFeedback={handleFeedback}
        />
      )}

      {deletingTxn && (
        <DeleteTransactionModal
          transaction={deletingTxn}
          onClose={() => setDeletingTxn(null)}
          onFeedback={handleFeedback}
        />
      )}
    </main>
  );
}
