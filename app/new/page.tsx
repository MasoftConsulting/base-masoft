'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import BackButton from '@/components/BackButton';

export default function NewSolutionPage() {
  const router = useRouter();
  const [symptom, setSymptom] = useState('');
  const [category, setCategory] = useState('Divers');
  const [keywords, setKeywords] = useState('');
  const [steps, setSteps] = useState<string[]>(['']);
  const [files, setFiles] = useState<any[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  async function handleFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const list = e.target.files;
    if (!list?.length) return;
    setUploading(true);
    const form = new FormData();
    [...list].forEach((f) => form.append('files', f));
    const r = await fetch('/api/upload', { method: 'POST', body: form });
    const data = await r.json();
    setUploading(false);
    if (r.ok) setFiles((prev) => [...prev, ...data.files]);
    else setError(data.error ?? 'Upload échoué');
  }

  async function save() {
    setError('');
    const r = await fetch('/api/articles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        symptom,
        category,
        keywords: keywords.split(',').map((s) => s.trim()).filter(Boolean),
        steps: steps.filter((s) => s.trim()),
        files: files.map((f) => f.relativePath),
      }),
    });
    if (!r.ok) {
      const d = await r.json();
      setError(JSON.stringify(d.error));
      return;
    }
    await fetch('/api/reindex', { method: 'POST' }).catch(() => {});
    router.push('/solutions');
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-2xl space-y-8 bg-white p-8 rounded-3xl shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
      <BackButton />

      <header>
        <h1 className="text-3xl font-bold">➕ Nouvelle Solution</h1>
        <p className="text-slate-500 text-sm mt-2">Documentez un problème et sa solution pour ne plus jamais le chercher.</p>
      </header>

      <label className="block space-y-2">
        <span className="text-sm font-bold text-slate-700">1. Quel est le problème ? (Symptôme)</span>
        <input
          value={symptom}
          onChange={(e) => setSymptom(e.target.value)}
          placeholder="Ex : L'utilisateur ne peut pas scanner vers son mail"
          className="w-full rounded-xl border border-slate-200 bg-[#F7F6F3] px-4 py-3 text-lg outline-none focus:ring-2 focus:ring-blue-500"
        />
      </label>

      <div className="grid grid-cols-2 gap-4">
        <label className="block space-y-2">
          <span className="text-sm font-bold text-slate-700">2. Catégorie</span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-[#F7F6F3] px-4 py-3 outline-none"
          >
            {['Divers', 'Authentification', 'Scan', 'Impression', 'Sécurité', 'Cloud', 'Réseau'].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="block space-y-2">
          <span className="text-sm font-bold text-slate-700">Mots-clés (recherche)</span>
          <input
            value={keywords}
            onChange={(e) => setKeywords(e.target.value)}
            placeholder="Ex: scan, mail, smtp"
            className="w-full rounded-xl border border-slate-200 bg-[#F7F6F3] px-4 py-3 outline-none"
          />
        </label>
      </div>

      <div className="space-y-2">
        <span className="text-sm font-bold text-slate-700">3. Comment résoudre le problème ? (Étapes)</span>
        {steps.map((s, i) => (
          <div key={i} className="flex gap-2 items-center">
            <span className="font-bold text-slate-400 w-6 text-center">{i + 1}.</span>
            <input
              value={s}
              onChange={(e) => {
                const c = [...steps];
                c[i] = e.target.value;
                setSteps(c);
              }}
              className="flex-1 rounded-xl border border-slate-200 bg-[#F7F6F3] px-4 py-3 outline-none"
              placeholder={`Étape ${i + 1}...`}
            />
            <button onClick={() => setSteps(steps.filter((_, j) => j !== i))} className="text-slate-400 hover:text-red-500 px-2 font-bold">✕</button>
          </div>
        ))}
        <button onClick={() => setSteps([...steps, ''])} className="text-sm font-medium text-blue-600 hover:underline">
          + Ajouter une étape
        </button>
      </div>

      <div className="space-y-2">
        <span className="text-sm font-bold text-slate-700">4. Fichiers joints (Captures, PDFs...)</span>
        <input type="file" multiple onChange={handleFiles} className="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-[#1A1A1A] file:text-white hover:file:bg-slate-800" />
        {uploading && <p className="text-sm text-blue-600">Envoi en cours...</p>}
        <ul className="space-y-2 mt-2">
          {files.map((f) => (
            <li key={f.id} className="flex items-center justify-between rounded-xl bg-[#F7F6F3] px-4 py-2 text-sm border border-slate-100">
              <span>📎 {f.originalName}</span>
              <button onClick={() => setFiles(files.filter((x) => x.id !== f.id))} className="text-slate-400 hover:text-red-500 font-bold">✕</button>
            </li>
          ))}
        </ul>
      </div>

      {error && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}

      <div className="flex gap-4 pt-4 border-t border-slate-100">
        <button onClick={() => router.back()} className="rounded-full px-6 py-3 font-medium text-slate-600 hover:bg-slate-100">Annuler</button>
        <button onClick={save} disabled={!symptom || steps.every((s) => !s.trim())} className="rounded-full bg-blue-600 px-8 py-3 font-medium text-white shadow-md hover:bg-blue-700 disabled:opacity-50 transition">
          💾 Enregistrer la solution
        </button>
      </div>
    </div>
  );
}