import { handler, bad } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { ChoixAcces, Prevenir, remplacerAcces } from '@/lib/acces';
import { adresseSite, prevenirMembres } from '@/lib/email';
import { noter } from '@/lib/journal';

type Ctx = { params: Promise<{ id: string }> };

/** Remplace ce que les membres d'un groupe peuvent lire : dossiers, documents et solutions. */
export const PUT = handler(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { profil } = await requireAdmin();
  const body = await req.json();
  const parsed = ChoixAcces.safeParse(body);
  if (!parsed.success) return bad(parsed.error.flatten());

  const db = createAdminClient();
  const { data: groupe } = await db.from('groupes').select('nom').eq('id', id).maybeSingle();
  if (!groupe) return bad('Groupe introuvable', 404);

  try {
    const r = await remplacerAcces(db, { groupe_id: id }, parsed.data, profil.userId);
    if (r.ajoutes || r.retires) await noter(profil.userId, 'acces', { cibleId: id, libelle: `groupe ${groupe.nom}` });
    let prevenus = 0;
    if (r.nouveaux.length && Prevenir.parse(body).prevenir) {
      const { data: membres } = await db.from('groupe_membres').select('user_id').eq('groupe_id', id);
      prevenus = await prevenirMembres((membres ?? []).map((m) => m.user_id), r.nouveaux, adresseSite(req));
    }
    return Response.json({ ajoutes: r.ajoutes, retires: r.retires, prevenus });
  } catch (e) {
    return bad((e as Error).message, 500);
  }
});
