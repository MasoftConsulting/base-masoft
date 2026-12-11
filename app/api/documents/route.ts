import { z } from 'zod';
import { requireAdmin } from '@/lib/auth';
import { noter } from '@/lib/journal';
import { BUCKET } from '@/lib/supabase/config';
import { handler, bad } from '@/lib/api';
import { cleanTitle, extOf, extractContent, inferTags, kindFromExt } from '@/lib/extract';
import { mimeFromExt } from '@/lib/mime';
import { DOC_COLS, toEntry } from '@/lib/kb';

export const runtime = 'nodejs';
export const maxDuration = 60;

const Body = z.object({
  storagePath: z.string().regex(/^uploads\//, 'Chemin de stockage invalide'),
  filename: z.string().min(1),
  size: z.number().int().nonnegative().optional(),
  title: z.string().trim().optional(),
  description: z.string().trim().default(''),
  folder: z.string().trim().min(1).default('Fichiers ajoutés'),
  tags: z.array(z.string().trim().min(1)).optional(),
  confidentiel: z.boolean().default(false),
});

/**
 * Enregistre un document déjà envoyé dans Supabase Storage par le navigateur :
 * extrait le texte (PDF / DOCX / TXT) puis crée la fiche.
 */
export const POST = handler(async (req: Request) => {
  const { supabase, profil } = await requireAdmin();
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return bad(parsed.error.flatten());
  const b = parsed.data;

  const ext = extOf(b.filename);
  let contenu = '';
  if (['pdf', 'docx', 'txt', 'md', 'csv'].includes(ext)) {
    const { data: blob } = await supabase.storage.from(BUCKET).download(b.storagePath);
    if (blob) contenu = await extractContent(Buffer.from(await blob.arrayBuffer()), ext);
  }

  const { data, error } = await supabase
    .from('documents')
    .insert({
      titre: b.title || cleanTitle(b.filename),
      nom_fichier: b.filename,
      extension: ext,
      type: kindFromExt(ext),
      dossier: b.folder,
      storage_path: b.storagePath,
      taille: b.size ?? null,
      mime_type: mimeFromExt(ext),
      description: b.description,
      tags: b.tags?.length ? b.tags : inferTags(b.filename, b.folder),
      contenu,
      source: 'upload',
      confidentiel: b.confidentiel,
    })
    .select(DOC_COLS)
    .single();
  if (error) {
    await supabase.storage.from(BUCKET).remove([b.storagePath]);
    return bad(error.message, 500);
  }
  await noter(profil.userId, 'ajout', { documentId: data.id, libelle: data.titre });
  return Response.json(toEntry(data), { status: 201 });
});
