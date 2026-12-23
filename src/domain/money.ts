export type Cents = bigint;

/**
 * Converte uma string monetária em BRL (ex.: "1.234,56", "R$ 50,00", "100", "-12,30")
 * para centavos em `bigint`, sem usar aritmética de ponto flutuante.
 */
export function parseBrlToCents(rawInput: string): Cents {
  const cleaned = rawInput
    .trim()
    .replace(/^R\$\s*/i, '')
    .replace(/\s+/g, '');

  if (cleaned.length === 0) {
    throw new Error('Valor monetário vazio.');
  }

  let sign = 1n;
  let unsigned = cleaned;

  if (unsigned.startsWith('-')) {
    sign = -1n;
    unsigned = unsigned.slice(1);
  } else if (unsigned.startsWith('+')) {
    unsigned = unsigned.slice(1);
  }

  if (unsigned.length === 0) {
    throw new Error('Valor monetário inválido.');
  }

  // Aceita formato brasileiro com vírgula decimal (ex: 1.234,56 ou 1234,56)
  // ou formato simples com ponto decimal único e até 2 casas (ex: 1234.56)
  let integerPart: string;
  let decimalPart = '00';

  if (unsigned.includes(',')) {
    const parts = unsigned.split(',');
    if (parts.length !== 2) {
      throw new Error('Valor monetário inválido: múltiplas vírgulas.');
    }
    const [intRaw, decRaw] = parts;
    if (!intRaw || !/^\d{1,3}(\.\d{3})*$|^\d+$/.test(intRaw)) {
      throw new Error('Parte inteira inválida.');
    }
    if (!decRaw || !/^\d{1,2}$/.test(decRaw)) {
      throw new Error('Parte decimal deve ter 1 ou 2 dígitos.');
    }
    integerPart = intRaw.replace(/\./g, '');
    decimalPart = decRaw.padEnd(2, '0');
  } else if (/^\d+\.\d{1,2}$/.test(unsigned)) {
    const parts = unsigned.split('.');
    integerPart = parts[0] ?? '0';
    decimalPart = (parts[1] ?? '').padEnd(2, '0');
  } else if (/^\d{1,3}(\.\d{3})*$|^\d+$/.test(unsigned)) {
    integerPart = unsigned.replace(/\./g, '');
  } else {
    throw new Error('Formato monetário inválido.');
  }

  const cents = BigInt(integerPart) * 100n + BigInt(decimalPart);
  return cents === 0n ? 0n : sign * cents;
}

/**
 * Formata um valor em centavos (`bigint`) para exibição em Reais (ex.: "R$ 1.234,56").
 */
export function formatCentsToBrl(cents: Cents): string {
  const isNegative = cents < 0n;
  const absCents = isNegative ? -cents : cents;
  const integerPart = absCents / 100n;
  const decimalPart = (absCents % 100n).toString().padStart(2, '0');
  const formattedInteger = integerPart
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  const prefix = isNegative ? '-R$ ' : 'R$ ';
  return `${prefix}${formattedInteger},${decimalPart}`;
}

/**
 * Garante que um valor em centavos seja estritamente positivo (> 0).
 */
export function assertPositiveCents(cents: Cents): Cents {
  if (cents <= 0n) {
    throw new Error('O valor deve ser maior que zero.');
  }
  return cents;
}

/**
 * Formata centavos (`bigint`) para preenchimento de campo de edição em BRL (ex.: 12345n -> "123,45").
 */
export function formatCentsToInputValue(cents: Cents): string {
  const absCents = cents < 0n ? -cents : cents;
  const integerPart = absCents / 100n;
  const decimalPart = (absCents % 100n).toString().padStart(2, '0');
  const sign = cents < 0n ? '-' : '';
  return `${sign}${integerPart.toString()},${decimalPart}`;
}

/**
 * Divide um valor total em centavos em `count` parcelas (1 a 48),
 * somando eventuais centavos de resto na 1ª parcela (padrão de faturas no Brasil).
 */
export function splitIntoInstallments(totalCents: Cents, count: number): Cents[] {
  assertPositiveCents(totalCents);
  if (!Number.isInteger(count) || count < 1 || count > 48) {
    throw new Error('O número de parcelas deve ser um inteiro entre 1 e 48.');
  }

  const countBig = BigInt(count);
  if (totalCents < countBig) {
    throw new Error('O valor total deve ser de pelo menos R$ 0,01 por parcela.');
  }

  const base = totalCents / countBig;
  const remainder = totalCents % countBig;

  const result: Cents[] = [];
  for (let i = 0; i < count; i += 1) {
    result.push(i === 0 ? base + remainder : base);
  }
  return result;
}

/**
 * Gera texto legível de prévia das parcelas (ex.: "1ª de R$ 33,34 + 2x de R$ 33,33").
 */
export function formatInstallmentPreview(totalCents: Cents, count: number): string {
  const parts = splitIntoInstallments(totalCents, count);
  if (parts.length === 1) {
    return `À vista: ${formatCentsToBrl(parts[0]!)}`;
  }

  const first = parts[0]!;
  const rest = parts[1]!;
  if (first === rest) {
    return `${count}x de ${formatCentsToBrl(first)}`;
  }

  const remainingCount = count - 1;
  return `1ª de ${formatCentsToBrl(first)} + ${remainingCount}x de ${formatCentsToBrl(rest)}`;
}
