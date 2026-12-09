import 'server-only';
import type { createClient } from './supabase/server';
import { BUCKET } from './supabase/config';
import { extOf, extractContent, kindFromExt } from './extract';
import { mimeFromExt } from './mime';

const EXTRACTIBLES = ['pdf', 'docx', 'txt', 'md', 'csv'];

/**
 * Installe le fichier `storagePath` comme nouvelle version du document :
 * extrait son texte puis appelle remplacer_fichier (archivage + mise à jour atomiques).
 */
export async function installerVersion(
  supabase: Awaited<ReturnType<typeof createClient>>,
  documentId: string,
  f: { storagePath: string; filename: string; size: number | null; note: string },
): Promise<number> {
  const ext = extOf(f.filename);
  let contenu = '';
  if (EXTRACTIBLES.includes(ext)) {
    const { data: blob } = await supabase.storage.from(BUCKET).download(f.storagePath);
    if (blob) contenu = await extractContent(Buffer.from(await blob.arrayBuffer()), ext);
  }

  const { data, error } = await supabase.rpc('remplacer_fichier', {
    p_document_id: documentId,
    p_nom_fichier: f.filename,
    p_extension: ext,
    p_type: kindFromExt(ext),
    p_storage_path: f.storagePath,
    p_taille: f.size,
    p_mime_type: mimeFromExt(ext),
    p_contenu: contenu,
    p_note: f.note,
  });
  if (error) throw new Error(error.code === 'P0002' ? 'Document introuvable' : error.message);
  return data as number;
}
