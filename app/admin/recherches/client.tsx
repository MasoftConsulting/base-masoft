'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { EmptyState, formatDateHeure } from '@/components/ui';
import { notifierSucces } from '@/components/Toaster';
import { createClient } from '@/lib/supabase/client';

export interface Groupe {
  cle: string;
  requete: string;
  ids: number[];
  fois: number;
  derniere: string;
  personnes: string[];
  sansDocument: boolean;
  sansSolution: boolean;
}

export default function RecherchesClient({ groupes }: { groupes: Groupe[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  async function traiter(g: Groupe) {
    setBusy(g.cle);
    setError('');
    const { error: e } = await createClient().from('recherches').delete().in('id', g.ids);
    setBusy('');
    if (e) return setError('Opération impossible : ' + e.message);
    notifierSucces(`« ${g.requete} » retirée de la liste.`);
    router.refresh();
  }

  if (!groupes.length) {
    return <EmptyState title="Aucune recherche sans résultat">Quand quelqu’un cherche sans rien trouver, sa recherche apparaît ici.</EmptyState>;
  }

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      <div className="card divide-y divide-slate-100">
        {groupes.map((g) => (
          <div key={g.cle} className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-center ${busy === g.cle ? 'opacity-50' : ''}`}>
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sand text-sm font-bold text-ink" title="Nombre de fois">
              {g.fois}×
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-ink">« {g.requete} »</div>
              <div className="mt-0.5 flex flex-wrap gap-x-2 text-xs text-slate-500">
                <span>{g.sansSolution && g.sansDocument ? 'Rien trouvé' : g.sansSolution ? 'Aucune solution' : 'Aucun document'}</span>
                <span aria-hidden>·</span>
                <span>par {g.personnes.slice(0, 3).join(', ')}{g.personnes.length > 3 ? ` et ${g.personnes.length - 3} autre(s)` : ''}</span>
                <span aria-hidden>·</span>
                <span>dernière fois le {formatDateHeure(g.derniere)}</span>
              </div>
            </div>
            <div className="flex shrink-0 gap-2">
              {g.sansSolution && <Link href="/new" className="btn-ghost px-4 py-2 text-sm">Créer une solution</Link>}
              <button onClick={() => traiter(g)} disabled={!!busy} className="rounded-full px-4 py-2 text-sm font-medium text-slate-600 hover:bg-sand">
                Traité ✓
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
