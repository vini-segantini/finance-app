import { z } from 'zod';

export const CARD_NAME_MAX_LENGTH = 60;

export interface Card {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Normaliza o nome de um cartão removendo espaços nas pontas e colapsando espaços múltiplos.
 */
export function normalizeCardName(rawName: string): string {
  return rawName.trim().replace(/\s+/g, ' ');
}

export const cardNameSchema = z
  .string()
  .transform(normalizeCardName)
  .pipe(
    z
      .string()
      .min(1, 'Digite um nome para o cartão.')
      .max(
        CARD_NAME_MAX_LENGTH,
        `O nome do cartão deve ter no máximo ${CARD_NAME_MAX_LENGTH} caracteres.`,
      ),
  );

export const createCardInputSchema = z.object({
  name: cardNameSchema,
});

export const deleteCardInputSchema = z.object({
  cardId: z.string().uuid('Cartão inválido.'),
  confirmationName: z
    .string()
    .transform(normalizeCardName)
    .pipe(z.string().min(1, 'Digite o nome do cartão para confirmar.')),
});

export type CreateCardInput = z.infer<typeof createCardInputSchema>;
export type DeleteCardInput = z.infer<typeof deleteCardInputSchema>;

/**
 * Verifica se já existe cartão com o mesmo nome (case-insensitive) na lista do usuário.
 */
export function isDuplicateCardName(
  cards: readonly Pick<Card, 'id' | 'name'>[],
  candidateName: string,
  excludeCardId?: string,
): boolean {
  const target = normalizeCardName(candidateName).toLowerCase();
  if (target.length === 0) {
    return false;
  }

  return cards.some(
    (card) =>
      card.id !== excludeCardId &&
      normalizeCardName(card.name).toLowerCase() === target,
  );
}

/**
 * Valida se o texto digitado no modal de confirmação corresponde exatamente
 * ao nome do cartão (ignorando espaços excedentes nas pontas).
 */
export function doesDeleteConfirmationMatch(
  cardName: string,
  typedConfirmation: string,
): boolean {
  const expected = normalizeCardName(cardName);
  const actual = normalizeCardName(typedConfirmation);
  return expected.length > 0 && expected === actual;
}
