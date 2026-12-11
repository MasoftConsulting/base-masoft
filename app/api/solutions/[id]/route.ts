import { requireAdmin } from '@/lib/auth';
import { noter } from '@/lib/journal';
import { handler, bad } from '@/lib/api';
import { SolutionBody } from '@/lib/solution-schema';

type Ctx = { params: Promise<{ id: string }> };

export const PUT = handler(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { supabase, profil } = await requireAdmin();
  const parsed = SolutionBody.safeParse(await req.json());
  if (!parsed.success) return bad(parsed.error.flatten());
  const s = parsed.data;

  const { error } = await supabase
    .from('solutions')
    .update({ symptome: s.symptom, categorie: s.category, mots_cles: s.keywords, etapes: s.steps })
    .eq('id', id);
  if (error) return bad(error.message, 500);

  await supabase.from('solution_documents').delete().eq('solution_id', id);
  if (s.documentIds.length) {
    const { error: e2 } = await supabase
      .from('solution_documents')
      .insert(s.documentIds.map((document_id, ordre) => ({ solution_id: id, document_id, ordre })));
    if (e2) return bad(e2.message, 500);
  }
  await noter(profil.userId, 'modification', { solutionId: id, libelle: s.symptom });
  return Response.json({ ok: true });
});

export const DELETE = handler(async (_: Request, { params }: Ctx) => {
  const { id } = await params;
  const { supabase, profil } = await requireAdmin();
  // Mise à la corbeille : restaurable pendant 30 jours
  const { data, error } = await supabase
    .from('solutions')
    .update({ supprime_le: new Date().toISOString(), supprime_par: profil.userId })
    .eq('id', id)
    .is('supprime_le', null)
    .select('symptome')
    .maybeSingle();
  if (error) return bad(error.message, 500);
  if (!data) return new Response('Introuvable', { status: 404 });
  await noter(profil.userId, 'suppression', { solutionId: id, libelle: data.symptome });
  return new Response(null, { status: 204 });
});
