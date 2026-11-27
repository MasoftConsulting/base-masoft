import './globals.css';
import Link from 'next/link';

export const metadata = {
  title: 'Base de connaissance · MASOFT',
  description: 'Trouver la solution en 3 secondes',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className="min-h-screen pb-12">
        <nav className="sticky top-4 z-50 mx-auto mt-4 flex max-w-5xl items-center justify-between rounded-full bg-white px-2 py-2 shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
          
          {/* LOGO MASC CLIQUABLE */}
          <Link href="/" className="flex items-center gap-1 pl-4 pr-6 hover:opacity-70 transition">
            <span className="text-sm font-bold tracking-tight">MASC</span>
          </Link>
          
          <div className="flex flex-1 items-center gap-1 text-sm font-medium text-slate-600">
            <Link href="/" className="rounded-full bg-[#1A1A1A] px-4 py-2 text-white">
              Tableau de bord
            </Link>
            <Link href="/browse" className="rounded-full px-4 py-2 hover:bg-slate-100 transition">
              Documents
            </Link>
            <Link href="/solutions" className="rounded-full px-4 py-2 hover:bg-slate-100 transition">
              Diagnostics
            </Link>
          </div>

          <div className="flex items-center gap-2 pr-2">
            <Link href="/upload" className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 transition">
              📎 Uploader
            </Link>
            <Link href="/new" className="flex items-center gap-2 rounded-full bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition">
              <span>➕</span> Nouvelle Solution
            </Link>
          </div>
        </nav>

        <main className="mx-auto mt-12 max-w-5xl px-6">
          {children}
        </main>
      </body>
    </html>
  );
}