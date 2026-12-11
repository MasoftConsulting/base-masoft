import { z } from 'zod';
import { handler, bad } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { noter } from '@/lib/journal';
import { adresseSite, prevenirMembres } from '@/lib/email';

type Ctx = { params: Promise<{ id: string }> };

const Patch = z.object({
  nom: z.string().trim().min(1, 'Le nom du groupe est obligatoire').max(80).optional(),
  description: z.string().trim().max(300).optional(),
  membres: z.array(z.string().uuid()).max(1000).optional(),
  prevenir: z.boolean().default(true),
});

/** Renomme un groupe et/ou remplace la liste de ses membres. */
export const PATCH = handler(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { profil } = await requireAdmin();
  const parsed = Patch.safeParse(await req.json());
  if (!parsed.success) return bad(parsed.error.issues[0].message);
  const { nom, description, membres, prevenir } = parsed.data;
  let prevenus = 0;
  const db = createAdminClient();

  const { data: groupe } = await db.from('groupes').select('nom').eq('id', id).maybeSingle();
  if (!groupe) return bad('Groupe introuvable', 404);

  if (nom !== undefined || description !== undefined) {
    const { error } = await db.from('groupes').update({ nom, description }).eq('id', id);
    if (error) return bad(/duplicate|unique/i.test(error.message) ? 'Un groupe porte déjà ce nom.' : error.message);
  }

  if (membres) {
    const { data: actuels } = await db.from('groupe_membres').select('user_id').eq('groupe_id', id);
    const avant = new Set((actuels ?? []).map((m) => m.user_id));
    const apres = new Set(membres);
    const aRetirer = [...avant].filter((u) => !apres.has(u));
    const aAjouter = [...apres].filter((u) => !avant.has(u));
    if (aAjouter.length) {
      const { error } = await db.from('groupe_membres').insert(aAjouter.map((user_id) => ({ groupe_id: id, user_id })));
      if (error) return bad(`Enregistrement impossible : ${error.message}`, 500);
      // Les nouveaux membres sont prévenus de ce que le groupe leur donne à lire
      if (prevenir) {
        const { data: acces } = await db.from('acces').select('dossier, document_id, solution_id').eq('groupe_id', id);
        prevenus = await prevenirMembres(aAjouter, acces ?? [], adresseSite(req));
      }
    }
    if (aRetirer.length) {
      const { error } = await db.from('groupe_membres').delete().eq('groupe_id', id).in('user_id', aRetirer);
      if (error) return bad(`Enregistrement impossible : ${error.message}`, 500);
    }
  }

  await noter(profil.userId, 'groupe_modifie', { cibleId: id, libelle: nom ?? groupe.nom });
  return Response.json({ ok: true, prevenus });
});

/** Supprime un groupe : ses membres perdent les accès qu'ils tenaient de lui (leurs accès personnels restent). */
export const DELETE = handler(async (_: Request, { params }: Ctx) => {
  const { id } = await params;
  const { profil } = await requireAdmin();
  const db = createAdminClient();
  const { data: groupe } = await db.from('groupes').select('nom').eq('id', id).maybeSingle();
  if (!groupe) return bad('Groupe introuvable', 404);
  const { error } = await db.from('groupes').delete().eq('id', id);
  if (error) return bad(error.message, 500);
  await noter(profil.userId, 'groupe_supprime', { libelle: groupe.nom });
  return new Response(null, { status: 204 });
});
