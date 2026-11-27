'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { KbEntry } from '@/lib/types';

export default function EditDocument({ entry }: { entry: KbEntry }) {
  const router = useRouter();
  const [isEditing, setIsEditing] = useState(false);
  const [title, setTitle] = useState(entry.title);
  const [desc, setDesc] = useState(entry.description);
  const [tags, setTags] = useState(entry.tags.join(', '));
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    await fetch('/api/override', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        relativePath: entry.relativePath,
        title,
        description: desc,
        tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
      }),
    });
    setSaving(false);
    setIsEditing(false);
    router.refresh();
  }

  if (!isEditing) {
    return (
      <div className="space-y-4 rounded-3xl bg-white p-6 shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-1">Description</div>
            <p className="text-slate-700">{entry.description || "Aucune description. Ajoutez-en une pour aider les autres à trouver ce document."}</p>
            {entry.tags.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1">
                {entry.tags.map(t => <span key={t} className="rounded-full bg-[#F7F6F3] px-2 py-1 text-xs font-medium text-slate-600">#{t}</span>)}
              </div>
            )}
          </div>
          <button onClick={() => setIsEditing(true)} className="rounded-full bg-[#F7F6F3] px-4 py-2 text-sm font-medium hover:bg-slate-200">
            ✏️ Modifier
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-3xl bg-white p-6 shadow-sm border border-slate-200">
      <div>
        <label className="text-sm font-bold text-slate-700">Titre du document</label>
        <input value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1 w-full rounded-xl border p-2" />
      </div>
      <div>
        <label className="text-sm font-bold text-slate-700">Description (à quoi sert ce document ?)</label>
        <textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={4} className="mt-1 w-full rounded-xl border p-2" placeholder="Ex: Ce guide explique comment configurer le scan vers mail..." />
      </div>
      <div>
        <label className="text-sm font-bold text-slate-700">Tags (séparés par des virgules)</label>
        <input value={tags} onChange={(e) => setTags(e.target.value)} className="mt-1 w-full rounded-xl border p-2" />
      </div>
      <div className="flex gap-2 justify-end">
        <button onClick={() => setIsEditing(false)} className="rounded-full px-4 py-2 text-sm font-medium">Annuler</button>
        <button onClick={save} disabled={saving} className="rounded-full bg-blue-600 px-6 py-2 text-sm font-medium text-white disabled:opacity-50">
          {saving ? 'Sauvegarde...' : '💾 Enregistrer'}
        </button>
      </div>
    </div>
  );
}