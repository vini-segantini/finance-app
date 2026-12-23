'use client';

import { useMemo, useState, useTransition } from 'react';
import type { Card } from '@/domain/cards';
import type { Category } from '@/domain/categories';
import {
  formatInstallmentPreview,
  parseBrlToCents,
} from '@/domain/money';
import {
  DESCRIPTION_MAX_LENGTH,
  MAX_INSTALLMENTS,
  type Transaction,
  type TransactionType,
  sortTransactionsDesc,
} from '@/domain/transactions';
import { createTransactionAction } from '@/app/actions';
import { TransactionRow } from './TransactionRow';

interface LaunchFormProps {
  todayIso: string;
  cards: Card[];
  categories: Category[];
  transactions: Transaction[];
  categoriesById: Map<string, Category>;
  cardsById: Map<string, Card>;
  onEdit: (transaction: Transaction) => void;
  onDelete: (transaction: Transaction) => void;
  onFeedback: (feedback: { type: 'success' | 'error'; text: string }) => void;
}

export function LaunchForm({
  todayIso,
  cards,
  categories,
  transactions,
  categoriesById,
  cardsById,
  onEdit,
  onDelete,
  onFeedback,
}: LaunchFormProps) {
  const [formType, setFormType] = useState<TransactionType>('despesa');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [dateByType, setDateByType] = useState<Record<TransactionType, string>>({
    despesa: todayIso,
    receita: todayIso,
  });
  const [categoryByType, setCategoryByType] = useState<
    Record<TransactionType, string>
  >({
    despesa: '',
    receita: '',
  });
  const [methodValue, setMethodValue] = useState('dinheiro');
  const [installmentsStr, setInstallmentsStr] = useState('1');
  const [isPending, startTransition] = useTransition();

  const availableCategories = useMemo(
    () => categories.filter((c) => c.type === formType),
    [categories, formType],
  );

  const selectedCategoryId = useMemo(() => {
    const remembered = categoryByType[formType];
    if (remembered && availableCategories.some((c) => c.id === remembered)) {
      return remembered;
    }
    return availableCategories[0]?.id ?? '';
  }, [availableCategories, categoryByType, formType]);

  const effectiveMethodValue = useMemo(() => {
    if (methodValue.startsWith('card:')) {
      const cardId = methodValue.slice(5);
      if (!cards.some((c) => c.id === cardId)) {
        return 'dinheiro';
      }
    }
    return methodValue;
  }, [cards, methodValue]);

  const isCardSelected =
    formType === 'despesa' && effectiveMethodValue.startsWith('card:');

  const installmentPreview = useMemo(() => {
    if (!isCardSelected) return null;
    const count = Number.parseInt(installmentsStr, 10);
    if (!Number.isInteger(count) || count < 2 || count > MAX_INSTALLMENTS) {
      return null;
    }
    try {
      const cents = parseBrlToCents(amount);
      if (cents <= 0n || cents < BigInt(count)) return null;
      return formatInstallmentPreview(cents, count);
    } catch {
      return null;
    }
  }, [amount, installmentsStr, isCardSelected]);

  const recentTransactions = useMemo(
    () => sortTransactionsDesc(transactions).slice(0, 5),
    [transactions],
  );

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedCategoryId) {
      onFeedback({
        type: 'error',
        text: 'Cadastre ao menos uma categoria na aba Config antes de lançar.',
      });
      return;
    }

    const parsedInstallments = isCardSelected
      ? Number.parseInt(installmentsStr || '1', 10)
      : 1;

    const method =
      formType === 'receita'
        ? null
        : effectiveMethodValue.startsWith('card:')
          ? 'cartao'
          : effectiveMethodValue;

    const cardId =
      formType === 'despesa' && effectiveMethodValue.startsWith('card:')
        ? effectiveMethodValue.slice(5)
        : null;

    startTransition(async () => {
      const result = await createTransactionAction({
        type: formType,
        description,
        amount,
        date: dateByType[formType],
        categoryId: selectedCategoryId,
        method,
        cardId,
        installments: Number.isNaN(parsedInstallments) ? 1 : parsedInstallments,
      });

      if (result.ok) {
        setDescription('');
        setAmount('');
        onFeedback({ type: 'success', text: result.message });
      } else {
        onFeedback({ type: 'error', text: result.error });
      }
    });
  }

  return (
    <section aria-label="Lançar movimentação">
      <div className="type-toggle" role="tablist" aria-label="Tipo de lançamento">
        <button
          type="button"
          role="tab"
          aria-selected={formType === 'despesa'}
          data-type="despesa"
          className={formType === 'despesa' ? 'active' : ''}
          onClick={() => setFormType('despesa')}
          disabled={isPending}
        >
          Despesa
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={formType === 'receita'}
          data-type="receita"
          className={formType === 'receita' ? 'active' : ''}
          onClick={() => setFormType('receita')}
          disabled={isPending}
        >
          Receita
        </button>
      </div>

      <form onSubmit={handleSubmit} style={{ marginTop: 16 }}>
        <div className="field">
          <label htmlFor="launch-desc">Descrição</label>
          <input
            id="launch-desc"
            type="text"
            maxLength={DESCRIPTION_MAX_LENGTH}
            placeholder={
              formType === 'despesa'
                ? 'Ex: Almoço, Uber, Mercado'
                : 'Ex: Salário, Freela'
            }
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={isPending}
            required
          />
        </div>

        <div className="row2">
          <div className="field">
            <label htmlFor="launch-amount">Valor (R$)</label>
            <input
              id="launch-amount"
              type="text"
              inputMode="decimal"
              placeholder="0,00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              disabled={isPending}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="launch-date">Data</label>
            <input
              id="launch-date"
              type="date"
              value={dateByType[formType]}
              onChange={(e) =>
                setDateByType((prev) => ({
                  ...prev,
                  [formType]: e.target.value,
                }))
              }
              disabled={isPending}
              required
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="launch-category">Categoria</label>
          <select
            id="launch-category"
            value={selectedCategoryId}
            onChange={(e) =>
              setCategoryByType((prev) => ({
                ...prev,
                [formType]: e.target.value,
              }))
            }
            disabled={isPending || availableCategories.length === 0}
          >
            {availableCategories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        {formType === 'despesa' && (
          <>
            <div className="field">
              <label htmlFor="launch-method">Forma de pagamento</label>
              <select
                id="launch-method"
                value={effectiveMethodValue}
                onChange={(e) => {
                  const next = e.target.value;
                  setMethodValue(next);
                  if (!next.startsWith('card:')) {
                    setInstallmentsStr('1');
                  }
                }}
                disabled={isPending}
              >
                <option value="dinheiro">Dinheiro</option>
                <option value="debito">Débito</option>
                {cards.map((card) => (
                  <option key={card.id} value={`card:${card.id}`}>
                    {card.name}
                  </option>
                ))}
              </select>
            </div>

            {isCardSelected && (
              <div className="field">
                <label htmlFor="launch-installments">Parcelas</label>
                <input
                  id="launch-installments"
                  type="number"
                  min={1}
                  max={MAX_INSTALLMENTS}
                  step={1}
                  value={installmentsStr}
                  onChange={(e) => setInstallmentsStr(e.target.value)}
                  disabled={isPending}
                />
                {installmentPreview && (
                  <p className="field-hint mono">{installmentPreview}</p>
                )}
              </div>
            )}
          </>
        )}

        <button type="submit" className="submit-btn" disabled={isPending}>
          {isPending
            ? 'Salvando…'
            : `Lançar ${formType === 'despesa' ? 'despesa' : 'receita'}`}
        </button>
      </form>

      {recentTransactions.length > 0 ? (
        <>
          <h2 className="section-title">Últimos lançamentos</h2>
          <div className="ledger-list">
            {recentTransactions.map((txn) => (
              <TransactionRow
                key={txn.id}
                transaction={txn}
                categoriesById={categoriesById}
                cardsById={cardsById}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ))}
          </div>
        </>
      ) : (
        <div className="empty-state">
          <p className="empty-state-title">Página em branco</p>
          <p>Seu primeiro lançamento abre o livro-caixa.</p>
        </div>
      )}
    </section>
  );
}
