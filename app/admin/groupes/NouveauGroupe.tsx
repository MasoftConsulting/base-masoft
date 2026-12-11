'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { notifierSucces } from '@/components/Toaster';

export default function NouveauGroupe() {
  const router = useRouter();
  const [nom, setNom] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function creer(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const r = await fetch('/api/admin/groupes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nom, description }),
    });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setError(typeof d.error === 'string' ? d.error : 'Création impossible');
    notifierSucces(`Groupe « ${nom.trim()} » créé.`);
    router.push(`/admin/groupes/${d.id}`);
  }

  return (
    <form onSubmit={creer} className="card grid gap-4 p-6 md:grid-cols-[1fr_1.5fr_auto] md:items-end">
      <div>
        <label className="label" htmlFor="g-nom">Nom du groupe</label>
        <input id="g-nom" required value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Techniciens" className="input py-2.5" />
      </div>
      <div>
        <label className="label" htmlFor="g-desc">Description <span className="font-normal text-slate-400">(optionnel)</span></label>
        <input id="g-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Équipe d’intervention chez les clients" className="input py-2.5" />
      </div>
      <button type="submit" disabled={busy || !nom.trim()} className="btn-primary py-3">{busy ? 'Création…' : 'Créer le groupe'}</button>
      {error && <p role="alert" className="text-sm text-red-600 md:col-span-3">{error}</p>}
    </form>
  );
}
