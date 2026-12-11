import { z } from 'zod';
import { requireAdmin } from '@/lib/auth';
import { noter } from '@/lib/journal';
import { BUCKET } from '@/lib/supabase/config';
import { handler, bad } from '@/lib/api';
import { installerVersion } from '@/lib/versions';

export const runtime = 'nodejs';
export const maxDuration = 60;

const Body = z.object({
  storagePath: z.string().regex(/^uploads\//, 'Chemin de stockage invalide'),
  filename: z.string().min(1),
  size: z.number().int().nonnegative().optional(),
  note: z.string().trim().max(500).default(''),
});

/** Remplace le fichier d'un document (déjà envoyé dans Storage par le navigateur). */
export const POST = handler(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const { supabase, profil } = await requireAdmin();
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return bad(parsed.error.flatten());
  const b = parsed.data;

  try {
    const version = await installerVersion(supabase, id, {
      storagePath: b.storagePath,
      filename: b.filename,
      size: b.size ?? null,
      note: b.note,
    });
    const { data: d } = await supabase.from('documents').select('titre').eq('id', id).maybeSingle();
    await noter(profil.userId, 'remplacement', { documentId: id, libelle: d?.titre });
    return Response.json({ version });
  } catch (e) {
    await supabase.storage.from(BUCKET).remove([b.storagePath]); // pas de fichier orphelin
    return bad((e as Error).message, 500);
  }
});
