'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import BackButton from '@/components/BackButton';

export default function UploadPage() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [uploading, setUploading] = useState(false);

  async function handleUpload() {
    if (!file) return;
    setUploading(true);
    
    const form = new FormData();
    form.append('files', file);
    const r = await fetch('/api/upload', { method: 'POST', body: form });
    const data = await r.json();
    
    if (r.ok && data.files.length > 0) {
      await fetch('/api/override', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          relativePath: data.files[0].relativePath,
          title: title || file.name,
          description: desc,
        }),
      });
      
      await fetch('/api/reindex', { method: 'POST' });
      router.push('/browse');
      router.refresh();
    } else {
      alert('Erreur lors de l\'upload');
      setUploading(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-6 bg-white p-8 rounded-3xl shadow-sm mt-10">
      <BackButton />

      <header>
        <h1 className="text-2xl font-bold">📎 Ajouter un document</h1>
        <p className="text-sm text-slate-500 mt-1">Uploadez un catalogue, un PDF ou une image dans votre base.</p>
      </header>

      <label className="block border-2 border-dashed border-slate-200 rounded-2xl p-8 text-center hover:bg-slate-50 cursor-pointer">
        <span className="text-sm font-medium text-slate-600">{file ? file.name : "Cliquez pour choisir un fichier"}</span>
        <input type="file" className="hidden" onChange={(e) => setFile(e.target.files?.[0] || null)} />
      </label>

      <div className="space-y-4">
        <div>
          <label className="text-sm font-bold">Titre (optionnel)</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex: Catalogue MASC 2026" className="mt-1 w-full rounded-xl border border-slate-200 p-3" />
        </div>
        <div>
          <label className="text-sm font-bold">Description (optionnel)</label>
          <textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={3} className="mt-1 w-full rounded-xl border border-slate-200 p-3" />
        </div>
      </div>

      <button onClick={handleUpload} disabled={!file || uploading} className="w-full rounded-full bg-blue-600 py-3 font-medium text-white disabled:opacity-50">
        {uploading ? 'Envoi en cours...' : 'Ajouter à ma base'}
      </button>
    </div>
  );
}