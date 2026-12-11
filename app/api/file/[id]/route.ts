import { requireUser } from '@/lib/supabase/server';
import { BUCKET } from '@/lib/supabase/config';
import { handler } from '@/lib/api';
import { noter } from '@/lib/journal';

export const dynamic = 'force-dynamic';

/** Redirige vers une URL signée (1 h) du fichier dans Supabase Storage. */
export const GET = handler(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const { supabase, user } = await requireUser();
  const qs = new URL(req.url).searchParams;
  const versionId = qs.get('version');
  const { data: doc } = versionId
    ? await supabase
        .from('document_versions')
        .select('storage_path, nom_fichier')
        .eq('id', versionId)
        .eq('document_id', id)
        .maybeSingle()
    : await supabase.from('documents').select('storage_path, nom_fichier').eq('id', id).maybeSingle();
  if (!doc) return new Response('Introuvable', { status: 404 });

  const download = qs.get('download') === '1';
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(doc.storage_path, 3600, download ? { download: doc.nom_fichier } : undefined);
  if (error || !data) return new Response(error?.message ?? 'Erreur', { status: 500 });

  if (download) {
    const { data: d } = await supabase.from('documents').select('titre').eq('id', id).maybeSingle();
    await noter(user.id, 'telechargement', { documentId: id, libelle: versionId ? `${d?.titre ?? ''} (ancienne version)` : d?.titre });
  }
  return Response.redirect(data.signedUrl, 302);
});
