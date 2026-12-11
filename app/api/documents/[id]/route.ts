import { z } from 'zod';
import { requireAdmin } from '@/lib/auth';
import { noter } from '@/lib/journal';
import { handler, bad } from '@/lib/api';

type Ctx = { params: Promise<{ id: string }> };

const Patch = z.object({
  title: z.string().trim().min(1).optional(),
  description: z.string().trim().optional(),
  tags: z.array(z.string().trim().min(1)).optional(),
  folder: z.string().trim().min(1).optional(),
  confidentiel: z.boolean().optional(),
});

export const PATCH = handler(async (req: Request, { params }: Ctx) => {
  const { id } = await params;
  const { supabase, profil } = await requireAdmin();
  const parsed = Patch.safeParse(await req.json());
  if (!parsed.success) return bad(parsed.error.flatten());
  const { title, description, tags, folder, confidentiel } = parsed.data;

  const { data, error } = await supabase
    .from('documents')
    .update({ titre: title, description, tags, dossier: folder, confidentiel })
    .eq('id', id)
    .select('titre')
    .single();
  if (error) return bad(error.message, 500);
  await noter(profil.userId, 'modification', { documentId: id, libelle: data.titre });
  return Response.json({ ok: true });
});

/** Met le document à la corbeille : restaurable pendant 30 jours, fichier conservé. */
export const DELETE = handler(async (_: Request, { params }: Ctx) => {
  const { id } = await params;
  const { supabase, profil } = await requireAdmin();
  const { data, error } = await supabase
    .from('documents')
    .update({ supprime_le: new Date().toISOString(), supprime_par: profil.userId })
    .eq('id', id)
    .is('supprime_le', null)
    .select('titre')
    .maybeSingle();
  if (error) return bad(error.message, 500);
  if (!data) return new Response('Introuvable', { status: 404 });
  await noter(profil.userId, 'suppression', { documentId: id, libelle: data.titre });
  return new Response(null, { status: 204 });
});
