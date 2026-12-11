'use client';
import { useEffect } from 'react';
import { createClient } from './supabase/client';

// Recherches déjà notées pendant cette visite (pas de doublon)
const dejaNotees = new Set<string>();

/**
 * Note une recherche qui ne trouve rien (aucun document ou aucune solution), une fois que
 * l'utilisateur a fini de taper (2 s sans frappe). Sert à savoir ce qui manque dans la base.
 * `nbDocuments` à null : la recherche ne porte que sur les solutions.
 */
export function useNoterRechercheSansResultat(q: string, nbDocuments: number | null, nbSolutions: number) {
  useEffect(() => {
    const requete = q.trim().replace(/\s+/g, ' ');
    const vide = nbSolutions === 0 || nbDocuments === 0;
    if (requete.length < 3 || !vide) return;
    const t = setTimeout(async () => {
      const cle = requete.toLowerCase();
      if (dejaNotees.has(cle)) return;
      dejaNotees.add(cle);
      const supabase = createClient();
      const { data } = await supabase.auth.getUser();
      if (!data.user) return;
      await supabase.from('recherches').insert({
        user_id: data.user.id,
        requete: requete.slice(0, 200),
        nb_documents: nbDocuments ?? 0,
        nb_solutions: nbSolutions,
      });
    }, 2000);
    return () => clearTimeout(t);
  }, [q, nbDocuments, nbSolutions]);
}
