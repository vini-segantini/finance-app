import type { Card } from './cards';
import type { Category } from './categories';
import { isValidIsoDate, isValidMonthKey, monthKeyFromDate } from './dates';
import type { Cents } from './money';
import {
  type Transaction,
  type TransactionType,
  sortTransactionsDesc,
} from './transactions';

export const UTF8_BOM = '\uFEFF';
export const CSV_LINE_ENDING = '\r\n';

export type CsvDelimiter = ';' | ',';
export type CsvExportScope = 'month' | 'all';

export const CSV_HEADERS = [
  'Data',
  'Tipo',
  'Descrição',
  'Categoria',
  'Forma de pagamento',
  'Cartão',
  'Parcela',
  'Valor (R$)',
] as const;

export interface BuildTransactionsCsvOptions {
  delimiter?: CsvDelimiter;
  includeBom?: boolean;
}

const FORMULA_INJECTION_RE = /^[\t\r]|^\s*[=+\-@]/;

/**
 * Converte data civil ISO (`YYYY-MM-DD`) para formato brasileiro (`DD/MM/YYYY`).
 */
export function formatIsoDateToBr(dateIso: string): string {
  if (!isValidIsoDate(dateIso)) {
    throw new Error('Data inválida para exportação CSV.');
  }
  const [year, month, day] = dateIso.split('-');
  return `${day}/${month}/${year}`;
}

/**
 * Formata valor em centavos (`bigint`) com sinal (`-` para despesa, positivo para receita)
 * e vírgula decimal PT-BR, sem aritmética de ponto flutuante e sem prefixo `R$`,
 * permitindo soma direta no Excel e Google Sheets.
 */
export function formatSignedCentsForCsv(
  type: TransactionType,
  amountCents: Cents,
): string {
  const absCents = amountCents < 0n ? -amountCents : amountCents;
  const integerPart = absCents / 100n;
  const decimalPart = (absCents % 100n).toString().padStart(2, '0');
  const sign = type === 'despesa' && absCents > 0n ? '-' : '';
  return `${sign}${integerPart.toString()},${decimalPart}`;
}

/**
 * Neutraliza potenciais fórmulas de planilha (CSV Formula Injection / DDE)
 * prefixando `'` em células textuais que começam com `=`, `+`, `-`, `@`, `\t` ou `\r`
 * (inclusive após espaços em branco iniciais).
 */
export function sanitizeCsvFormula(value: string): string {
  if (value.length === 0) return value;
  if (FORMULA_INJECTION_RE.test(value)) {
    return `'${value}`;
  }
  return value;
}

/**
 * Aplica escape RFC 4180: envolve o campo em aspas duplas e duplica aspas internas
 * quando contém separador, aspas duplas ou quebras de linha.
 */
export function escapeCsvCell(
  value: string,
  delimiter: CsvDelimiter = ';',
): string {
  const needsQuotes =
    value.includes(delimiter) ||
    value.includes('"') ||
    value.includes('\r') ||
    value.includes('\n');

  if (!needsQuotes) {
    return value;
  }

  return `"${value.replace(/"/g, '""')}"`;
}

export function formatCsvTextCell(
  value: string,
  delimiter: CsvDelimiter = ';',
): string {
  return escapeCsvCell(sanitizeCsvFormula(value), delimiter);
}

/**
 * Seleciona e ordena lançamentos para exportação conforme o escopo escolhido.
 */
export function selectTransactionsForCsv(
  transactions: Transaction[],
  scope: CsvExportScope,
  selectedMonthKey?: string,
): Transaction[] {
  if (scope === 'month') {
    if (!selectedMonthKey || !isValidMonthKey(selectedMonthKey)) {
      throw new Error('Mês inválido para exportação CSV.');
    }
    const filtered = transactions.filter(
      (t) => monthKeyFromDate(t.date) === selectedMonthKey,
    );
    return sortTransactionsDesc(filtered);
  }

  return sortTransactionsDesc(transactions);
}

/**
 * Gera o nome de arquivo `.csv` padronizado conforme o escopo.
 */
export function buildCsvFilename(
  scope: CsvExportScope,
  selectedMonthKey?: string,
): string {
  if (scope === 'month') {
    if (!selectedMonthKey || !isValidMonthKey(selectedMonthKey)) {
      throw new Error('Mês inválido para nome do arquivo CSV.');
    }
    return `livro-caixa-${selectedMonthKey}.csv`;
  }
  return 'livro-caixa-completo.csv';
}

function formatPaymentMethodLabel(transaction: Transaction): string {
  if (transaction.type === 'receita') {
    return '';
  }
  if (transaction.method === 'dinheiro') {
    return 'Dinheiro';
  }
  if (transaction.method === 'debito') {
    return 'Débito';
  }
  if (transaction.method === 'cartao') {
    return 'Cartão de crédito';
  }
  return '';
}

function formatCardLabel(
  transaction: Transaction,
  cardsById: ReadonlyMap<string, Card>,
): string {
  if (transaction.type !== 'despesa' || transaction.method !== 'cartao') {
    return '';
  }
  if (!transaction.cardId) {
    return 'Cartão removido';
  }
  return cardsById.get(transaction.cardId)?.name ?? 'Cartão removido';
}

/**
 * Gera o conteúdo CSV completo (com BOM UTF-8 por padrão, CRLF, escape RFC 4180
 * e proteção contra CSV Formula Injection) a partir dos lançamentos fornecidos.
 */
export function buildTransactionsCsv(
  transactions: Transaction[],
  categoriesById: ReadonlyMap<string, Category>,
  cardsById: ReadonlyMap<string, Card>,
  options: BuildTransactionsCsvOptions = {},
): string {
  const delimiter: CsvDelimiter = options.delimiter ?? ';';
  const includeBom = options.includeBom ?? true;

  const ordered = sortTransactionsDesc(transactions);
  const headerLine = CSV_HEADERS.map((h) => escapeCsvCell(h, delimiter)).join(
    delimiter,
  );

  const lines: string[] = [headerLine];

  for (const txn of ordered) {
    const categoryName =
      categoriesById.get(txn.categoryId)?.name ?? 'Sem categoria';
    const methodLabel = formatPaymentMethodLabel(txn);
    const cardLabel = formatCardLabel(txn, cardsById);
    const installmentLabel =
      txn.installmentTotal > 1
        ? `${txn.installmentIndex}/${txn.installmentTotal}`
        : '';
    const signedAmount = formatSignedCentsForCsv(txn.type, txn.amountCents);

    const row = [
      escapeCsvCell(formatIsoDateToBr(txn.date), delimiter),
      escapeCsvCell(txn.type === 'despesa' ? 'Despesa' : 'Receita', delimiter),
      formatCsvTextCell(txn.description, delimiter),
      formatCsvTextCell(categoryName, delimiter),
      formatCsvTextCell(methodLabel, delimiter),
      formatCsvTextCell(cardLabel, delimiter),
      escapeCsvCell(installmentLabel, delimiter),
      escapeCsvCell(signedAmount, delimiter),
    ].join(delimiter);

    lines.push(row);
  }

  const content = lines.join(CSV_LINE_ENDING);
  return includeBom ? `${UTF8_BOM}${content}` : content;
}
