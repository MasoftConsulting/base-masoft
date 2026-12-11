import { requireAdmin } from '@/lib/auth';
import { noter } from '@/lib/journal';
import { handler, bad } from '@/lib/api';
import { SolutionBody } from '@/lib/solution-schema';

export const POST = handler(async (req: Request) => {
  const { supabase, profil } = await requireAdmin();
  const parsed = SolutionBody.safeParse(await req.json());
  if (!parsed.success) return bad(parsed.error.flatten());
  const s = parsed.data;

  const { data, error } = await supabase
    .from('solutions')
    .insert({ symptome: s.symptom, categorie: s.category, mots_cles: s.keywords, etapes: s.steps, source: 'user' })
    .select('id')
    .single();
  if (error) return bad(error.message, 500);

  if (s.documentIds.length) {
    const { error: e2 } = await supabase
      .from('solution_documents')
      .insert(s.documentIds.map((document_id, ordre) => ({ solution_id: data.id, document_id, ordre })));
    if (e2) return bad(e2.message, 500);
  }
  await noter(profil.userId, 'ajout', { solutionId: data.id, libelle: s.symptom });
  return Response.json({ id: data.id }, { status: 201 });
});
