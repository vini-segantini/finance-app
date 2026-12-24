import { describe, expect, it } from 'vitest';
import type { Card } from './cards';
import type { Category } from './categories';
import {
  CSV_HEADERS,
  CSV_LINE_ENDING,
  UTF8_BOM,
  buildCsvFilename,
  buildTransactionsCsv,
  escapeCsvCell,
  formatIsoDateToBr,
  formatSignedCentsForCsv,
  sanitizeCsvFormula,
  selectTransactionsForCsv,
} from './csv';
import type { Transaction } from './transactions';

function makeCategory(overrides: Partial<Category> = {}): Category {
  return {
    id: 'cat-1',
    type: 'despesa',
    name: 'Alimentação',
    sortOrder: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeCard(overrides: Partial<Card> = {}): Card {
  return {
    id: 'card-1',
    name: 'Nubank',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeTransaction(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: 'txn-1',
    type: 'despesa',
    description: 'Almoço',
    amountCents: 4550n,
    date: '2026-12-15',
    categoryId: 'cat-1',
    method: 'debito',
    cardId: null,
    installmentGroupId: null,
    installmentIndex: 1,
    installmentTotal: 1,
    createdAt: '2026-12-15T12:00:00.000Z',
    updatedAt: '2026-12-15T12:00:00.000Z',
    ...overrides,
  };
}

describe('csv domain', () => {
  describe('formatIsoDateToBr', () => {
    it('formata data ISO válida para DD/MM/YYYY', () => {
      expect(formatIsoDateToBr('2026-12-05')).toBe('05/12/2026');
    });

    it('rejeita data inválida', () => {
      expect(() => formatIsoDateToBr('2026-02-30')).toThrow(
        'Data inválida para exportação CSV.',
      );
    });
  });

  describe('formatSignedCentsForCsv', () => {
    it('formata despesas com sinal negativo e receitas sem sinal sem usar float', () => {
      expect(formatSignedCentsForCsv('despesa', 4550n)).toBe('-45,50');
      expect(formatSignedCentsForCsv('receita', 100000n)).toBe('1000,00');
      expect(formatSignedCentsForCsv('despesa', 5n)).toBe('-0,05');
      expect(formatSignedCentsForCsv('despesa', 0n)).toBe('0,00');
    });

    it('preserva precisão exata para valores bigint muito grandes', () => {
      expect(formatSignedCentsForCsv('receita', 987654321098765432199n)).toBe(
        '9876543210987654321,99',
      );
      expect(formatSignedCentsForCsv('despesa', 987654321098765432101n)).toBe(
        '-9876543210987654321,01',
      );
    });
  });

  describe('sanitizeCsvFormula', () => {
    it('neutraliza prefixos perigosos de formula injection', () => {
      expect(sanitizeCsvFormula('=SUM(A1:A10)')).toBe("'=SUM(A1:A10)");
      expect(sanitizeCsvFormula('+1+1')).toBe("'+1+1");
      expect(sanitizeCsvFormula('-cmd|calc')).toBe("'-cmd|calc");
      expect(sanitizeCsvFormula('@SUM(1,2)')).toBe("'@SUM(1,2)");
      expect(sanitizeCsvFormula('\t=1+1')).toBe("'\t=1+1");
      expect(sanitizeCsvFormula('\r=1+1')).toBe("'\r=1+1");
      expect(sanitizeCsvFormula('  =HYPERLINK("http://evil")')).toBe(
        `'  =HYPERLINK("http://evil")`,
      );
    });

    it('mantém textos comuns intactos', () => {
      expect(sanitizeCsvFormula('')).toBe('');
      expect(sanitizeCsvFormula('Mercado Central')).toBe('Mercado Central');
      expect(sanitizeCsvFormula('A+B = C')).toBe('A+B = C');
    });
  });

  describe('escapeCsvCell', () => {
    it('aplica escape RFC 4180 para delimitador, aspas e quebras de linha', () => {
      expect(escapeCsvCell('simples', ';')).toBe('simples');
      expect(escapeCsvCell('item;com;ponto', ';')).toBe('"item;com;ponto"');
      expect(escapeCsvCell('café "especial"', ';')).toBe('"café ""especial"""');
      expect(escapeCsvCell('linha 1\nlinha 2', ';')).toBe('"linha 1\nlinha 2"');
      expect(escapeCsvCell('12,50', ',')).toBe('"12,50"');
    });
  });

  describe('selectTransactionsForCsv e buildCsvFilename', () => {
    const txns = [
      makeTransaction({ id: 't-nov', date: '2026-11-20' }),
      makeTransaction({ id: 't-dez-1', date: '2026-12-01' }),
      makeTransaction({ id: 't-dez-2', date: '2026-12-20' }),
    ];

    it('filtra pelo mês selecionado e ordena do mais recente para o mais antigo', () => {
      const selected = selectTransactionsForCsv(txns, 'month', '2026-12');
      expect(selected.map((t) => t.id)).toEqual(['t-dez-2', 't-dez-1']);
    });

    it('retorna todos ordenados quando escopo é all', () => {
      const selected = selectTransactionsForCsv(txns, 'all');
      expect(selected.map((t) => t.id)).toEqual(['t-dez-2', 't-dez-1', 't-nov']);
    });

    it('valida monthKey quando escopo é month', () => {
      expect(() => selectTransactionsForCsv(txns, 'month', '2026-13')).toThrow(
        'Mês inválido para exportação CSV.',
      );
      expect(() => buildCsvFilename('month', '')).toThrow(
        'Mês inválido para nome do arquivo CSV.',
      );
    });

    it('gera nomes de arquivo padronizados', () => {
      expect(buildCsvFilename('month', '2026-12')).toBe(
        'livro-caixa-2026-12.csv',
      );
      expect(buildCsvFilename('all')).toBe('livro-caixa-completo.csv');
    });
  });

  describe('buildTransactionsCsv', () => {
    const categoriesById = new Map<string, Category>([
      ['cat-food', makeCategory({ id: 'cat-food', name: 'Alimentação' })],
      [
        'cat-salary',
        makeCategory({ id: 'cat-salary', type: 'receita', name: 'Salário' }),
      ],
      ['cat-formula', makeCategory({ id: 'cat-formula', name: '+Extra' })],
    ]);

    const cardsById = new Map<string, Card>([
      ['card-nu', makeCard({ id: 'card-nu', name: 'Nubank; "Black"' })],
    ]);

    it('gera CSV com BOM UTF-8, CRLF, separador ; e colunas esperadas', () => {
      const transactions: Transaction[] = [
        makeTransaction({
          id: 't-1',
          type: 'receita',
          description: 'Salário Dezembro',
          amountCents: 500000n,
          date: '2026-12-05',
          categoryId: 'cat-salary',
          method: null,
          cardId: null,
        }),
        makeTransaction({
          id: 't-2',
          type: 'despesa',
          description: 'Fone Bluetooth',
          amountCents: 3334n,
          date: '2026-12-10',
          categoryId: 'cat-food',
          method: 'cartao',
          cardId: 'card-nu',
          installmentGroupId: 'grp-1',
          installmentIndex: 1,
          installmentTotal: 3,
        }),
        makeTransaction({
          id: 't-3',
          type: 'despesa',
          description: 'Café',
          amountCents: 1200n,
          date: '2026-12-08',
          categoryId: 'cat-inexistente',
          method: 'cartao',
          cardId: null,
        }),
        makeTransaction({
          id: 't-4',
          type: 'despesa',
          description: 'Feira',
          amountCents: 5000n,
          date: '2026-12-07',
          categoryId: 'cat-food',
          method: 'dinheiro',
          cardId: null,
        }),
      ];

      const csv = buildTransactionsCsv(transactions, categoriesById, cardsById);

      expect(csv.startsWith(UTF8_BOM)).toBe(true);
      const lines = csv.slice(1).split(CSV_LINE_ENDING);
      expect(lines).toHaveLength(5);
      expect(lines[0]).toBe(CSV_HEADERS.join(';'));
      expect(lines[1]).toBe(
        '10/12/2026;Despesa;Fone Bluetooth;Alimentação;Cartão de crédito;"Nubank; ""Black""";1/3;-33,34',
      );
      expect(lines[2]).toBe(
        '08/12/2026;Despesa;Café;Sem categoria;Cartão de crédito;Cartão removido;;-12,00',
      );
      expect(lines[3]).toBe(
        '07/12/2026;Despesa;Feira;Alimentação;Dinheiro;;;-50,00',
      );
      expect(lines[4]).toBe(
        '05/12/2026;Receita;Salário Dezembro;Salário;;;;5000,00',
      );
    });

    it('protege campos textuais contra formula injection sem corromper o sinal negativo do valor', () => {
      const transactions: Transaction[] = [
        makeTransaction({
          id: 't-inj',
          type: 'despesa',
          description: '=cmd|\' /C calc\'!A0',
          amountCents: 9990n,
          date: '2026-12-20',
          categoryId: 'cat-formula',
          method: 'debito',
        }),
      ];

      const csv = buildTransactionsCsv(transactions, categoriesById, cardsById, {
        includeBom: false,
      });

      expect(csv.startsWith(UTF8_BOM)).toBe(false);
      const lines = csv.split(CSV_LINE_ENDING);
      expect(lines[1]).toBe(
        `20/12/2026;Despesa;'=cmd|' /C calc'!A0;'+Extra;Débito;;;-99,90`,
      );
    });

    it('suporta delimitador vírgula escapando valores decimais PT-BR corretamente', () => {
      const transactions: Transaction[] = [
        makeTransaction({
          id: 't-comma',
          type: 'despesa',
          description: 'Padaria, Centro',
          amountCents: 1850n,
          date: '2026-12-12',
          categoryId: 'cat-food',
          method: 'debito',
        }),
      ];

      const csv = buildTransactionsCsv(transactions, categoriesById, cardsById, {
        delimiter: ',',
        includeBom: false,
      });

      const lines = csv.split(CSV_LINE_ENDING);
      expect(lines[0]).toBe(CSV_HEADERS.join(','));
      expect(lines[1]).toBe(
        '12/12/2026,Despesa,"Padaria, Centro",Alimentação,Débito,,,"-18,50"',
      );
    });

    it('retorna apenas o cabeçalho com BOM quando não há lançamentos', () => {
      const csv = buildTransactionsCsv([], categoriesById, cardsById);
      expect(csv).toBe(`${UTF8_BOM}${CSV_HEADERS.join(';')}`);
    });
  });
});
