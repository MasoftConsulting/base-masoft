import { z } from 'zod';
import { requireUser } from '@/lib/supabase/server';
import { handler, bad } from '@/lib/api';

const Body = z
  .object({
    documentId: z.string().uuid().optional(),
    solutionId: z.string().uuid().optional(),
    actif: z.boolean(),
  })
  .refine((b) => !!b.documentId !== !!b.solutionId, 'Un document ou une solution');

/** Ajoute ou retire un favori de l'utilisateur connecté (ouvert à tous, membres compris). */
export const POST = handler(async (req: Request) => {
  const { supabase, user } = await requireUser();
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return bad(parsed.error.flatten());
  const { documentId, solutionId, actif } = parsed.data;
  const colonne = documentId ? 'document_id' : 'solution_id';
  const valeur = (documentId ?? solutionId)!;

  if (actif) {
    const { error } = await supabase.from('favoris').insert({ user_id: user.id, [colonne]: valeur });
    // Déjà en favori : rien à faire
    if (error && !/duplicate|unique/i.test(error.message)) return bad('Favori impossible à enregistrer', 403);
  } else {
    const { error } = await supabase.from('favoris').delete().eq('user_id', user.id).eq(colonne, valeur);
    if (error) return bad('Favori impossible à retirer', 500);
  }
  return Response.json({ ok: true });
});
