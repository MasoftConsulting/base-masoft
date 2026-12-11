import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { BUCKET } from './supabase/config';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = SupabaseClient<any, any, any>;

/** Durée de conservation dans la corbeille, en jours. */
export const JOURS_CORBEILLE = 30;

/** Efface définitivement un document, son fichier et les fichiers de ses anciennes versions. */
export async function effacerDocument(db: Db, id: string) {
  const { data: doc } = await db.from('documents').select('storage_path').eq('id', id).maybeSingle();
  if (!doc) return false;
  const { data: anciennes } = await db.from('document_versions').select('storage_path').eq('document_id', id);
  const { error } = await db.from('documents').delete().eq('id', id);
  if (error) throw new Error(error.message);
  const chemins = [...new Set([doc.storage_path, ...(anciennes ?? []).map((v) => v.storage_path)])];
  await db.storage.from(BUCKET).remove(chemins);
  return true;
}

/** Efface définitivement une solution. */
export async function effacerSolution(db: Db, id: string) {
  const { error } = await db.from('solutions').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

/** Vide la corbeille des éléments supprimés depuis plus de 30 jours. Renvoie le nombre effacé. */
export async function viderExpires(db: Db) {
  const limite = new Date(Date.now() - JOURS_CORBEILLE * 86_400_000).toISOString();
  const [{ data: docs }, { data: sols }] = await Promise.all([
    db.from('documents').select('id').lt('supprime_le', limite),
    db.from('solutions').select('id').lt('supprime_le', limite),
  ]);
  for (const d of docs ?? []) await effacerDocument(db, d.id);
  for (const s of sols ?? []) await effacerSolution(db, s.id);
  return (docs?.length ?? 0) + (sols?.length ?? 0);
}
