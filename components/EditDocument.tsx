'use client';
import { notifierSucces } from '@/components/Toaster';
import FolderCombobox from './FolderCombobox';
import CaseConfidentiel from './CaseConfidentiel';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { KbEntry } from '@/lib/types';
import { Tag } from './ui';
import { useEstAdmin } from './Role';

export default function EditDocument({ entry, folders }: { entry: KbEntry; folders: string[] }) {
  const router = useRouter();
  const admin = useEstAdmin();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(entry.title);
  const [desc, setDesc] = useState(entry.description);
  const [tags, setTags] = useState(entry.tags.join(', '));
  const [folder, setFolder] = useState(entry.folder);
  const [confidentiel, setConfidentiel] = useState(entry.confidentiel);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save() {
    setBusy(true);
    setError('');
    const r = await fetch(`/api/documents/${entry.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        description: desc,
        folder,
        confidentiel,
        tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
      }),
    });
    setBusy(false);
    if (!r.ok) return setError('Enregistrement impossible');
    setEditing(false);
    notifierSucces('Fiche du document enregistrée.');
    router.refresh();
  }

  async function remove() {
    if (!confirm(`Mettre « ${entry.title} » à la corbeille ?\nVous pourrez le restaurer pendant 30 jours (menu Administration > Corbeille).`)) return;
    setBusy(true);
    const r = await fetch(`/api/documents/${entry.id}`, { method: 'DELETE' });
    if (!r.ok) {
      setBusy(false);
      return setError('Suppression impossible');
    }
    notifierSucces('Document mis à la corbeille (restaurable 30 jours).');
    router.push('/browse');
    router.refresh();
  }

  if (!editing || !admin) {
    return (
      <div className="card space-y-4 p-5">
        <div>
          <div className="eyebrow mb-1.5">Description</div>
          {entry.description ? (
            <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{entry.description}</p>
          ) : (
            <p className="text-sm text-slate-400">{admin ? 'Aucune description. Ajoutez-en une pour aider vos collègues à trouver ce document.' : 'Aucune description.'}</p>
          )}
        </div>
        {admin && entry.confidentiel && (
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">🔒 Confidentiel : visible seulement par les administrateurs.</p>
        )}
        {entry.tags.length > 0 && (
          <div className="flex flex-wrap gap-1">{entry.tags.map((t) => <Tag key={t}>{t}</Tag>)}</div>
        )}
        {admin && <button onClick={() => setEditing(true)} className="btn-ghost w-full">Modifier la fiche</button>}
      </div>
    );
  }

  return (
    <div className="card space-y-4 p-5 ring-2 ring-brand-500/20">
      <div>
        <label className="label" htmlFor="t">Titre</label>
        <input id="t" value={title} onChange={(e) => setTitle(e.target.value)} className="input py-2.5" />
      </div>
      <div>
        <label className="label" htmlFor="f">Dossier</label>
        <FolderCombobox id="f" value={folder} onChange={setFolder} options={folders} className="py-2.5" />
      </div>
      <div>
        <label className="label" htmlFor="d">Description</label>
        <textarea id="d" value={desc} onChange={(e) => setDesc(e.target.value)} rows={5} className="input py-2.5"
          placeholder="Ex. : ce guide explique comment configurer le scan vers mail…" />
      </div>
      <div>
        <label className="label" htmlFor="g">Tags <span className="font-normal text-slate-400">(séparés par des virgules)</span></label>
        <input id="g" value={tags} onChange={(e) => setTags(e.target.value)} className="input py-2.5" />
      </div>
      <CaseConfidentiel checked={confidentiel} onChange={setConfidentiel} />
      {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button onClick={save} disabled={busy || !title.trim()} className="btn-primary flex-1">{busy ? '…' : 'Enregistrer'}</button>
        <button onClick={() => setEditing(false)} className="btn text-slate-600 hover:bg-slate-100">Annuler</button>
      </div>
      <button onClick={remove} disabled={busy} className="w-full pt-1 text-center text-xs font-medium text-red-500 hover:underline">
        Supprimer ce document
      </button>
    </div>
  );
}
