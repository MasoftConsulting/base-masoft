import 'server-only';
import { createClient } from './supabase/server';
import type { DocVersion, FileKind, KbEntry, Solution } from './types';

export const DOC_COLS =
  'id, titre, nom_fichier, extension, type, dossier, storage_path, created_at, description, tags, contenu, version, fichier_maj_le, note_version';

export function toEntry(r: any): KbEntry {
  return {
    id: r.id,
    title: r.titre,
    filename: r.nom_fichier,
    ext: r.extension,
    kind: r.type as FileKind,
    folder: r.dossier,
    storagePath: r.storage_path,
    createdAt: r.created_at,
    description: r.description ?? '',
    tags: r.tags ?? [],
    content: r.contenu ?? '',
    version: r.version ?? 1,
    fileUpdatedAt: r.fichier_maj_le ?? r.created_at,
    versionNote: r.note_version ?? '',
  };
}

function toSolution(r: any): Solution {
  return {
    id: r.id,
    symptom: r.symptome,
    category: r.categorie,
    keywords: r.mots_cles ?? [],
    steps: r.etapes ?? [],
    source: r.source,
    updatedAt: r.updated_at,
    documentIds: (r.solution_documents ?? [])
      .sort((a: any, b: any) => a.ordre - b.ordre)
      .map((l: any) => l.document_id),
  };
}

export async function loadEntries(): Promise<KbEntry[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('documents')
    .select(DOC_COLS)
    .order('dossier')
    .order('titre');
  if (error) throw new Error(`Lecture des documents : ${error.message}`);
  return (data ?? []).map(toEntry);
}

export async function loadSolutions(): Promise<Solution[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('solutions')
    .select('id, symptome, categorie, mots_cles, etapes, source, updated_at, solution_documents(document_id, ordre)')
    .order('source', { ascending: false }) // « user » avant « seed »
    .order('updated_at', { ascending: false });
  if (error) throw new Error(`Lecture des solutions : ${error.message}`);
  return (data ?? []).map(toSolution);
}

export async function getSolution(id: string): Promise<Solution | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('solutions')
    .select('id, symptome, categorie, mots_cles, etapes, source, updated_at, solution_documents(document_id, ordre)')
    .eq('id', id)
    .maybeSingle();
  return data ? toSolution(data) : null;
}

export async function loadCategories(): Promise<string[]> {
  const supabase = await createClient();
  const { data } = await supabase.from('categories').select('nom').order('ordre');
  return (data ?? []).map((c) => c.nom);
}

export async function getEntry(id: string): Promise<KbEntry | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from('documents').select(DOC_COLS).eq('id', id).maybeSingle();
  return data ? toEntry(data) : null;
}

/** Solutions qui citent ce document. */
export async function solutionsForDocument(id: string): Promise<{ id: string; symptom: string }[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('solution_documents')
    .select('solutions(id, symptome)')
    .eq('document_id', id);
  return (data ?? [])
    .map((r: any) => r.solutions)
    .filter(Boolean)
    .map((s: any) => ({ id: s.id, symptom: s.symptome }));
}

/** Historique des versions d'un document (la plus récente d'abord), avec le nom des auteurs. */
export async function loadVersions(documentId: string): Promise<{
  versions: DocVersion[];
  auteurs: Record<string, string>;
  fichierMajPar: string | null;
}> {
  const supabase = await createClient();
  const [{ data: rows }, { data: doc }] = await Promise.all([
    supabase
      .from('document_versions')
      .select('id, numero, nom_fichier, type, taille, note, mise_en_ligne_le, mise_en_ligne_par, archivee_le, archivee_par')
      .eq('document_id', documentId)
      .order('numero', { ascending: false }),
    supabase.from('documents').select('fichier_maj_par, created_by').eq('id', documentId).maybeSingle(),
  ]);

  const ids = new Set<string>();
  for (const r of rows ?? []) {
    if (r.mise_en_ligne_par) ids.add(r.mise_en_ligne_par);
    if (r.archivee_par) ids.add(r.archivee_par);
  }
  const fichierMajPar = doc?.fichier_maj_par ?? doc?.created_by ?? null;
  if (fichierMajPar) ids.add(fichierMajPar);

  const auteurs: Record<string, string> = {};
  if (ids.size) {
    const { data: profils } = await supabase.from('profils').select('user_id, nom, email').in('user_id', [...ids]);
    for (const p of profils ?? []) auteurs[p.user_id] = p.nom || p.email.split('@')[0];
  }

  const versions: DocVersion[] = (rows ?? []).map((r) => ({
    id: r.id,
    numero: r.numero,
    filename: r.nom_fichier,
    kind: r.type as FileKind,
    size: r.taille,
    note: r.note ?? '',
    onlineAt: r.mise_en_ligne_le,
    onlineBy: r.mise_en_ligne_par ?? '',
    archivedAt: r.archivee_le,
    archivedBy: r.archivee_par ?? '',
  }));
  return { versions, auteurs, fichierMajPar };
}
