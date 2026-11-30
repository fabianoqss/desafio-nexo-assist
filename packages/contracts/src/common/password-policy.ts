import { z } from 'zod';
import { boundedText } from './bounded-text.ts';

export const StrongPasswordSchema = boundedText(200, z.string().min(12, 'PASSWORD_TOO_SHORT'))
  .regex(/\p{Lu}/u, 'PASSWORD_MISSING_UPPERCASE')
  .regex(/\p{Ll}/u, 'PASSWORD_MISSING_LOWERCASE')
  .regex(/\p{N}/u, 'PASSWORD_MISSING_DIGIT')
  .regex(/[^\p{L}\p{N}\s]/u, 'PASSWORD_MISSING_SPECIAL');
