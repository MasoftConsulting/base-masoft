import Link from 'next/link';
import { loadKb, loadSolutions } from '@/lib/kb';
import SearchExperience from '@/components/SearchExperience';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const kb = loadKb();
  const solutions = loadSolutions();
  
  const stats = {
    docs: kb.entries.filter((e) => e.kind !== 'folder').length,
    folders: [...new Set(kb.entries.map((e) => e.folder))].length,
    sols: solutions.length,
    described: kb.entries.filter((e) => e.description).length,
  };

  return (
    <div className="space-y-10">
      <header className="space-y-4">
        <div className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-600 shadow-sm">
          <span className="h-2 w-2 rounded-full bg-blue-500"></span>
          Tableau de bord
        </div>
        
        <h1 className="text-6xl font-bold tracking-tight text-[#1A1A1A]">
          Base de<br />
          <span className="text-[#8C8C8C]">connaissance</span>
        </h1>
        
        <p className="text-slate-500 text-lg">
          Vous avez {stats.docs} documents et {stats.sols} solutions à portée de main.
        </p>
      </header>

      {/* Cartes de stats cliquables */}
      <div className="grid grid-cols-4 gap-4">
        <Link href="/browse" className="rounded-3xl bg-white p-6 shadow-[0_2px_10px_rgba(0,0,0,0.02)] hover:shadow-md transition">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Documents</div>
          <div className="mt-2 text-4xl font-bold text-[#1A1A1A]">{stats.docs}</div>
          <div className="mt-1 text-xs text-slate-400">Cliquez pour parcourir</div>
        </Link>
        <Link href="/browse" className="rounded-3xl bg-white p-6 shadow-[0_2px_10px_rgba(0,0,0,0.02)] hover:shadow-md transition">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Dossiers</div>
          <div className="mt-2 text-4xl font-bold text-[#1A1A1A]">{stats.folders}</div>
          <div className="mt-1 text-xs text-slate-400">Catégories</div>
        </Link>
        <Link href="/solutions" className="rounded-3xl bg-white p-6 shadow-[0_2px_10px_rgba(0,0,0,0.02)] hover:shadow-md transition">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Diagnostics</div>
          <div className="mt-2 text-4xl font-bold text-[#1A1A1A]">{stats.sols}</div>
          <div className="mt-1 text-xs text-slate-400">Solutions actives</div>
        </Link>
        <div className="rounded-3xl bg-white p-6 shadow-[0_2px_10px_rgba(0,0,0,0.02)]">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Décrits</div>
          <div className="mt-2 text-4xl font-bold text-[#1A1A1A]">{stats.described}/{stats.docs}</div>
          <div className="mt-1 text-xs text-slate-400">Fiches enrichies</div>
        </div>
      </div>

      <div className="mt-8">
        <h2 className="text-xl font-bold mb-4">Recherche rapide</h2>
        <SearchExperience entries={kb.entries} solutions={solutions} />
      </div>
    </div>
  );
}