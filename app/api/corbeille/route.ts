import { z } from 'zod';
import { requireAdmin } from '@/lib/auth';
import { handler, bad } from '@/lib/api';
import { effacerDocument, effacerSolution } from '@/lib/corbeille';
import { noter } from '@/lib/journal';

const Body = z.object({ type: z.enum(['document', 'solution']), id: z.string().uuid() });

async function lire(req: Request) {
  const s = await requireAdmin();
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) throw bad(parsed.error.flatten());
  const { type, id } = parsed.data;
  const table = type === 'document' ? 'documents' : 'solutions';
  const { data } = await s.supabase.from(table).select(type === 'document' ? 'titre' : 'symptome').eq('id', id).not('supprime_le', 'is', null).maybeSingle();
  if (!data) throw bad('Élément introuvable dans la corbeille', 404);
  const libelle = (data as { titre?: string; symptome?: string }).titre ?? (data as { symptome?: string }).symptome ?? '';
  return { ...s, type, id, table, libelle };
}

/** Restaure un élément de la corbeille. */
export const POST = handler(async (req: Request) => {
  const { supabase, profil, type, id, table, libelle } = await lire(req);
  const { error } = await supabase.from(table).update({ supprime_le: null, supprime_par: null }).eq('id', id);
  if (error) return bad(error.message, 500);
  await noter(profil.userId, 'restauration', type === 'document' ? { documentId: id, libelle } : { solutionId: id, libelle });
  return Response.json({ ok: true });
});

/** Supprime définitivement un élément de la corbeille (et ses fichiers). */
export const DELETE = handler(async (req: Request) => {
  const { supabase, profil, type, id, libelle } = await lire(req);
  await noter(profil.userId, 'suppression_definitive', { libelle: `${type === 'document' ? 'Document' : 'Solution'} : ${libelle}` });
  if (type === 'document') await effacerDocument(supabase, id);
  else await effacerSolution(supabase, id);
  return new Response(null, { status: 204 });
});
