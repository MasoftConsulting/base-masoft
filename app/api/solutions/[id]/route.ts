import { requireUser } from '@/lib/supabase/server';
import { handler, bad } from '@/lib/api';
import { SolutionBody } from '@/lib/solution-schema';

type Ctx = { params: Promise<{ id: string }> };

export const PUT = handler(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { supabase } = await requireUser();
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
  return Response.json({ ok: true });
});

export const DELETE = handler(async (_: Request, { params }: Ctx) => {
  const { id } = await params;
  const { supabase } = await requireUser();
  const { error } = await supabase.from('solutions').delete().eq('id', id);
  if (error) return bad(error.message, 500);
  return new Response(null, { status: 204 });
});
