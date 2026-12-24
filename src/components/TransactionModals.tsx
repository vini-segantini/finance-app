'use client';

import { useState, useTransition } from 'react';
import type { Card } from '@/domain/cards';
import type { Category } from '@/domain/categories';
import { formatDateShort } from '@/domain/dates';
import { formatCentsToBrl, formatCentsToInputValue } from '@/domain/money';
import {
  DESCRIPTION_MAX_LENGTH,
  type DeleteInstallmentScope,
  type EditInstallmentScope,
  type PaymentMethod,
  type Transaction,
} from '@/domain/transactions';
import {
  deleteTransactionAction,
  updateTransactionAction,
} from '@/app/actions';

interface EditTransactionModalProps {
  transaction: Transaction;
  categories: Category[];
  cards: Card[];
  onClose: () => void;
  onFeedback: (feedback: { type: 'success' | 'error'; text: string }) => void;
}

function encodeMethodValue(
  method: PaymentMethod | null,
  cardId: string | null,
): string {
  if (method === 'dinheiro' || method === 'debito') return method;
  if (method === 'cartao') {
    return cardId ? `card:${cardId}` : 'removed_card';
  }
  return 'dinheiro';
}

function decodeMethodValue(value: string): {
  method: PaymentMethod;
  cardId: string | null;
} {
  if (value === 'dinheiro' || value === 'debito') {
    return { method: value, cardId: null };
  }
  if (value === 'removed_card') {
    return { method: 'cartao', cardId: null };
  }
  if (value.startsWith('card:')) {
    return { method: 'cartao', cardId: value.slice(5) };
  }
  return { method: 'dinheiro', cardId: null };
}

