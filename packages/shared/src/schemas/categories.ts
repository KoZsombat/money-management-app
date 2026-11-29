import { z } from 'zod';
import { categoryKindSchema } from './enums.js';
import { localRecordSchema, serverRecordSchema } from './records.js';

const categoryFields = {
  /** Stable machine key for built-in categories, e.g. `food`. */
  key: z.string().trim().min(1),
  /** User-facing text; built-ins are translated from `key`. */
  name: z.string().trim().min(1),
  kind: categoryKindSchema.default('expense'),
  icon: z.string().nullable(),
  color: z.string().nullable(),
  sortOrder: z.number().int().default(0),
  isArchived: z.boolean().default(false),
};

export const localCategorySchema = localRecordSchema.extend(categoryFields);
export const categorySchema = serverRecordSchema.extend(categoryFields);
export const categoryInputSchema = z.object(categoryFields);

export type LocalCategory = z.infer<typeof localCategorySchema>;
export type Category = z.infer<typeof categorySchema>;
export type CategoryInput = z.infer<typeof categoryInputSchema>;
