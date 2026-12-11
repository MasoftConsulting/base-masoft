import { pageAdmin } from '@/lib/auth';
import { PageHeader } from '@/components/ui';
import SauvegardeClient from './client';

export const dynamic = 'force-dynamic';

export default async function SauvegardePage() {
  const { supabase } = await pageAdmin();
  const [{ data: historique }, { data: profils }] = await Promise.all([
    supabase.from('sauvegardes').select('id, cree_le, user_id, nb_fichiers, taille').order('cree_le', { ascending: false }).limit(10),
    supabase.from('profils').select('user_id, nom, email'),
  ]);
  const noms = new Map((profils ?? []).map((p) => [p.user_id, p.nom || p.email.split('@')[0]]));

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <PageHeader
        eyebrow="Administration"
        title="Sauvegarde"
        subtitle="Téléchargez une copie complète de la base : fiches, solutions, comptes, accès, journal et tous les fichiers. Rangez-la sur OneDrive, au moins une fois par semaine."
      />
      <SauvegardeClient
        historique={(historique ?? []).map((h) => ({
          id: h.id, date: h.cree_le, par: h.user_id ? noms.get(h.user_id) ?? '—' : '—', nbFichiers: h.nb_fichiers, taille: h.taille,
        }))}
      />
    </div>
  );
}
