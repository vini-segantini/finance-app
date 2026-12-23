'use client';

import { useState, useTransition } from 'react';
import {
  CATEGORY_NAME_MAX_LENGTH,
  type Category,
  type CategoryType,
  isDuplicateCategoryName,
  normalizeCategoryName,
} from '@/domain/categories';
import {
  createCategoryAction,
  deleteCategoryAction,
  renameCategoryAction,
} from '@/app/actions';

interface CategoriesManagerProps {
  categories: Category[];
  onFeedback: (feedback: { type: 'success' | 'error'; text: string }) => void;
}

export function CategoriesManager({
  categories,
  onFeedback,
}: CategoriesManagerProps) {
  const [activeType, setActiveType] = useState<CategoryType>('despesa');
  const [newCatName, setNewCatName] = useState('');
  const [draftNames, setDraftNames] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();

  const filteredCategories = categories.filter((c) => c.type === activeType);

  function getDraftValue(cat: Category): string {
    return draftNames[cat.id] ?? cat.name;
  }

  function handleDraftChange(catId: string, value: string) {
    setDraftNames((prev) => ({ ...prev, [catId]: value }));
  }

  function clearDraft(catId: string) {
    setDraftNames((prev) => {
      const next = { ...prev };
      delete next[catId];
      return next;
    });
  }

  function handleRename(cat: Category) {
    const raw = getDraftValue(cat);
    const normalized = normalizeCategoryName(raw);

    if (!normalized) {
      clearDraft(cat.id);
      return;
    }

    if (normalized === cat.name) {
      clearDraft(cat.id);
      return;
    }

    if (isDuplicateCategoryName(categories, cat.type, normalized, cat.id)) {
      clearDraft(cat.id);
      onFeedback({
        type: 'error',
        text: 'Já existe uma categoria com esse nome.',
      });
      return;
    }

    startTransition(async () => {
      const result = await renameCategoryAction({
        categoryId: cat.id,
        name: normalized,
      });
      clearDraft(cat.id);
      if (result.ok) {
        onFeedback({ type: 'success', text: result.message });
      } else {
        onFeedback({ type: 'error', text: result.error });
      }
    });
  }

  function handleAddCategory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = normalizeCategoryName(newCatName);

    if (!normalized) {
      onFeedback({ type: 'error', text: 'Digite um nome para a categoria.' });
      return;
    }

    if (isDuplicateCategoryName(categories, activeType, normalized)) {
      onFeedback({ type: 'error', text: 'Essa categoria já existe.' });
      return;
    }

    startTransition(async () => {
      const result = await createCategoryAction({
        type: activeType,
        name: normalized,
      });
      if (result.ok) {
        setNewCatName('');
        onFeedback({ type: 'success', text: result.message });
      } else {
        onFeedback({ type: 'error', text: result.error });
      }
    });
  }

  function handleDeleteCategory(cat: Category) {
    if (filteredCategories.length <= 1) {
      onFeedback({
        type: 'error',
        text: 'Mantenha ao menos uma categoria cadastrada.',
      });
      return;
    }

    startTransition(async () => {
      const result = await deleteCategoryAction({ categoryId: cat.id });
      if (result.ok) {
        onFeedback({ type: 'success', text: result.message });
      } else {
        onFeedback({ type: 'error', text: result.error });
      }
    });
  }

  return (
    <section aria-label="Gestão de categorias">
      <div className="type-toggle" role="tablist" aria-label="Tipo de categoria">
        <button
          type="button"
          role="tab"
          aria-selected={activeType === 'despesa'}
          data-type="despesa"
          className={activeType === 'despesa' ? 'active' : ''}
          onClick={() => setActiveType('despesa')}
        >
          Despesa
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeType === 'receita'}
          data-type="receita"
          className={activeType === 'receita' ? 'active' : ''}
          onClick={() => setActiveType('receita')}
        >
          Receita
        </button>
      </div>

      <h2 className="section-title">
        Categorias de {activeType === 'despesa' ? 'despesa' : 'receita'}
      </h2>

      <div className="ledger-list">
        {filteredCategories.map((cat) => {
          const draft = getDraftValue(cat);
          const isDirty = normalizeCategoryName(draft) !== cat.name;

          return (
            <div key={cat.id} className="cat-row">
              <input
                type="text"
                className="cat-name-input"
                maxLength={CATEGORY_NAME_MAX_LENGTH}
                aria-label={`Nome da categoria ${cat.name}`}
                value={draft}
                onChange={(e) => handleDraftChange(cat.id, e.target.value)}
                onBlur={() => handleRename(cat)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.currentTarget.blur();
                  } else if (e.key === 'Escape') {
                    clearDraft(cat.id);
                    e.currentTarget.blur();
                  }
                }}
                disabled={isPending}
              />
              {isDirty && (
                <button
                  type="button"
                  className="cat-save-btn"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleRename(cat)}
                  disabled={isPending}
                >
                  Salvar
                </button>
              )}
              <button
                type="button"
                className="icon-del-btn"
                title={`Remover categoria ${cat.name}`}
                aria-label={`Remover categoria ${cat.name}`}
                onClick={() => handleDeleteCategory(cat)}
                disabled={isPending || filteredCategories.length <= 1}
              >
                ×
              </button>
            </div>
          );
        })}
      </div>

      <form
        className="add-inline-form"
        style={{ marginTop: 14 }}
        onSubmit={handleAddCategory}
      >
        <label htmlFor="new-cat-name" className="sr-only">
          Nova categoria
        </label>
        <input
          id="new-cat-name"
          type="text"
          maxLength={CATEGORY_NAME_MAX_LENGTH}
          placeholder="Nova categoria"
          value={newCatName}
          onChange={(e) => setNewCatName(e.target.value)}
          disabled={isPending}
        />
        <button type="submit" disabled={isPending}>
          {isPending ? 'Salvando…' : 'Adicionar'}
        </button>
      </form>

      <p className="hint-text">
        Renomear atualiza automaticamente os lançamentos já existentes com essa
        categoria. Categorias em uso não podem ser removidas.
      </p>
    </section>
  );
}
