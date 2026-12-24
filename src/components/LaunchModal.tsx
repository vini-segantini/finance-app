'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import type { Card } from '@/domain/cards';
import type { Category } from '@/domain/categories';
import { formatInstallmentPreview, parseBrlToCents } from '@/domain/money';
import {
  DESCRIPTION_MAX_LENGTH,
  MAX_INSTALLMENTS,
  type TransactionType,
} from '@/domain/transactions';
import { createTransactionAction } from '@/app/actions';

interface LaunchModalProps {
  todayIso: string;
  cards: Card[];
  categories: Category[];
  onClose: () => void;
  onSuccessFeedback?: (message: string) => void;
}

export function LaunchModal({
  todayIso,
  cards,
  categories,
  onClose,
  onSuccessFeedback,
}: LaunchModalProps) {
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
  const [localError, setLocalError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const descriptionInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isPending) {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPending, onClose]);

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

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError(null);

    if (!selectedCategoryId) {
      setLocalError(
        'Cadastre ao menos uma categoria na aba Config antes de lançar.',
      );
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
        setInstallmentsStr('1');
        setSavedMessage(result.message);
        onSuccessFeedback?.(result.message);
      } else {
        setLocalError(result.error);
      }
    });
  }

  function handleLaunchAnother() {
    setSavedMessage(null);
    setLocalError(null);
    requestAnimationFrame(() => {
      descriptionInputRef.current?.focus();
    });
  }

  return (
    <div
      className="modal-overlay sheet-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="launch-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isPending) onClose();
      }}
    >
      <div className="modal-box sheet-box">
        <div className="sheet-handle" aria-hidden="true" />
        <div className="sheet-header">
          <h2 id="launch-modal-title" className="modal-title" style={{ marginBottom: 0 }}>
            Novo lançamento
          </h2>
          <button
            type="button"
            className="sheet-close-btn"
            aria-label="Fechar lançamento"
            onClick={onClose}
            disabled={isPending}
          >
            ×
          </button>
        </div>

        {savedMessage ? (
          <div className="launch-success-box">
            <div className="alert alert-success" role="status" style={{ marginBottom: 16 }}>
              {savedMessage}
            </div>
            <div className="modal-actions" style={{ marginTop: 0 }}>
              <button
                type="button"
                className="btn-modal-cancel"
                onClick={onClose}
              >
                Fechar
              </button>
              <button
                type="button"
                className="btn-modal-save"
                onClick={handleLaunchAnother}
              >
                Lançar outro
              </button>
            </div>
          </div>
        ) : (
          <>
            {localError && (
              <div className="alert alert-error" role="alert">
                {localError}
              </div>
            )}

            <div className="type-toggle" role="tablist" aria-label="Tipo de lançamento">
              <button
                type="button"
                role="tab"
                aria-selected={formType === 'despesa'}
                data-type="despesa"
                className={formType === 'despesa' ? 'active' : ''}
                onClick={() => {
                  setFormType('despesa');
                  setLocalError(null);
                }}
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
                onClick={() => {
                  setFormType('receita');
                  setLocalError(null);
                }}
                disabled={isPending}
              >
                Receita
              </button>
            </div>

            <form onSubmit={handleSubmit} style={{ marginTop: 14 }}>
              <div className="field">
                <label htmlFor="launch-desc">Descrição</label>
                <input
                  ref={descriptionInputRef}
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
                  autoFocus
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
          </>
        )}
      </div>
    </div>
  );
}
