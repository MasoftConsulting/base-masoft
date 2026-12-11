import { handler, bad } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { ChoixAcces, remplacerAcces } from '@/lib/acces';
import { noter } from '@/lib/journal';

type Ctx = { params: Promise<{ id: string }> };

/** Remplace ce que les membres d'un groupe peuvent lire : dossiers, documents et solutions. */
export const PUT = handler(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { profil } = await requireAdmin();
  const parsed = ChoixAcces.safeParse(await req.json());
  if (!parsed.success) return bad(parsed.error.flatten());

  const db = createAdminClient();
  const { data: groupe } = await db.from('groupes').select('nom').eq('id', id).maybeSingle();
  if (!groupe) return bad('Groupe introuvable', 404);

  try {
    const r = await remplacerAcces(db, { groupe_id: id }, parsed.data, profil.userId);
    if (r.ajoutes || r.retires) await noter(profil.userId, 'acces', { cibleId: id, libelle: `groupe ${groupe.nom}` });
    return Response.json(r);
  } catch (e) {
    return bad((e as Error).message, 500);
  }
});
