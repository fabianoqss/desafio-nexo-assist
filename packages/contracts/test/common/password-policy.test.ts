import { describe, expect, it } from 'vitest';
import { StrongPasswordSchema } from '../../src/index.ts';

describe('StrongPasswordSchema', () => {
  it.each(['Abcdefghij1!', 'Áááááááááá١!', ' Abcdefghij1! '])(
    'preserva uma senha válida',
    (password) => {
      expect(StrongPasswordSchema.parse(password)).toBe(password);
    },
  );

  it.each([
    ['Abcdefghi1!', 'PASSWORD_TOO_SHORT'],
    ['Aa1!😀😀😀😀', 'PASSWORD_TOO_SHORT'],
    ['abcdefghij1!', 'PASSWORD_MISSING_UPPERCASE'],
    ['ABCDEFGHIJ1!', 'PASSWORD_MISSING_LOWERCASE'],
    ['Abcdefghijk!', 'PASSWORD_MISSING_DIGIT'],
    ['Abcde fghij1', 'PASSWORD_MISSING_SPECIAL'],
  ])('identifica a regra violada', (password, code) => {
    expect(
      StrongPasswordSchema.safeParse(password).error?.issues.map(({ message }) => message),
    ).toEqual([code]);
  });

  it('relata as cinco regras para uma senha vazia', () => {
    expect(StrongPasswordSchema.safeParse('').error?.issues).toHaveLength(5);
  });

  it('lista as violações juntas', () => {
    expect(
      StrongPasswordSchema.safeParse('abc').error?.issues.map(({ message }) => message),
    ).toEqual([
      'PASSWORD_TOO_SHORT',
      'PASSWORD_MISSING_UPPERCASE',
      'PASSWORD_MISSING_DIGIT',
      'PASSWORD_MISSING_SPECIAL',
    ]);
  });

  it.each(['Abcdefghij1!'.padEnd(201), 'Abcdefghij1!\u0000'])(
    'aplica os limites de texto',
    (password) => {
      expect(StrongPasswordSchema.safeParse(password).success).toBe(false);
    },
  );
});
