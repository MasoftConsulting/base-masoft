import { requireUser } from '@/lib/supabase/server';
import { BUCKET } from '@/lib/supabase/config';
import { handler } from '@/lib/api';

export const dynamic = 'force-dynamic';

/** Redirige vers une URL signée (1 h) du fichier dans Supabase Storage. */
export const GET = handler(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const { supabase } = await requireUser();
  const { data: doc } = await supabase
    .from('documents')
    .select('storage_path, nom_fichier')
    .eq('id', id)
    .maybeSingle();
  if (!doc) return new Response('Introuvable', { status: 404 });

  const download = new URL(req.url).searchParams.get('download') === '1';
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(doc.storage_path, 3600, download ? { download: doc.nom_fichier } : undefined);
  if (error || !data) return new Response(error?.message ?? 'Erreur', { status: 500 });

  return Response.redirect(data.signedUrl, 302);
});
