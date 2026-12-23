import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  decryptSecret,
  encryptSecret,
  parseEncryptionKey,
} from './token-cipher';

describe('infra/drive/token-cipher', () => {
  const hexKey = randomBytes(32).toString('hex');
  const base64Key = randomBytes(32).toString('base64');

  it('criptografa e descriptografa com chave hex e base64', () => {
    const token = '1//0gRefreshTokenExemplo-1234567890';
    const cipherHex = encryptSecret(token, hexKey);
    expect(cipherHex.startsWith('v1:')).toBe(true);
    expect(cipherHex).not.toContain(token);
    expect(decryptSecret(cipherHex, hexKey)).toBe(token);

    const cipherB64 = encryptSecret(token, base64Key);
    expect(decryptSecret(cipherB64, base64Key)).toBe(token);
  });

  it('gera IV único a cada criptografia do mesmo texto', () => {
    const a = encryptSecret('mesmo-segredo', hexKey);
    const b = encryptSecret('mesmo-segredo', hexKey);
    expect(a).not.toBe(b);
    expect(decryptSecret(a, hexKey)).toBe('mesmo-segredo');
    expect(decryptSecret(b, hexKey)).toBe('mesmo-segredo');
  });

  it('rejeita chave incorreta, payload adulterado ou formato inválido', () => {
    const encrypted = encryptSecret('segredo', hexKey);
    const otherKey = randomBytes(32).toString('hex');

    const parts = encrypted.split(':');
    const tamperedBytes = Buffer.from(parts[3]!, 'base64');
    tamperedBytes[0] = (tamperedBytes[0]! ^ 0xff) & 0xff;
    const tampered = [
      parts[0],
      parts[1],
      parts[2],
      tamperedBytes.toString('base64'),
    ].join(':');

    expect(() => decryptSecret(encrypted, otherKey)).toThrow();
    expect(() => decryptSecret(tampered, hexKey)).toThrow();
    expect(() => decryptSecret('v2:a:b:c', hexKey)).toThrow();
    expect(() => parseEncryptionKey('chave-curta')).toThrow();
    expect(() => encryptSecret('', hexKey)).toThrow();
  });
});
