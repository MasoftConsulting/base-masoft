import { pageAdmin } from '@/lib/auth';
import { PageHeader } from '@/components/ui';
import RecherchesClient, { type Groupe } from './client';

export const dynamic = 'force-dynamic';

const normaliser = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

export default async function RecherchesPage() {
  const { supabase } = await pageAdmin();
  const [{ data: lignes }, { data: profils }] = await Promise.all([
    supabase
      .from('recherches')
      .select('id, cree_le, user_id, requete, nb_documents, nb_solutions')
      .order('cree_le', { ascending: false })
      .limit(2000),
    supabase.from('profils').select('user_id, nom, email'),
  ]);
  const noms = new Map((profils ?? []).map((p) => [p.user_id, p.nom || p.email.split('@')[0]]));

  // Une ligne par recherche (sans tenir compte des majuscules ni des accents)
  const groupes = new Map<string, Groupe>();
  for (const l of lignes ?? []) {
    const cle = normaliser(l.requete);
    const g: Groupe = groupes.get(cle) ?? {
      cle, requete: l.requete, ids: [], fois: 0, derniere: l.cree_le, personnes: [],
      sansDocument: false, sansSolution: false,
    };
    g.ids.push(l.id);
    g.fois++;
    const nom = l.user_id ? noms.get(l.user_id) ?? 'Compte supprimé' : 'Compte supprimé';
    if (!g.personnes.includes(nom)) g.personnes.push(nom);
    if (l.nb_documents === 0) g.sansDocument = true;
    if (l.nb_solutions === 0) g.sansSolution = true;
    groupes.set(cle, g);
  }
  const liste = [...groupes.values()].sort((a, b) => b.fois - a.fois || b.derniere.localeCompare(a.derniere));

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Administration"
        title="Recherches sans résultat"
        subtitle="Ce que l’équipe a cherché sans trouver de solution ou de document : la liste de ce qui manque dans la base. Les plus fréquentes en premier."
      />
      <RecherchesClient groupes={liste} />
    </div>
  );
}
