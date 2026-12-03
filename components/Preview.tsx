'use client';
import { useEffect, useRef, useState } from 'react';
import type { KbEntry } from '@/lib/types';

export default function Preview({ entry, fileUrl }: { entry: KbEntry; fileUrl: string }) {
  const ext = entry.ext.toLowerCase();

  // === IMAGES ===
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp'].includes(ext)) {
    return (
      <div className="card p-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={fileUrl} alt={entry.title} className="mx-auto max-h-[75vh] w-full rounded-xl object-contain" />
      </div>
    );
  }

  // === PDF ===
  if (ext === 'pdf') {
    return <iframe src={fileUrl} className="h-[75vh] w-full card" title={entry.title} />;
  }

  // === VIDÉO ===
  if (['mp4', 'webm', 'ogg', 'mov'].includes(ext)) {
    return <video src={fileUrl} controls className="w-full rounded-3xl bg-black" />;
  }

  // === AUDIO ===
  if (['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac'].includes(ext)) {
    return (
      <div className="card p-8">
        <div className="mb-4 text-center text-4xl">🎵</div>
        <audio src={fileUrl} controls className="w-full" />
      </div>
    );
  }

  // === WORD (.docx) ===
  if (ext === 'docx') {
    return <DocxPreview fileUrl={fileUrl} />;
  }

  // === EXCEL (.xlsx / .xls) ===
  if (['xlsx', 'xls', 'ods'].includes(ext)) {
    return <XlsxPreview fileUrl={fileUrl} />;
  }

  // === ZIP ===
  if (ext === 'zip') {
    return <ZipPreview fileUrl={fileUrl} />;
  }

  // === HTML ===
  if (['html', 'htm'].includes(ext)) {
    return <HtmlPreview fileUrl={fileUrl} title={entry.title} />;
  }

  // === TEXTE (.txt, .md, .json, .xml, .csv, .log, .html) ===
  if (['txt', 'md', 'markdown', 'json', 'xml', 'csv', 'log', 'yml', 'yaml', 'ini', 'conf'].includes(ext)) {
    return <TextPreview fileUrl={fileUrl} />;
  }

  // === FALLBACK ===
  return (
    <div className="rounded-3xl border-2 border-dashed border-slate-200 bg-white p-12 text-center">
      <div className="mb-2 text-4xl">📎</div>
      <p className="text-slate-500">
        L'aperçu de ce format (<strong>.{ext}</strong>) n'est pas encore disponible.
      </p>
      <p className="mt-2 text-sm text-slate-400">Utilisez « Ouvrir » ou « Télécharger » ci-dessus.</p>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// DOCX — rendu avec docx-preview
// ═══════════════════════════════════════════════════════════════
function DocxPreview({ fileUrl }: { fileUrl: string }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const { renderAsync } = await import('docx-preview');
        const res = await fetch(fileUrl);
        if (!res.ok) throw new Error('Fichier introuvable');
        const blob = await res.blob();
        if (cancelled || !containerRef.current) return;
        await renderAsync(blob, containerRef.current, undefined, {
          className: 'docx-preview',
          inWrapper: true,
          ignoreWidth: false,
          ignoreHeight: false,
          breakPages: true,
          ignoreFonts: false,
        });
        if (!cancelled) setLoading(false);
      } catch (e: any) {
        if (!cancelled) {
          setError(e.message || 'Impossible de prévisualiser ce document Word.');
          setLoading(false);
        }
      }
    }
    load();
    return () => { cancelled = true; };
  }, [fileUrl]);

  if (error) {
    return (
      <div className="rounded-3xl border-2 border-dashed border-red-200 bg-red-50 p-8 text-center text-red-700">
        {error}
      </div>
    );
  }

  return (
    <div className="card overflow-hidden">
      {loading && <div className="p-8 text-center text-slate-500">Chargement du document Word…</div>}
      <div
        ref={containerRef}
        className="overflow-auto max-h-[75vh] p-6"
        style={{ display: loading ? 'none' : 'block' }}
      />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// XLSX — rendu avec xlsx (SheetJS)
// ═══════════════════════════════════════════════════════════════
function XlsxPreview({ fileUrl }: { fileUrl: string }) {
  const [sheets, setSheets] = useState<{ name: string; html: string }[]>([]);
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const XLSX = await import('xlsx');
        const res = await fetch(fileUrl);
        if (!res.ok) throw new Error('Fichier introuvable');
        const buf = await res.arrayBuffer();
        const wb = XLSX.read(buf, { type: 'array' });
        if (cancelled) return;
        const rendered = wb.SheetNames.map((name) => ({
          name,
          html: XLSX.utils.sheet_to_html(wb.Sheets[name]),
        }));
        setSheets(rendered);
        setLoading(false);
      } catch (e: any) {
        if (!cancelled) {
          setError(e.message || 'Impossible de prévisualiser ce classeur.');
          setLoading(false);
        }
      }
    }
    load();
    return () => { cancelled = true; };
  }, [fileUrl]);

  if (error) return <div className="rounded-3xl border-2 border-dashed border-red-200 bg-red-50 p-8 text-center text-red-700">{error}</div>;
  if (loading) return <div className="card p-8 text-center text-slate-500">Chargement du classeur Excel…</div>;
  if (!sheets.length) return <div className="card p-8 text-center text-slate-500">Aucune feuille trouvée.</div>;

  return (
    <div className="card overflow-hidden">
      {sheets.length > 1 && (
        <div className="flex gap-1 overflow-x-auto border-b bg-slate-50 px-2 py-1">
          {sheets.map((s, i) => (
            <button
              key={s.name}
              onClick={() => setActive(i)}
              className={`shrink-0 rounded-md px-3 py-1 text-sm font-medium transition ${
                i === active ? 'bg-white text-[#1A1A1A] shadow-sm' : 'text-slate-500 hover:bg-white/60'
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>
      )}
      <div
        className="overflow-auto max-h-[72vh] p-4 [&_table]:border-collapse [&_td]:border [&_td]:border-slate-200 [&_td]:px-2 [&_td]:py-1 [&_td]:text-sm [&_th]:border [&_th]:border-slate-200 [&_th]:bg-slate-50 [&_th]:px-2 [&_th]:py-1 [&_th]:text-left [&_th]:text-sm [&_th]:font-semibold"
        dangerouslySetInnerHTML={{ __html: sheets[active].html }}
      />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// ZIP — liste du contenu avec jszip
// ═══════════════════════════════════════════════════════════════
function ZipPreview({ fileUrl }: { fileUrl: string }) {
  const [files, setFiles] = useState<{ name: string; size: number; dir: boolean }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const JSZip = (await import('jszip')).default;
        const res = await fetch(fileUrl);
        if (!res.ok) throw new Error('Fichier introuvable');
        const blob = await res.blob();
        const zip = await JSZip.loadAsync(blob);
        if (cancelled) return;
        const list = Object.values(zip.files).map((f: any) => ({
          name: f.name,
          size: f._data?.uncompressedSize ?? 0,
          dir: f.dir,
        }));
        setFiles(list);
        setLoading(false);
      } catch (e: any) {
        if (!cancelled) {
          setError(e.message || 'Impossible de lire cette archive.');
          setLoading(false);
        }
      }
    }
    load();
    return () => { cancelled = true; };
  }, [fileUrl]);

  if (error) return <div className="rounded-3xl border-2 border-dashed border-red-200 bg-red-50 p-8 text-center text-red-700">{error}</div>;
  if (loading) return <div className="card p-8 text-center text-slate-500">Analyse de l'archive…</div>;

  const totalSize = files.reduce((sum, f) => sum + (f.dir ? 0 : f.size), 0);

  return (
    <div className="card overflow-hidden">
      <div className="border-b bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-600">
        Contenu de l'archive — {files.length} élément{files.length > 1 ? 's' : ''}, {formatBytes(totalSize)}
      </div>
      <ul className="max-h-[70vh] divide-y overflow-auto">
        {files.map((f) => (
          <li key={f.name} className="flex items-center justify-between px-4 py-2 text-sm hover:bg-slate-50">
            <span className="flex min-w-0 items-center gap-2">
              <span>{f.dir ? '📁' : '📄'}</span>
              <span className="truncate">{f.name}</span>
            </span>
            {!f.dir && <span className="ml-4 shrink-0 text-xs text-slate-400">{formatBytes(f.size)}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// TEXTE — .txt, .csv, .md, .json...
// ═══════════════════════════════════════════════════════════════
function TextPreview({ fileUrl }: { fileUrl: string }) {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetch(fileUrl)
      .then((r) => { if (!r.ok) throw new Error('Fichier introuvable'); return r.text(); })
      .then((t) => { if (!cancelled) { setText(t); setLoading(false); } })
      .catch((e) => { if (!cancelled) { setError(e.message); setLoading(false); } });
    return () => { cancelled = true; };
  }, [fileUrl]);

  if (error) return <div className="rounded-3xl border-2 border-dashed border-red-200 bg-red-50 p-8 text-center text-red-700">{error}</div>;
  if (loading) return <div className="card p-8 text-center text-slate-500">Chargement…</div>;

  return (
    <pre className="max-h-[75vh] overflow-auto card p-6 text-sm font-mono whitespace-pre-wrap break-words">
      {text.slice(0, 200000) /* Limite à 200 Ko pour éviter de bloquer le navigateur */}
    </pre>
  );
}

// ═══════════════════════════════════════════════════════════════
// HTML — Supabase Storage sert le HTML en texte brut : rendu via srcDoc, scripts désactivés
// ═══════════════════════════════════════════════════════════════
function HtmlPreview({ fileUrl, title }: { fileUrl: string; title: string }) {
  const [html, setHtml] = useState<string | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let cancelled = false;
    fetch(fileUrl)
      .then((r) => { if (!r.ok) throw new Error('Fichier introuvable'); return r.text(); })
      .then((t) => { if (!cancelled) setHtml(t); })
      .catch((e) => { if (!cancelled) setError(e.message); });
    return () => { cancelled = true; };
  }, [fileUrl]);

  if (error) return <div className="rounded-3xl border-2 border-dashed border-red-200 bg-red-50 p-8 text-center text-red-700">{error}</div>;
  if (html === null) return <div className="card p-8 text-center text-slate-500">Chargement…</div>;
  return <iframe srcDoc={html} sandbox="" className="card h-[75vh] w-full" title={title} />;
}

function formatBytes(bytes: number) {
  if (!bytes) return '0 o';
  const k = 1024;
  const sizes = ['o', 'Ko', 'Mo', 'Go'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}