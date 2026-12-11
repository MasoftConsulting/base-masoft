import { z } from 'zod';
import { requireAdmin } from '@/lib/auth';
import { noter } from '@/lib/journal';
import { handler, bad } from '@/lib/api';
import { installerVersion } from '@/lib/versions';

export const runtime = 'nodejs';
export const maxDuration = 60;

const Body = z.object({ versionId: z.string().uuid() });

/**
 * Remet une ancienne version en ligne. La version courante est archivée
 * à son tour : rien n'est perdu, l'opération est réversible.
 */
export const POST = handler(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const { supabase, profil } = await requireAdmin();
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return bad(parsed.error.flatten());

  const { data: v } = await supabase
    .from('document_versions')
    .select('numero, nom_fichier, storage_path, taille')
    .eq('id', parsed.data.versionId)
    .eq('document_id', id)
    .maybeSingle();
  if (!v) return new Response('Version introuvable', { status: 404 });

  const version = await installerVersion(supabase, id, {
    storagePath: v.storage_path,
    filename: v.nom_fichier,
    size: v.taille,
    note: `Restauration de la version ${v.numero}`,
  });
  const { data: d } = await supabase.from('documents').select('titre').eq('id', id).maybeSingle();
  await noter(profil.userId, 'restauration_version', { documentId: id, libelle: d?.titre });
  return Response.json({ version });
});
