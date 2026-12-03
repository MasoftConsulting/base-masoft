import { z } from 'zod';

export const SolutionBody = z.object({
  symptom: z.string().trim().min(3, 'Le symptôme doit faire au moins 3 caractères'),
  category: z.string().trim().min(1).default('Divers'),
  keywords: z.array(z.string().trim().min(1)).default([]),
  steps: z.array(z.string().trim().min(1)).min(1, 'Au moins une étape est requise'),
  documentIds: z.array(z.string().uuid()).default([]),
});

export type SolutionInput = z.infer<typeof SolutionBody>;
