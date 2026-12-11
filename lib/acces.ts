import 'server-only';
import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = SupabaseClient<any, any, any>;

/** Case « Prévenir par e-mail » envoyée avec les choix (vraie par défaut). */
export const Prevenir = z.object({ prevenir: z.boolean().default(true) });

export const ChoixAcces = z.object({
  dossiers: z.array(z.string().trim().min(1)).max(500),
  documents: z.array(z.string().uuid()).max(5000),
  solutions: z.array(z.string().uuid()).max(5000),
});
export type ChoixAcces = z.infer<typeof ChoixAcces>;

/** Propriétaire d'une attribution : un membre ou un groupe. */
export type Proprietaire = { user_id: string } | { groupe_id: string };

type Ligne = { id: string; dossier: string | null; document_id: string | null; solution_id: string | null };
const cle = (l: Pick<Ligne, 'dossier' | 'document_id' | 'solution_id'>) =>
  l.dossier != null ? `d:${l.dossier}` : l.document_id ? `f:${l.document_id}` : `s:${l.solution_id}`;

/**
 * Remplace les attributions d'un membre ou d'un groupe par celles cochées.
 * Seule la différence est écrite : ce qui n'est plus coché est retiré, le nouveau est ajouté.
 */
export async function remplacerAcces(db: Db, proprietaire: Proprietaire, choix: ChoixAcces, auteurId: string) {
  const voulu = new Map<string, Omit<Ligne, 'id'>>();
  for (const dossier of new Set(choix.dossiers)) voulu.set(`d:${dossier}`, { dossier, document_id: null, solution_id: null });
  for (const d of new Set(choix.documents)) voulu.set(`f:${d}`, { dossier: null, document_id: d, solution_id: null });
  for (const s of new Set(choix.solutions)) voulu.set(`s:${s}`, { dossier: null, document_id: null, solution_id: s });

  const [colonne, valeur] = Object.entries(proprietaire)[0];
  const { data: actuel, error: e1 } = await db.from('acces').select('id, dossier, document_id, solution_id').eq(colonne, valeur);
  if (e1) throw new Error(e1.message);

  const aRetirer = (actuel ?? []).filter((l: Ligne) => !voulu.has(cle(l))).map((l: Ligne) => l.id);
  const existants = new Set((actuel ?? []).map(cle));
  const aAjouter = [...voulu].filter(([k]) => !existants.has(k)).map(([, l]) => ({ ...l, ...proprietaire, created_by: auteurId }));

  if (aAjouter.length) {
    const { error } = await db.from('acces').insert(aAjouter);
    if (error) throw new Error(`Enregistrement impossible : ${error.message}`);
  }
  if (aRetirer.length) {
    const { error } = await db.from('acces').delete().in('id', aRetirer);
    if (error) throw new Error(`Enregistrement impossible : ${error.message}`);
  }
  return {
    ajoutes: aAjouter.length,
    retires: aRetirer.length,
    nouveaux: aAjouter.map(({ dossier, document_id, solution_id }) => ({ dossier, document_id, solution_id })),
  };
}

/** Sépare des attributions en listes de dossiers, documents et solutions. */
export function enChoix(lignes: { dossier: string | null; document_id: string | null; solution_id: string | null }[]): ChoixAcces {
  return {
    dossiers: lignes.flatMap((a) => (a.dossier != null ? [a.dossier] : [])),
    documents: lignes.flatMap((a) => (a.document_id ? [a.document_id] : [])),
    solutions: lignes.flatMap((a) => (a.solution_id ? [a.solution_id] : [])),
  };
}

/** « 2 dossiers · 3 documents · 1 solution » ('' si rien). */
export function resumeAcces(l: { dossier: string | null; document_id: string | null; solution_id: string | null }[]) {
  const n = (k: number, mot: string) => (k ? `${k} ${mot}${k > 1 ? 's' : ''}` : '');
  return [
    n(l.filter((a) => a.dossier != null).length, 'dossier'),
    n(l.filter((a) => a.document_id).length, 'document'),
    n(l.filter((a) => a.solution_id).length, 'solution'),
  ].filter(Boolean).join(' · ');
}
