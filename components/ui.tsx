import type { FileKind } from '@/lib/types';

const KIND_STYLE: Record<string, { label: string; cls: string }> = {
  pdf: { label: 'PDF', cls: 'bg-red-50 text-red-700' },
  docx: { label: 'Word', cls: 'bg-brand-50 text-brand-700' },
  xlsx: { label: 'Excel', cls: 'bg-emerald-50 text-emerald-700' },
  html: { label: 'HTML', cls: 'bg-orange-50 text-orange-700' },
  png: { label: 'Image', cls: 'bg-violet-50 text-violet-700' },
  jpg: { label: 'Image', cls: 'bg-violet-50 text-violet-700' },
  mp4: { label: 'Vidéo', cls: 'bg-pink-50 text-pink-700' },
  zip: { label: 'Archive', cls: 'bg-amber-50 text-amber-700' },
  txt: { label: 'Texte', cls: 'bg-slate-100 text-slate-700' },
  unknown: { label: 'Fichier', cls: 'bg-slate-100 text-slate-600' },
};

export const kindLabel = (k: FileKind | string) => (KIND_STYLE[k] ?? KIND_STYLE.unknown).label;

/** Petit badge « Confidentiel » (documents visibles par les seuls admins). */
export function ConfidentielBadge() {
  return (
    <span title="Visible seulement par les administrateurs" className="shrink-0 rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-700">
      🔒 Confidentiel
    </span>
  );
}

export function KindBadge({ kind, className = '' }: { kind: FileKind | string; className?: string }) {
  const s = KIND_STYLE[kind] ?? KIND_STYLE.unknown;
  return (
    <span className={`inline-flex shrink-0 items-center rounded-lg px-2 py-1 text-[11px] font-bold uppercase tracking-wide ${s.cls} ${className}`}>
      {s.label}
    </span>
  );
}

export function Tag({ children, active = false }: { children: React.ReactNode; active?: boolean }) {
  return (
    <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium ${active ? 'bg-brand-50 text-brand-700' : 'bg-sand text-slate-500'}`}>
      #{children}
    </span>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-3xl border-2 border-dashed border-slate-200 px-6 py-14 text-center">
      <p className="font-semibold text-slate-700">{title}</p>
      {children && <div className="mt-2 text-sm text-slate-500">{children}</div>}
    </div>
  );
}

export function PageHeader({ eyebrow, title, subtitle, actions }: {
  eyebrow?: string; title: string; subtitle?: React.ReactNode; actions?: React.ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-2">
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
        {subtitle && <p className="text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
    </header>
  );
}

export function formatBytes(bytes: number) {
  if (!bytes) return '0 o';
  const k = 1024;
  const sizes = ['o', 'Ko', 'Mo', 'Go'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

/** Date et heure, dans le fuseau du navigateur (à utiliser dans un composant client). */
export const formatDateHeure = (iso: string) =>
  new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
