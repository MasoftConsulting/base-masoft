'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

/** Étoile « Ajouter aux favoris » d'un document ou d'une solution. */
export default function FavoriBouton({ documentId, solutionId, initial, compact = false }: {
  documentId?: string;
  solutionId?: string;
  initial: boolean;
  /** Icône seule (cartes) au lieu du bouton avec texte. */
  compact?: boolean;
}) {
  const router = useRouter();
  const [actif, setActif] = useState(initial);
  const [busy, setBusy] = useState(false);

  async function basculer(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const nouveau = !actif;
    setActif(nouveau);
    setBusy(true);
    const r = await fetch('/api/favoris', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ documentId, solutionId, actif: nouveau }),
    });
    setBusy(false);
    if (!r.ok) return setActif(!nouveau);
    router.refresh();
  }

  const libelle = actif ? 'Retirer des favoris' : 'Ajouter aux favoris';
  const etoile = (
    <svg aria-hidden viewBox="0 0 24 24" className={`h-4 w-4 ${actif ? 'fill-amber-400 stroke-amber-500' : 'fill-none stroke-current'}`} strokeWidth={2} strokeLinejoin="round">
      <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />
    </svg>
  );

  if (compact) {
    return (
      <button onClick={basculer} disabled={busy} aria-pressed={actif} aria-label={libelle} title={libelle}
        className={`grid h-8 w-8 place-items-center rounded-full transition hover:bg-sand ${actif ? 'text-amber-500' : 'text-slate-400 hover:text-slate-600'}`}>
        {etoile}
      </button>
    );
  }
  return (
    <button onClick={basculer} disabled={busy} aria-pressed={actif}
      className={`btn-ghost gap-2 ${actif ? 'text-amber-700' : ''}`}>
      {etoile}
      {actif ? 'En favori' : 'Favori'}
    </button>
  );
}
