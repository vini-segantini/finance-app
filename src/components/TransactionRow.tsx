'use client';

import type { Card } from '@/domain/cards';
import type { Category } from '@/domain/categories';
import { formatDateShort } from '@/domain/dates';
import { formatCentsToBrl } from '@/domain/money';
import type { Transaction } from '@/domain/transactions';

interface TransactionRowProps {
  transaction: Transaction;
  categoriesById: Map<string, Category>;
  cardsById: Map<string, Card>;
  onEdit: (transaction: Transaction) => void;
  onDelete: (transaction: Transaction) => void;
  hideCategoryBadge?: boolean;
}

export function TransactionRow({
  transaction,
  categoriesById,
  cardsById,
  onEdit,
  onDelete,
  hideCategoryBadge = false,
}: TransactionRowProps) {
  const categoryName =
    categoriesById.get(transaction.categoryId)?.name ?? 'Sem categoria';

  let methodLabel: string | null = null;
  if (transaction.type === 'despesa') {
    if (transaction.method === 'dinheiro') {
      methodLabel = 'Dinheiro';
    } else if (transaction.method === 'debito') {
      methodLabel = 'Débito';
    } else if (transaction.method === 'cartao') {
      const card = transaction.cardId
        ? cardsById.get(transaction.cardId)
        : undefined;
      methodLabel = card ? card.name : 'Cartão removido';
    }
  }

  const isInstallment = transaction.installmentTotal > 1;
  const amountPrefix = transaction.type === 'despesa' ? '-' : '+';

  return (
    <div className="txn-row">
      <div className="txn-top">
        <div className="txn-title-wrap">
          <span
            className={`txn-dot ${transaction.type}`}
            aria-hidden="true"
          />
          <span className="txn-desc">{transaction.description}</span>
        </div>

        <span className={`txn-amount ${transaction.type} mono`}>
          {amountPrefix}
          {formatCentsToBrl(transaction.amountCents)}
        </span>
      </div>

      <div className="txn-bottom">
        <div className="txn-meta">
          <span>{formatDateShort(transaction.date)}</span>
          {!hideCategoryBadge && (
            <span className="badge">{categoryName}</span>
          )}
          {methodLabel && (
            <span
              className={`badge ${methodLabel === 'Cartão removido' ? 'muted' : ''}`}
            >
              {methodLabel}
            </span>
          )}
          {isInstallment && (
            <span className="badge gold">
              {transaction.installmentIndex}/{transaction.installmentTotal}
            </span>
          )}
        </div>

        <div className="txn-actions">
          <button
            type="button"
            className="txn-btn"
            title="Editar lançamento"
            aria-label={`Editar ${transaction.description}`}
            onClick={() => onEdit(transaction)}
          >
            ✎
          </button>
          <button
            type="button"
            className="txn-btn del"
            title="Excluir lançamento"
            aria-label={`Excluir ${transaction.description}`}
            onClick={() => onDelete(transaction)}
          >
            ×
          </button>
        </div>
      </div>
    </div>
  );
}
