'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { EmptyState, formatDateHeure } from '@/components/ui';

export interface Evenement {
  id: number;
  date: string;
  userId: string;
  qui: string;
  membre: boolean;
  action: string;
  verbe: string;
  libelle: string;
  lien: string | null;
  type: string;
}

const GROUPES: Record<string, string[]> = {
  lectures: ['consultation', 'telechargement'],
  modifications: ['ajout', 'modification', 'remplacement', 'restauration_version'],
  suppressions: ['suppression', 'restauration', 'suppression_definitive'],
  administration: ['acces', 'compte_cree', 'compte_supprime', 'groupe_cree', 'groupe_modifie', 'groupe_supprime', 'sauvegarde'],
};

export default function ActiviteClient({ evenements }: { evenements: Evenement[] }) {
  const [qui, setQui] = useState('');
  const [groupe, setGroupe] = useState('');
  const [q, setQ] = useState('');

  const personnes = useMemo(
    () => [...new Map(evenements.filter((e) => e.userId).map((e) => [e.userId, e.qui])).entries()].sort((a, b) => a[1].localeCompare(b[1], 'fr')),
    [evenements],
  );
  const filtres = evenements.filter(
    (e) =>
      (!qui || e.userId === qui) &&
      (!groupe || GROUPES[groupe].includes(e.action)) &&
      (!q.trim() || e.libelle.toLowerCase().includes(q.trim().toLowerCase())),
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row">
        <select value={qui} onChange={(e) => setQui(e.target.value)} className="input bg-white py-2.5 sm:max-w-xs" aria-label="Personne">
          <option value="">Toutes les personnes</option>
          {personnes.map(([id, nom]) => <option key={id} value={id}>{nom}</option>)}
        </select>
        <select value={groupe} onChange={(e) => setGroupe(e.target.value)} className="input bg-white py-2.5 sm:max-w-xs" aria-label="Type d’action">
          <option value="">Toutes les actions</option>
          <option value="lectures">Consultations et téléchargements</option>
          <option value="modifications">Ajouts et modifications</option>
          <option value="suppressions">Suppressions et restaurations</option>
          <option value="administration">Comptes, groupes, accès et sauvegardes</option>
        </select>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Document ou solution…" className="input bg-white py-2.5" />
      </div>

      {!filtres.length ? (
        <EmptyState title="Aucune activité">{evenements.length ? 'Modifiez les filtres.' : 'Les actions apparaîtront ici au fur et à mesure.'}</EmptyState>
      ) : (
        <div className="card divide-y divide-slate-100">
          {filtres.map((e) => (
            <div key={e.id} className="flex flex-col gap-1 px-5 py-3 text-sm sm:flex-row sm:items-center sm:gap-4">
              <span className="w-40 shrink-0 text-xs text-slate-400">{formatDateHeure(e.date)}</span>
              <span className="min-w-0 flex-1">
                <strong className="font-semibold text-ink">{e.qui}</strong>
                {e.membre && <span className="ml-1.5 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-500">membre</span>}{' '}
                <span className="text-slate-600">{e.verbe}</span>{' '}
                {e.libelle && (e.lien ? (
                  <Link href={e.lien} className="font-medium text-brand-700 hover:underline">{e.libelle}</Link>
                ) : (
                  <span className="font-medium text-ink">{e.libelle}</span>
                ))}
                {e.type === 'solution' && <span className="ml-1 text-xs text-slate-400">(solution)</span>}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
