import { z } from 'zod';

export function boundedText(maxLength: number, text = z.string().trim().min(1)) {
  return text
    .max(maxLength)
    .refine((value) => !value.includes('\u0000'), 'O texto não pode conter U+0000');
}
