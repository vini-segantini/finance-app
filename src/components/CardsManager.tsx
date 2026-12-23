'use client';

import { useState, useTransition } from 'react';
import {
  CARD_NAME_MAX_LENGTH,
  type Card,
  doesDeleteConfirmationMatch,
  isDuplicateCardName,
  normalizeCardName,
} from '@/domain/cards';
import { formatCentsToBrl } from '@/domain/money';
import { type Transaction, computeCardTotals } from '@/domain/transactions';
import { createCardAction, deleteCardAction } from '@/app/actions';

interface CardsManagerProps {
  cards: Card[];
  transactions: Transaction[];
  selectedMonthKey: string;
  currentMonthKey: string;
  onFeedback: (feedback: { type: 'success' | 'error'; text: string }) => void;
}

export function CardsManager({
  cards,
  transactions,
  selectedMonthKey,
  currentMonthKey,
  onFeedback,
}: CardsManagerProps) {
  const [newCardName, setNewCardName] = useState('');
  const [cardToDelete, setCardToDelete] = useState<Card | null>(null);
  const [confirmationInput, setConfirmationInput] = useState('');
  const [isPending, startTransition] = useTransition();

  function handleAddCard(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = normalizeCardName(newCardName);
    if (!normalized) {
      onFeedback({ type: 'error', text: 'Digite um nome para o cartão.' });
      return;
    }
    if (isDuplicateCardName(cards, normalized)) {
      onFeedback({
        type: 'error',
        text: 'Já existe um cartão com esse nome.',
      });
      return;
    }

    startTransition(async () => {
      const result = await createCardAction({ name: normalized });
      if (result.ok) {
        setNewCardName('');
        onFeedback({ type: 'success', text: result.message });
      } else {
        onFeedback({ type: 'error', text: result.error });
      }
    });
  }

  function openDeleteModal(card: Card) {
    setCardToDelete(card);
    setConfirmationInput('');
  }

  function closeDeleteModal() {
    if (isPending) return;
    setCardToDelete(null);
    setConfirmationInput('');
  }

  function handleConfirmDelete(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!cardToDelete) return;
    if (!doesDeleteConfirmationMatch(cardToDelete.name, confirmationInput)) {
      return;
    }

    const targetId = cardToDelete.id;
    const typed = confirmationInput;

    startTransition(async () => {
      const result = await deleteCardAction({
        cardId: targetId,
        confirmationName: typed,
      });
      if (result.ok) {
        setCardToDelete(null);
        setConfirmationInput('');
        onFeedback({ type: 'success', text: result.message });
      } else {
        onFeedback({ type: 'error', text: result.error });
      }
    });
  }

  const canConfirmDelete =
    cardToDelete !== null &&
    doesDeleteConfirmationMatch(cardToDelete.name, confirmationInput);

  return (
    <section aria-label="Gestão de cartões">
      <form className="add-inline-form" onSubmit={handleAddCard}>
        <label htmlFor="new-card-name" className="sr-only">
          Nome do cartão
        </label>
        <input
          id="new-card-name"
          type="text"
          maxLength={CARD_NAME_MAX_LENGTH}
          placeholder="Nome do cartão (ex: Nubank)"
          value={newCardName}
          onChange={(e) => setNewCardName(e.target.value)}
          disabled={isPending}
        />
        <button type="submit" disabled={isPending}>
          {isPending ? 'Salvando…' : 'Adicionar'}
        </button>
      </form>

      {cards.length > 0 ? (
        <ul className="cards-list">
          {cards.map((card) => {
            const totals = computeCardTotals(
              transactions,
              card.id,
              selectedMonthKey,
              currentMonthKey,
            );
            return (
              <li key={card.id} className="card-item">
                <div className="card-item-head">
                  <span className="card-item-name">{card.name}</span>
                  <button
                    type="button"
                    className="card-remove-btn"
                    onClick={() => openDeleteModal(card)}
                    disabled={isPending}
                  >
                    remover
                  </button>
                </div>
                <div className="card-item-stats">
                  <span>
                    Este mês{' '}
                    <b className="mono">
                      {formatCentsToBrl(totals.selectedMonthCents)}
                    </b>
                  </span>
                  <span>
                    Parcelas em aberto{' '}
                    <b className="mono">
                      {formatCentsToBrl(totals.pendingInstallmentsCents)}
                    </b>
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="empty-state">
          <p className="empty-state-title">Nenhum cartão cadastrado</p>
          <p>
            Adicione seus cartões para organizar compras no crédito e acompanhar
            parcelas futuras.
          </p>
        </div>
      )}

      {cardToDelete && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-card-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeDeleteModal();
          }}
        >
          <div className="modal-box">
            <h2 id="delete-card-title" className="modal-title">
              Remover cartão
            </h2>
            <p className="modal-text">
              Ao remover <strong>{cardToDelete.name}</strong>, ele deixará de
              aparecer para novos lançamentos. Os lançamentos antigos continuam
              no histórico marcados como <strong>Cartão removido</strong>.
            </p>
            <form onSubmit={handleConfirmDelete}>
              <label htmlFor="confirm-card-name" className="field-label">
                Digite <strong>{cardToDelete.name}</strong> para confirmar
              </label>
              <input
                id="confirm-card-name"
                type="text"
                className="text-input"
                autoFocus
                autoComplete="off"
                placeholder={cardToDelete.name}
                value={confirmationInput}
                onChange={(e) => setConfirmationInput(e.target.value)}
                disabled={isPending}
              />
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-modal-cancel"
                  onClick={closeDeleteModal}
                  disabled={isPending}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-modal-danger"
                  disabled={!canConfirmDelete || isPending}
                >
                  {isPending ? 'Removendo…' : 'Remover cartão'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
