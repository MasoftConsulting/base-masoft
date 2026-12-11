'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { notifierSucces } from '@/components/Toaster';

type Compte = { id: string; nom: string; email: string; admin: boolean };

export default function GroupeClient({ groupe, comptes, membres, emailActif = false }: {
  emailActif?: boolean;
  groupe: { id: string; nom: string; description: string };
  comptes: Compte[];
  membres: string[];
}) {
  const router = useRouter();
  const [nom, setNom] = useState(groupe.nom);
  const [description, setDescription] = useState(groupe.description);
  const [choisis, setChoisis] = useState(() => new Set(membres));
  const [base, setBase] = useState(() => ({ nom: groupe.nom, description: groupe.description, membres: [...membres].sort().join('|') }));
  const [busy, setBusy] = useState('');
  const [prevenir, setPrevenir] = useState(true);
  const [error, setError] = useState('');

  const modifie = nom.trim() !== base.nom || description.trim() !== base.description || [...choisis].sort().join('|') !== base.membres;
  // Les administrateurs voient déjà tout : seuls les membres sont proposés
  const membresProposes = comptes.filter((c) => !c.admin);

  function bascule(id: string) {
    const n = new Set(choisis);
    if (n.has(id)) n.delete(id); else n.add(id);
    setChoisis(n);
  }

  async function enregistrer() {
    setBusy('save');
    setError('');
    const r = await fetch(`/api/admin/groupes/${groupe.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nom, description, membres: [...choisis], prevenir: emailActif && prevenir }),
    });
    const d = await r.json().catch(() => ({}));
    setBusy('');
    if (!r.ok) return setError(typeof d.error === 'string' ? d.error : 'Enregistrement impossible');
    setBase({ nom: nom.trim(), description: description.trim(), membres: [...choisis].sort().join('|') });
    notifierSucces(`Groupe « ${nom.trim()} » enregistré.${d.prevenus ? ` ${d.prevenus} nouveau${d.prevenus > 1 ? 'x' : ''} membre${d.prevenus > 1 ? 's' : ''} prévenu${d.prevenus > 1 ? 's' : ''} par e-mail.` : ''}`);
    router.refresh();
  }

  async function supprimer() {
    if (!confirm(`Supprimer le groupe « ${groupe.nom} » ?\nSes membres perdront les accès qu’ils tenaient de ce groupe. Leurs accès personnels et leurs comptes sont conservés.`)) return;
    setBusy('delete');
    const r = await fetch(`/api/admin/groupes/${groupe.id}`, { method: 'DELETE' });
    if (!r.ok) {
      setBusy('');
      return setError('Suppression impossible');
    }
    notifierSucces(`Groupe « ${groupe.nom} » supprimé.`);
    router.push('/admin/groupes');
    router.refresh();
  }

  return (
    <section className="card space-y-5 p-6">
      <div className="grid gap-4 md:grid-cols-[1fr_1.5fr]">
        <div>
          <label className="label" htmlFor="g-nom">Nom du groupe</label>
          <input id="g-nom" value={nom} onChange={(e) => setNom(e.target.value)} className="input py-2.5" />
        </div>
        <div>
          <label className="label" htmlFor="g-desc">Description</label>
          <input id="g-desc" value={description} onChange={(e) => setDescription(e.target.value)} className="input py-2.5" />
        </div>
      </div>

      <div>
        <div className="label">Membres du groupe ({choisis.size})</div>
        {membresProposes.length ? (
          <div className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
            {membresProposes.map((c) => (
              <label key={c.id} className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm hover:bg-sand">
                <input type="checkbox" checked={choisis.has(c.id)} onChange={() => bascule(c.id)} className="h-4 w-4 accent-brand-600" />
                <span className="min-w-0">
                  <span className="block truncate font-medium text-ink">{c.nom}</span>
                  <span className="block truncate text-xs text-slate-500">{c.email}</span>
                </span>
              </label>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500">Aucun compte membre pour l’instant. Créez-en dans « Utilisateurs ».</p>
        )}
      </div>

      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button onClick={supprimer} disabled={!!busy} className="rounded-full px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50">
          {busy === 'delete' ? 'Suppression…' : 'Supprimer le groupe'}
        </button>
        <div className="flex flex-wrap items-center gap-4">
        {emailActif && (
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={prevenir} onChange={(e) => setPrevenir(e.target.checked)} className="h-4 w-4 accent-brand-600" />
            Prévenir les nouveaux membres par e-mail
          </label>
        )}
        <button onClick={enregistrer} disabled={!!busy || !modifie || !nom.trim()} className="btn-primary px-6 py-2.5">
          {busy === 'save' ? 'Enregistrement…' : modifie ? 'Enregistrer le groupe' : 'Enregistré'}
        </button>
        </div>
      </div>
    </section>
  );
}
