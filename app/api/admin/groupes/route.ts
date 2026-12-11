import { z } from 'zod';
import { handler, bad } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { noter } from '@/lib/journal';

const Body = z.object({
  nom: z.string().trim().min(1, 'Le nom du groupe est obligatoire').max(80),
  description: z.string().trim().max(300).default(''),
});

/** Crée un groupe d'accès. */
export const POST = handler(async (req: Request) => {
  const { profil } = await requireAdmin();
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return bad(parsed.error.issues[0].message);
  const { data, error } = await createAdminClient()
    .from('groupes')
    .insert({ ...parsed.data, created_by: profil.userId })
    .select('id')
    .single();
  if (error) return bad(/duplicate|unique/i.test(error.message) ? 'Un groupe porte déjà ce nom.' : error.message);
  await noter(profil.userId, 'groupe_cree', { cibleId: data.id, libelle: parsed.data.nom });
  return Response.json({ id: data.id }, { status: 201 });
});
