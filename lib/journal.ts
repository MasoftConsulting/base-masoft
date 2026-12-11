import 'server-only';
import { createAdminClient } from './supabase/admin';

export type ActionJournal =
  | 'consultation'
  | 'telechargement'
  | 'ajout'
  | 'modification'
  | 'remplacement'
  | 'restauration_version'
  | 'suppression'
  | 'restauration'
  | 'suppression_definitive'
  | 'acces'
  | 'compte_cree'
  | 'compte_supprime'
  | 'groupe_cree'
  | 'groupe_modifie'
  | 'groupe_supprime'
  | 'sauvegarde';

export const LIBELLES_ACTIONS: Record<ActionJournal, string> = {
  consultation: 'a consulté',
  telechargement: 'a téléchargé',
  ajout: 'a ajouté',
  modification: 'a modifié',
  remplacement: 'a remplacé le fichier de',
  restauration_version: 'a remis en ligne une ancienne version de',
  suppression: 'a mis à la corbeille',
  restauration: 'a restauré depuis la corbeille',
  suppression_definitive: 'a supprimé définitivement',
  acces: 'a modifié les accès de',
  compte_cree: 'a créé le compte de',
  compte_supprime: 'a supprimé le compte de',
  groupe_cree: 'a créé le groupe',
  groupe_modifie: 'a modifié le groupe',
  groupe_supprime: 'a supprimé le groupe',
  sauvegarde: 'a téléchargé une sauvegarde',
};

/**
 * Note une action dans le journal d'activité. Ne fait jamais échouer l'opération :
 * une erreur d'écriture du journal est seulement affichée dans les logs du serveur.
 * Une consultation répétée du même document dans les 10 minutes n'est notée qu'une fois.
 */
export async function noter(
  userId: string,
  action: ActionJournal,
  cible: { documentId?: string; solutionId?: string; cibleId?: string; libelle?: string } = {},
) {
  try {
    const db = createAdminClient();
    if (action === 'consultation' && cible.documentId) {
      const { count } = await db
        .from('journal')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('action', 'consultation')
        .eq('document_id', cible.documentId)
        .gte('cree_le', new Date(Date.now() - 10 * 60_000).toISOString());
      if (count) return;
    }
    const { error } = await db.from('journal').insert({
      user_id: userId,
      action,
      document_id: cible.documentId ?? null,
      solution_id: cible.solutionId ?? null,
      cible_id: cible.cibleId ?? null,
      libelle: (cible.libelle ?? '').slice(0, 300),
    });
    if (error) console.error('Journal :', error.message);
  } catch (e) {
    console.error('Journal :', (e as Error).message);
  }
}
