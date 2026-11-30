import { argon2, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { PasswordHasher } from '../../application/ports/password-hasher.ts';

const derive = promisify(argon2);
const defaults = { memory: 19456, passes: 2, parallelism: 1 };
const tagLength = 32;
const phc =
  /^\$argon2id\$v=19\$m=([1-9]\d{0,4}),t=([1-4]),p=([1-4])\$([A-Za-z0-9+/]{22})\$([A-Za-z0-9+/]{43})$/;

function encode(bytes: Buffer): string {
  return bytes.toString('base64').replace(/=+$/, '');
}

const dummy = { ...defaults, nonce: Buffer.alloc(16), expected: Buffer.alloc(tagLength) };

function parseHash(encoded: string) {
  if (typeof encoded !== 'string' || encoded.length > 100) return undefined;
  const match = phc.exec(encoded);
  if (!match) return undefined;
  const [, m, t, p, salt, tag] = match;
  if (!salt || !tag) return undefined;
  const memory = Number(m);
  const parallelism = Number(p);
  if (memory < 8 * parallelism || memory > 65_536) return undefined;

  const nonce = Buffer.from(salt, 'base64');
  const expected = Buffer.from(tag, 'base64');
  if (encode(nonce) !== salt || encode(expected) !== tag) return undefined;
  return { memory, passes: Number(t), parallelism, nonce, expected };
}

export class Argon2PasswordHasher implements PasswordHasher {
  async hash(password: string): Promise<string> {
    const nonce = randomBytes(16);
    const hash = await derive('argon2id', { ...defaults, message: password, nonce, tagLength });
    const { memory, passes, parallelism } = defaults;
    return `$argon2id$v=19$m=${String(memory)},t=${String(passes)},p=${String(parallelism)}$${encode(nonce)}$${encode(hash)}`;
  }

  async verify(password: string, encoded: string): Promise<boolean> {
    const parsed = parseHash(encoded);
    const { expected, ...parameters } = parsed ?? dummy;
    try {
      const actual = await derive('argon2id', { ...parameters, message: password, tagLength });
      return timingSafeEqual(actual, expected) && parsed !== undefined;
    } catch {
      return false;
    }
  }
}
