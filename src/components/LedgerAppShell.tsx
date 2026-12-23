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
import { BackupManager } from './BackupManager';
import { CardsManager } from './CardsManager';
import { CategoriesManager } from './CategoriesManager';
import { DriveBackupSection } from './DriveBackupSection';
import { ExtratoView } from './ExtratoView';
import { LaunchForm } from './LaunchForm';
import { ResumoView } from './ResumoView';
import {
  DeleteTransactionModal,
  EditTransactionModal,
} from './TransactionModals';

type ActiveTab = 'lancar' | 'extrato' | 'resumo' | 'cartoes' | 'config';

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
  initialTab = 'lancar',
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
          <div>
            <p className="brand-eyebrow" style={{ marginBottom: 4 }}>
              Livro-caixa pessoal · {greeting}
            </p>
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
          </div>

          <form action={signOutAction}>
            <button type="submit" className="btn-signout">
              Sair
            </button>
          </form>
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

      <nav className="tabs" aria-label="Navegação principal">
        <button
          type="button"
          className={`tab ${activeTab === 'lancar' ? 'active' : ''}`}
          onClick={() => handleTabChange('lancar')}
        >
          Lançar
        </button>
        <button
          type="button"
          className={`tab ${activeTab === 'extrato' ? 'active' : ''}`}
          onClick={() => handleTabChange('extrato')}
        >
          Extrato
        </button>
        <button
          type="button"
          className={`tab ${activeTab === 'resumo' ? 'active' : ''}`}
          onClick={() => handleTabChange('resumo')}
        >
          Resumo
        </button>
        <button
          type="button"
          className={`tab ${activeTab === 'cartoes' ? 'active' : ''}`}
          onClick={() => handleTabChange('cartoes')}
        >
          Cartões
        </button>
        <button
          type="button"
          className={`tab ${activeTab === 'config' ? 'active' : ''}`}
          onClick={() => handleTabChange('config')}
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

        {activeTab === 'lancar' && (
          <LaunchForm
            todayIso={initialTodayIso}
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
          />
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

        {activeTab === 'cartoes' && (
          <CardsManager
            cards={cards}
            transactions={transactions}
            selectedMonthKey={selectedMonthKey}
            currentMonthKey={initialMonthKey}
            onFeedback={handleFeedback}
          />
        )}

        {activeTab === 'config' && (
          <>
            <CategoriesManager
              categories={categories}
              onFeedback={handleFeedback}
            />
            <DriveBackupSection
              status={driveBackupStatus}
              onFeedback={handleFeedback}
            />
            <BackupManager
              cards={cards}
              categories={categories}
              transactions={transactions}
              onFeedback={handleFeedback}
            />
          </>
        )}
      </div>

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
