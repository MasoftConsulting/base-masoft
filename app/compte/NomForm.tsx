'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { notifierSucces } from '@/components/Toaster';

export default function NomForm({ userId, nom: initial }: { userId: string; nom: string }) {
  const router = useRouter();
  const [nom, setNom] = useState(initial);
  const [etat, setEtat] = useState<'' | 'busy' | 'ok' | 'err'>('');

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setEtat('busy');
    const { error } = await createClient().from('profils').update({ nom: nom.trim() }).eq('user_id', userId);
    setEtat(error ? 'err' : 'ok');
    if (!error) {
      notifierSucces('Nom affiché enregistré.');
      router.refresh();
    }
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="flex-1">
        <label className="label" htmlFor="nom">Nom affiché</label>
        <input id="nom" value={nom} onChange={(e) => { setNom(e.target.value); setEtat(''); }} placeholder="Prénom Nom" className="input" />
      </div>
      <button type="submit" disabled={etat === 'busy' || nom.trim() === initial} className="btn-ghost py-3">
        {etat === 'ok' ? 'Enregistré ✓' : etat === 'err' ? 'Erreur, réessayer' : 'Enregistrer'}
      </button>
    </form>
  );
}
