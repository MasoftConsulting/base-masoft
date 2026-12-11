import { handler, bad } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { ChoixAcces, Prevenir, remplacerAcces } from '@/lib/acces';
import { adresseSite, prevenirMembres } from '@/lib/email';
import { noter } from '@/lib/journal';

type Ctx = { params: Promise<{ id: string }> };

/** Remplace ce qu'un membre peut lire personnellement : dossiers, documents et solutions. */
export const PUT = handler(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { profil } = await requireAdmin();
  const body = await req.json();
  const parsed = ChoixAcces.safeParse(body);
  if (!parsed.success) return bad(parsed.error.flatten());

  const admin = createAdminClient();
  const { data: cible } = await admin.from('profils').select('nom, email').eq('user_id', id).maybeSingle();
  if (!cible) return bad('Utilisateur introuvable', 404);

  try {
    const r = await remplacerAcces(admin, { user_id: id }, parsed.data, profil.userId);
    if (r.ajoutes || r.retires) await noter(profil.userId, 'acces', { cibleId: id, libelle: cible.nom || cible.email });
    const prevenus = Prevenir.parse(body).prevenir ? await prevenirMembres([id], r.nouveaux, adresseSite(req)) : 0;
    return Response.json({ ajoutes: r.ajoutes, retires: r.retires, prevenus });
  } catch (e) {
    return bad((e as Error).message, 500);
  }
});
