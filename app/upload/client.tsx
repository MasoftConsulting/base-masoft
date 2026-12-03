'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import BackButton from '@/components/BackButton';
import { formatBytes } from '@/components/ui';
import { uploadDocument } from '@/lib/upload-client';

type Item = { file: File; status: 'attente' | 'envoi' | 'ok' | 'erreur'; error?: string; id?: string };

export default function UploadClient({ folders }: { folders: string[] }) {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [folder, setFolder] = useState('Fichiers ajoutés');
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [drag, setDrag] = useState(false);
  const [running, setRunning] = useState(false);

  const add = (list: FileList | null) =>
    list && setItems((it) => [...it, ...Array.from(list).map((file) => ({ file, status: 'attente' as const }))]);
  const update = (i: number, p: Partial<Item>) => setItems((it) => it.map((x, j) => (j === i ? { ...x, ...p } : x)));

  async function start() {
    setRunning(true);
    let lastId = '';
    let failed = false;
    for (let i = 0; i < items.length; i++) {
      if (items[i].status === 'ok') continue;
      update(i, { status: 'envoi', error: undefined });
      try {
        const doc = await uploadDocument(items[i].file, {
          title: items.length === 1 ? title : undefined,
          description: desc,
          folder: folder.trim() || 'Fichiers ajoutés',
        });
        update(i, { status: 'ok', id: doc.id });
        lastId = doc.id;
      } catch (e) {
        update(i, { status: 'erreur', error: (e as Error).message });
        failed = true;
      }
    }
    setRunning(false);
    if (!failed) {
      router.push(items.length === 1 && lastId ? `/f/${lastId}` : '/browse');
      router.refresh();
    }
  }

  const pending = items.some((i) => i.status !== 'ok');

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <BackButton />
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Ajouter des documents</h1>
        <p className="mt-2 text-slate-500">PDF, Word, Excel, images, vidéos… Le texte des PDF et Word est indexé pour la recherche.</p>
      </header>

      <div className="card space-y-6 p-6 sm:p-8">
        <label
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); add(e.dataTransfer.files); }}
          className={`block cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center transition ${
            drag ? 'border-brand-500 bg-brand-50' : 'border-slate-200 hover:border-slate-300 hover:bg-sand'
          }`}
        >
          <span className="block font-medium text-slate-700">Glissez vos fichiers ici</span>
          <span className="mt-1 block text-sm text-slate-400">ou cliquez pour parcourir</span>
          <input type="file" multiple className="hidden" onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
        </label>

        {items.length > 0 && (
          <ul className="space-y-1.5">
            {items.map((it, i) => (
              <li key={i} className="flex items-center gap-3 rounded-xl bg-sand px-3 py-2 text-sm">
                <span className="flex-1 truncate font-medium">{it.file.name}</span>
                <span className="shrink-0 text-xs text-slate-400">{formatBytes(it.file.size)}</span>
                <span className={`shrink-0 text-xs font-semibold ${
                  { attente: 'text-slate-400', envoi: 'text-brand-600', ok: 'text-emerald-600', erreur: 'text-red-600' }[it.status]
                }`} title={it.error}>
                  {{ attente: 'En attente', envoi: 'Envoi…', ok: 'Ajouté', erreur: 'Échec' }[it.status]}
                </span>
                {it.status === 'attente' && !running && (
                  <button onClick={() => setItems(items.filter((_, j) => j !== i))} className="text-slate-400 hover:text-red-600" aria-label="Retirer">✕</button>
                )}
              </li>
            ))}
          </ul>
        )}
        {items.some((i) => i.error) && (
          <div className="space-y-1 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
            {items.filter((i) => i.error).map((i) => <p key={i.file.name}>{i.error}</p>)}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="folder">Dossier</label>
            <input id="folder" list="folders" value={folder} onChange={(e) => setFolder(e.target.value)} className="input" />
            <datalist id="folders">{folders.map((f) => <option key={f} value={f} />)}</datalist>
          </div>
          {items.length <= 1 && (
            <div>
              <label className="label" htmlFor="title">Titre <span className="font-normal text-slate-400">(optionnel)</span></label>
              <input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex. : Catalogue MASC 2026" className="input" />
            </div>
          )}
        </div>
        <div>
          <label className="label" htmlFor="desc">Description <span className="font-normal text-slate-400">(optionnel)</span></label>
          <textarea id="desc" value={desc} onChange={(e) => setDesc(e.target.value)} rows={3}
            placeholder="À quoi sert ce document ? Dans quel cas l'utiliser ?" className="input" />
        </div>

        <button onClick={start} disabled={!items.length || !pending || running} className="btn-primary w-full py-3">
          {running ? 'Envoi en cours…' : items.length > 1 ? `Ajouter ${items.length} fichiers` : 'Ajouter à la base'}
        </button>
      </div>
    </div>
  );
}
