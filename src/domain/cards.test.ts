import { describe, expect, it } from 'vitest';
import {
  CARD_NAME_MAX_LENGTH,
  createCardInputSchema,
  deleteCardInputSchema,
  doesDeleteConfirmationMatch,
  isDuplicateCardName,
  normalizeCardName,
} from './cards';

describe('domain/cards', () => {
  describe('normalizeCardName', () => {
    it('remove espaços extras nas pontas e no meio', () => {
      expect(normalizeCardName('  Nubank   Ultravioleta  ')).toBe(
        'Nubank Ultravioleta',
      );
    });
  });

  describe('createCardInputSchema', () => {
    it('aceita nome válido e normaliza espaços', () => {
      const parsed = createCardInputSchema.parse({ name: '  Inter  Black ' });
      expect(parsed.name).toBe('Inter Black');
    });

    it('rejeita nome vazio ou só espaços', () => {
      const result = createCardInputSchema.safeParse({ name: '   ' });
      expect(result.success).toBe(false);
    });

    it('rejeita nome maior que o limite', () => {
      const result = createCardInputSchema.safeParse({
        name: 'a'.repeat(CARD_NAME_MAX_LENGTH + 1),
      });
      expect(result.success).toBe(false);
    });
  });

  describe('deleteCardInputSchema', () => {
    it('aceita UUID válido e confirmação preenchida', () => {
      const result = deleteCardInputSchema.safeParse({
        cardId: '11111111-1111-4111-8111-111111111111',
        confirmationName: '  Nubank  ',
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.confirmationName).toBe('Nubank');
      }
    });

    it('rejeita UUID inválido', () => {
      const result = deleteCardInputSchema.safeParse({
        cardId: 'nao-e-uuid',
        confirmationName: 'Nubank',
      });
      expect(result.success).toBe(false);
    });
  });

  describe('isDuplicateCardName', () => {
    const cards = [
      { id: '1', name: 'Nubank' },
      { id: '2', name: 'Itaú Personnalité' },
    ];

    it('detecta duplicidade ignorando maiúsculas e espaços', () => {
      expect(isDuplicateCardName(cards, '  nubank  ')).toBe(true);
      expect(isDuplicateCardName(cards, 'Bradesco')).toBe(false);
    });

    it('permite ignorar o próprio cartão via excludeCardId', () => {
      expect(isDuplicateCardName(cards, 'Nubank', '1')).toBe(false);
      expect(isDuplicateCardName(cards, 'Nubank', '2')).toBe(true);
    });

    it('retorna false para nome vazio', () => {
      expect(isDuplicateCardName(cards, '   ')).toBe(false);
    });
  });

  describe('doesDeleteConfirmationMatch', () => {
    it('exige correspondência exata do nome (após normalizar espaços)', () => {
      expect(doesDeleteConfirmationMatch('Nubank', '  Nubank ')).toBe(true);
      expect(doesDeleteConfirmationMatch('Nubank', 'nubank')).toBe(false);
      expect(doesDeleteConfirmationMatch('Nubank', '')).toBe(false);
    });
  });
});
