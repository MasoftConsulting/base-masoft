import 'server-only';
import { createClient } from './supabase/server';
import type { DocVersion, FileKind, KbEntry, Solution } from './types';
import { getSession } from './auth';

const SOL_COLS =
  'id, symptome, categorie, mots_cles, etapes, source, updated_at, solution_documents(document_id, ordre), retours_solutions(utile, user_id), favoris(user_id)';

export const DOC_COLS =
  'id, titre, nom_fichier, extension, type, dossier, storage_path, created_at, description, tags, contenu, version, fichier_maj_le, note_version, confidentiel';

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
    confidentiel: !!r.confidentiel,
  };
}

function toSolution(r: any, moi?: { userId: string; admin: boolean }): Solution {
  const avis: { utile: boolean; user_id: string }[] = r.retours_solutions ?? [];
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
    monAvis: avis.find((a) => a.user_id === moi?.userId)?.utile ?? null,
    avis: moi?.admin
      ? { oui: avis.filter((a) => a.utile).length, non: avis.filter((a) => !a.utile).length }
      : null,
    // L'admin peut lire les favoris de tous : on ne garde que les siens
    favori: (r.favoris ?? []).some((f: any) => f.user_id === moi?.userId),
  };
}

async function moi() {
  const s = await getSession();
  return s ? { userId: s.user.id, admin: s.profil.role === 'admin' } : undefined;
}

export async function loadEntries(): Promise<KbEntry[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('documents')
    .select(DOC_COLS)
    .is('supprime_le', null)
    .order('dossier')
    .order('titre');
  if (error) throw new Error(`Lecture des documents : ${error.message}`);
  return (data ?? []).map(toEntry);
}

export async function loadSolutions(): Promise<Solution[]> {
  const supabase = await createClient();
  const [{ data, error }, m] = await Promise.all([
    supabase
    .from('solutions')
    .select(SOL_COLS)
    .is('supprime_le', null)
    .order('source', { ascending: false }) // « user » avant « seed »
    .order('updated_at', { ascending: false }),
    moi(),
  ]);
  if (error) throw new Error(`Lecture des solutions : ${error.message}`);
  return (data ?? []).map((r) => toSolution(r, m));
}

export async function getSolution(id: string): Promise<Solution | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('solutions')
    .select(SOL_COLS)
    .eq('id', id)
    .is('supprime_le', null)
    .maybeSingle();
  return data ? toSolution(data, await moi()) : null;
}

export async function loadCategories(): Promise<string[]> {
  const supabase = await createClient();
  const { data } = await supabase.from('categories').select('nom').order('ordre');
  return (data ?? []).map((c) => c.nom);
}

export async function getEntry(id: string): Promise<KbEntry | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from('documents').select(DOC_COLS).eq('id', id).is('supprime_le', null).maybeSingle();
  return data ? toEntry(data) : null;
}

/** Solutions qui citent ce document. */
export async function solutionsForDocument(id: string): Promise<{ id: string; symptom: string }[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('solution_documents')
    .select('solutions(id, symptome, supprime_le)')
    .eq('document_id', id);
  return (data ?? [])
    .map((r: any) => r.solutions)
    .filter((s: any) => s && !s.supprime_le)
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

/** Favoris de l'utilisateur connecté, du plus récent au plus ancien. */
export async function loadMesFavoris(): Promise<{ documents: string[]; solutions: string[] }> {
  const s = await getSession();
  if (!s) return { documents: [], solutions: [] };
  const { data } = await s.supabase
    .from('favoris')
    .select('document_id, solution_id')
    .eq('user_id', s.user.id)
    .order('cree_le', { ascending: false });
  return {
    documents: (data ?? []).flatMap((f) => (f.document_id ? [f.document_id] : [])),
    solutions: (data ?? []).flatMap((f) => (f.solution_id ? [f.solution_id] : [])),
  };
}
