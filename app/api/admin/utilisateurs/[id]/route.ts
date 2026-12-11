import { z } from 'zod';
import { handler, bad } from '@/lib/api';
import { motDePasseTemporaire, requireAdmin } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { noter } from '@/lib/journal';

type Ctx = { params: Promise<{ id: string }> };

const Patch = z.union([
  z.object({ action: z.literal('role'), role: z.enum(['admin', 'membre']) }),
  z.object({ action: z.literal('nom'), nom: z.string().trim() }),
  z.object({ action: z.literal('reinitialiser') }),
]);

export const PATCH = handler(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { profil } = await requireAdmin();
  const parsed = Patch.safeParse(await req.json());
  if (!parsed.success) return bad(parsed.error.flatten());
  const body = parsed.data;
  const admin = createAdminClient();

  if (body.action === 'role') {
    if (id === profil.userId && body.role !== 'admin') {
      return bad('Vous ne pouvez pas retirer vos propres droits administrateur.');
    }
    const { error } = await admin.from('profils').update({ role: body.role }).eq('user_id', id);
    if (error) return bad(error.message, 500);
    return Response.json({ ok: true });
  }

  if (body.action === 'nom') {
    const { error } = await admin.from('profils').update({ nom: body.nom }).eq('user_id', id);
    if (error) return bad(error.message, 500);
    return Response.json({ ok: true });
  }

  // Réinitialisation : nouveau mot de passe temporaire, renvoyé une seule fois
  const password = motDePasseTemporaire();
  const { error } = await admin.auth.admin.updateUserById(id, {
    password,
    app_metadata: { changer_mot_de_passe: true }, // à changer à la prochaine connexion
  });
  if (error) return bad(error.message, 500);
  return Response.json({ password });
});

export const DELETE = handler(async (_: Request, { params }: Ctx) => {
  const { id } = await params;
  const { profil } = await requireAdmin();
  if (id === profil.userId) return bad('Vous ne pouvez pas supprimer votre propre compte.');
  const db = createAdminClient();
  const { data: cible } = await db.from('profils').select('nom, email').eq('user_id', id).maybeSingle();
  const { error } = await db.auth.admin.deleteUser(id);
  if (error) return bad(error.message, 500);
  await noter(profil.userId, 'compte_supprime', { libelle: cible ? `${cible.nom || cible.email} (${cible.email})` : id });
  return new Response(null, { status: 204 });
});
