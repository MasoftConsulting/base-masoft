import { pageAdmin } from '@/lib/auth';
import { JOURS_CORBEILLE, viderExpires } from '@/lib/corbeille';
import { PageHeader } from '@/components/ui';
import CorbeilleClient, { type ElementCorbeille } from './client';

export const dynamic = 'force-dynamic';

export default async function CorbeillePage() {
  const { supabase } = await pageAdmin();
  // Les éléments de plus de 30 jours sont effacés définitivement à l'ouverture de la corbeille
  const effaces = await viderExpires(supabase);

  const [{ data: docs }, { data: sols }] = await Promise.all([
    supabase.from('documents').select('id, titre, dossier, type, supprime_le, supprime_par').not('supprime_le', 'is', null),
    supabase.from('solutions').select('id, symptome, categorie, supprime_le, supprime_par').not('supprime_le', 'is', null),
  ]);
  const ids = [...new Set([...(docs ?? []), ...(sols ?? [])].map((x) => x.supprime_par).filter(Boolean))] as string[];
  const { data: profils } = ids.length
    ? await supabase.from('profils').select('user_id, nom, email').in('user_id', ids)
    : { data: [] };
  const nom = (id: string | null) => {
    const p = (profils ?? []).find((x) => x.user_id === id);
    return p ? p.nom || p.email.split('@')[0] : '—';
  };

  const elements: ElementCorbeille[] = [
    ...(docs ?? []).map((d) => ({
      type: 'document' as const, id: d.id, titre: d.titre, detail: d.dossier, kind: d.type,
      supprimeLe: d.supprime_le as string, par: nom(d.supprime_par),
    })),
    ...(sols ?? []).map((s) => ({
      type: 'solution' as const, id: s.id, titre: s.symptome, detail: s.categorie, kind: '',
      supprimeLe: s.supprime_le as string, par: nom(s.supprime_par),
    })),
  ].sort((a, b) => b.supprimeLe.localeCompare(a.supprimeLe));

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Administration"
        title="Corbeille"
        subtitle={`Les documents et solutions supprimés restent ici ${JOURS_CORBEILLE} jours, puis sont effacés définitivement avec leurs fichiers.`}
      />
      {effaces > 0 && (
        <p className="rounded-xl bg-sand px-4 py-3 text-sm text-slate-600">
          {effaces} élément{effaces > 1 ? 's' : ''} de plus de {JOURS_CORBEILLE} jours {effaces > 1 ? 'ont été effacés' : 'a été effacé'} définitivement.
        </p>
      )}
      <CorbeilleClient elements={elements} jours={JOURS_CORBEILLE} />
    </div>
  );
}
