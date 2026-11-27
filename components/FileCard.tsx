import Link from 'next/link';
import type { KbEntry } from '@/lib/types';

const ICONS: Record<string, string> = {
  pdf: '📕', docx: '📘', xlsx: '📗', html: '🌐', png: '🖼️', jpg: '🖼️', mp4: '🎬', zip: '🗜️', unknown: '📄',
};

export default function FileCard({ entry, matchedTags }: { entry: KbEntry; matchedTags: string[] }) {
  // On crée un petit extrait du contenu (max 120 caractères)
  const snippet = entry.content && entry.content.length > 50 
    ? entry.content.slice(0, 120) + '...' 
    : entry.description;

  return (
    <Link href={`/f/${entry.id}`} className="block border-b border-slate-100 py-4 last:border-0 hover:bg-slate-50 transition rounded-xl px-2">
      <div className="flex items-center justify-between">
        <div className="min-w-0 flex-1 pr-4">
          <div className="text-xs font-semibold text-blue-600">{entry.ext ? entry.ext.toUpperCase() : 'DOSSIER'}</div>
          <div className="mt-1 font-medium text-[#1A1A1A]">{entry.title}</div>
          
          {/* L'extrait de contenu */}
          {snippet && (
            <div className="mt-1 text-xs text-slate-500 line-clamp-2 italic">
              "{snippet}"
            </div>
          )}
          
          {matchedTags.length > 0 && (
             <div className="mt-2 flex gap-1">
               {matchedTags.map(t => <span key={t} className="text-[10px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-500">#{t}</span>)}
             </div>
          )}
        </div>
        <div className="flex items-center gap-4 shrink-0">
          <div className="rounded-full bg-[#F0F0F0] px-4 py-1.5 text-sm font-medium text-[#1A1A1A]">
            Ouvrir
          </div>
        </div>
      </div>
    </Link>
  );
}