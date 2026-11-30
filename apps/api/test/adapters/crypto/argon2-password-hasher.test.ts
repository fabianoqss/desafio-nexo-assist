import { argon2 } from 'node:crypto';
import { promisify } from 'node:util';
import { describe, expect, it, vi } from 'vitest';
import { Argon2PasswordHasher } from '../../../src/adapters/crypto/argon2-password-hasher.ts';

vi.mock(import('node:crypto'), async (importOriginal) => {
  const crypto = await importOriginal();
  return { ...crypto, argon2: vi.fn(crypto.argon2) };
});

const hasher = new Argon2PasswordHasher();
const password = 'Senha de teste 123!';

describe('Argon2PasswordHasher', () => {
  it('gera PHC com salt novo e autentica somente a senha original', async () => {
    const first = await hasher.hash(password);
    const second = await hasher.hash(password);
    expect(first).toMatch(
      /^\$argon2id\$v=19\$m=19456,t=2,p=1\$[A-Za-z0-9+/]{22}\$[A-Za-z0-9+/]{43}$/,
    );
    expect(first.split('$')[4]).not.toBe(second.split('$')[4]);
    expect(await hasher.verify(password, first)).toBe(true);
    expect(await hasher.verify('incorreta', first)).toBe(false);
  });

  it('lê o custo do PHC e rejeita registros inválidos', async () => {
    const nonce = Buffer.alloc(16);
    const tag = await promisify(argon2)('argon2id', {
      message: password,
      nonce,
      memory: 8192,
      passes: 3,
      parallelism: 2,
      tagLength: 32,
    });
    const encoded =
      '$argon2id$v=19$m=8192,t=3,p=2$' +
      nonce.toString('base64').replace(/=+$/, '') +
      '$' +
      tag.toString('base64').replace(/=+$/, '');
    expect(await hasher.verify(password, encoded)).toBe(true);
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    const last = encoded.charAt(encoded.length - 1);
    const nonCanonical = encoded.slice(0, -1) + alphabet.charAt(alphabet.indexOf(last) + 1);
    for (const malformed of [
      '',
      encoded.replace('argon2id', 'argon2i'),
      encoded.replace('v=19', 'v=16'),
      encoded + '=',
      encoded.slice(0, -1),
      encoded.replace('8192', '999999999'),
      encoded.replace('8192', '65537'),
      nonCanonical,
      encoded.replace('t=3', 't=9999'),
      encoded.replace('p=2', 'p=9999'),
      encoded.replace('8192', '1'),
      encoded.replace('8192', '08192'),
      encoded.replace('AAAA$', 'AAAB$'),
    ]) {
      vi.mocked(argon2).mockClear();
      expect(await hasher.verify(password, malformed)).toBe(false);
      expect(argon2).toHaveBeenCalledTimes(1);
      expect(vi.mocked(argon2).mock.calls[0]?.slice(0, 2)).toMatchObject([
        'argon2id',
        { message: password, memory: 19456, passes: 2, parallelism: 1, tagLength: 32 },
      ]);
    }
  });
});
