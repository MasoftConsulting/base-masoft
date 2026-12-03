import 'server-only';
import { createClient } from './supabase/server';
import type { FileKind, KbEntry, Solution } from './types';

const DOC_COLS = 'id, titre, nom_fichier, extension, type, dossier, storage_path, created_at, description, tags, contenu';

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