export function EditTransactionModal({
  transaction,
  categories,
  cards,
  onClose,
  onFeedback,
}: EditTransactionModalProps) {
  const sameTypeCategories = categories.filter(
    (c) => c.type === transaction.type,
  );
  const isInstallmentGroup =
    transaction.installmentGroupId !== null && transaction.installmentTotal > 1;
  const hasRemovedCard =
    transaction.method === 'cartao' && transaction.cardId === null;

  const [description, setDescription] = useState(transaction.description);
  const [amount, setAmount] = useState(
    formatCentsToInputValue(transaction.amountCents),
  );
  const [date, setDate] = useState(transaction.date);
  const [categoryId, setCategoryId] = useState(transaction.categoryId);
  const [methodValue, setMethodValue] = useState(
    encodeMethodValue(transaction.method, transaction.cardId),
  );
  const [scope, setScope] = useState<EditInstallmentScope>('single');
  const [localError, setLocalError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError(null);

    const decoded =
      transaction.type === 'despesa'
        ? decodeMethodValue(methodValue)
        : { method: null, cardId: null };

    startTransition(async () => {
      const result = await updateTransactionAction({
        transactionId: transaction.id,
        type: transaction.type,
        description,
        amount,
        date,
        categoryId,
        method: decoded.method,
        cardId: decoded.cardId,
        scope: isInstallmentGroup ? scope : 'single',
      });

      if (result.ok) {
        onFeedback({ type: 'success', text: result.message });
        onClose();
      } else {
        setLocalError(result.error);
      }
    });
  }

  return (
    <div
      className="modal-overlay sheet-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-txn-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isPending) onClose();
      }}
    >
      <div className="modal-box sheet-box">
        <div className="sheet-handle" aria-hidden="true" />
        <h2 id="edit-txn-title" className="modal-title">
          Editar lançamento
        </h2>

        {localError && (
          <div className="alert alert-error" role="alert">
            {localError}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="edit-desc">Descrição</label>
            <input
              id="edit-desc"
              type="text"
              maxLength={DESCRIPTION_MAX_LENGTH}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isPending}
              required
            />
          </div>

          <div className="row2">
            <div className="field">
              <label htmlFor="edit-amount">Valor (R$)</label>
              <input
                id="edit-amount"
                type="text"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                disabled={isPending}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="edit-date">Data</label>
              <input
                id="edit-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                disabled={isPending || (isInstallmentGroup && scope === 'future')}
                required
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="edit-category">Categoria</label>
            <select
              id="edit-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              disabled={isPending}
            >
              {sameTypeCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          {transaction.type === 'despesa' && (
            <div className="field">
              <label htmlFor="edit-method">Forma de pagamento</label>
              <select
                id="edit-method"
                value={methodValue}
                onChange={(e) => setMethodValue(e.target.value)}
                disabled={isPending}
              >
                <option value="dinheiro">Dinheiro</option>
                <option value="debito">Débito</option>
                {hasRemovedCard && (
                  <option value="removed_card">Cartão removido</option>
                )}
                {cards.map((card) => (
                  <option key={card.id} value={`card:${card.id}`}>
                    {card.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {isInstallmentGroup && (
            <fieldset className="scope-fieldset">
              <legend>
                Parcela {transaction.installmentIndex}/
                {transaction.installmentTotal} — aplicar alteração em:
              </legend>
              <label className="scope-option">
                <input
                  type="radio"
                  name="edit-scope"
                  value="single"
                  checked={scope === 'single'}
                  onChange={() => setScope('single')}
                  disabled={isPending}
                />
                <span>Apenas esta parcela</span>
              </label>
              <label className="scope-option">
                <input
                  type="radio"
                  name="edit-scope"
                  value="future"
                  checked={scope === 'future'}
                  onChange={() => setScope('future')}
                  disabled={isPending}
                />
                <span>
                  Esta e as próximas parcelas (mantém a data de cada parcela)
                </span>
              </label>
            </fieldset>
          )}

          <div className="modal-actions">
            <button
              type="button"
              className="btn-modal-cancel"
              onClick={onClose}
              disabled={isPending}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn-modal-save"
              disabled={isPending}
            >
              {isPending ? 'Salvando…' : 'Salvar alterações'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface DeleteTransactionModalProps {
  transaction: Transaction;
  onClose: () => void;
  onFeedback: (feedback: { type: 'success' | 'error'; text: string }) => void;
}

export function DeleteTransactionModal({
  transaction,
  onClose,
  onFeedback,
}: DeleteTransactionModalProps) {
  const isInstallmentGroup =
    transaction.installmentGroupId !== null && transaction.installmentTotal > 1;
  const [scope, setScope] = useState<DeleteInstallmentScope>('single');
  const [localError, setLocalError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleConfirm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError(null);

    startTransition(async () => {
      const result = await deleteTransactionAction({
        transactionId: transaction.id,
        scope: isInstallmentGroup ? scope : 'single',
      });

      if (result.ok) {
        onFeedback({ type: 'success', text: result.message });
        onClose();
      } else {
        setLocalError(result.error);
      }
    });
  }

  return (
    <div
      className="modal-overlay sheet-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-txn-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isPending) onClose();
      }}
    >
      <div className="modal-box sheet-box">
        <div className="sheet-handle" aria-hidden="true" />
        <h2 id="delete-txn-title" className="modal-title">
          Excluir lançamento
        </h2>

        {localError && (
          <div className="alert alert-error" role="alert">
            {localError}
          </div>
        )}

        <p className="modal-text">
          Deseja remover <strong>{transaction.description}</strong> (
          <span className="mono">
            {formatCentsToBrl(transaction.amountCents)}
          </span>{' '}
          em {formatDateShort(transaction.date)})?
        </p>

        <form onSubmit={handleConfirm}>
          {isInstallmentGroup && (
            <fieldset className="scope-fieldset">
              <legend>
                Parcela {transaction.installmentIndex}/
                {transaction.installmentTotal} — o que deseja excluir?
              </legend>
              <label className="scope-option">
                <input
                  type="radio"
                  name="delete-scope"
                  value="single"
                  checked={scope === 'single'}
                  onChange={() => setScope('single')}
                  disabled={isPending}
                />
                <span>Apenas esta parcela</span>
              </label>
              <label className="scope-option">
                <input
                  type="radio"
                  name="delete-scope"
                  value="future"
                  checked={scope === 'future'}
                  onChange={() => setScope('future')}
                  disabled={isPending}
                />
                <span>
                  Esta e as próximas parcelas ({transaction.installmentIndex}/
                  {transaction.installmentTotal} em diante)
                </span>
              </label>
              <label className="scope-option">
                <input
                  type="radio"
                  name="delete-scope"
                  value="all"
                  checked={scope === 'all'}
                  onChange={() => setScope('all')}
                  disabled={isPending}
                />
                <span>
                  Todas as {transaction.installmentTotal} parcelas deste grupo
                </span>
              </label>
            </fieldset>
          )}

          <div className="modal-actions">
            <button
              type="button"
              className="btn-modal-cancel"
              onClick={onClose}
              disabled={isPending}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn-modal-danger"
              disabled={isPending}
            >
              {isPending ? 'Excluindo…' : 'Excluir'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
