'use client';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';

const LINKS = [
  { href: '/', label: 'Accueil' },
  { href: '/browse', label: 'Documents' },
  { href: '/solutions', label: 'Diagnostics' },
  { href: '/favoris', label: 'Favoris' },
];

export default function Nav({ email, nom, admin }: { email: string; nom: string; admin: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href) || (href === '/browse' && pathname.startsWith('/f/')));

  async function logout() {
    await createClient().auth.signOut();
    router.replace('/login');
    router.refresh();
  }

  return (
    <nav className="sticky top-3 z-50 mx-auto mt-3 flex max-w-6xl items-center gap-2 rounded-full bg-white/90 px-2 py-2 shadow-card ring-1 ring-black/[0.03] backdrop-blur sm:top-4 sm:mt-4">
      <Link href="/" className="flex shrink-0 items-center gap-2.5 pl-3 pr-3 sm:pr-5" aria-label="MASOFT Consulting — accueil">
        <Image src="/logo-mark.png" alt="" width={569} height={267} priority className="h-[18px] w-auto" />
        <span className="hidden leading-none sm:block">
          <span className="block text-[13px] font-bold tracking-tight text-ink">MASOFT</span>
          <span className="block text-[10px] font-medium uppercase tracking-[0.12em] text-steel">Base de connaissance</span>
        </span>
      </Link>

      <div className="flex flex-1 items-center gap-1 overflow-x-auto text-sm font-medium text-slate-600">
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            aria-current={isActive(l.href) ? 'page' : undefined}
            className={`shrink-0 rounded-full px-3.5 py-2 transition sm:px-4 ${isActive(l.href) ? 'bg-ink text-white' : 'hover:bg-slate-100'}`}
          >
            {l.label}
          </Link>
        ))}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {admin && (
          <>
            <Link href="/upload" className="btn-ghost hidden px-4 py-2 md:inline-flex">Ajouter un document</Link>
            <Link href="/new" className="btn-primary px-4 py-2">
              <span aria-hidden>+</span> <span className="hidden sm:inline">Nouvelle solution</span>
            </Link>
          </>
        )}

        <div className="relative">
          <button
            onClick={() => setOpen((o) => !o)}
            className="grid h-9 w-9 place-items-center rounded-full bg-brand-50 text-sm font-bold uppercase text-brand-700 ring-1 ring-inset ring-brand-100 hover:bg-brand-100"
            aria-label="Mon compte"
            aria-expanded={open}
          >
            {(nom || email).slice(0, 1)}
          </button>
          {open && (
            <>
              <button className="fixed inset-0 cursor-default" aria-hidden tabIndex={-1} onClick={() => setOpen(false)} />
              <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-white p-2 shadow-lift ring-1 ring-black/5">
                <div className="border-b border-slate-100 px-3 pb-2.5 pt-1.5">
                  <div className="truncate text-sm font-semibold text-ink">{nom || email.split('@')[0]}</div>
                  <div className="truncate text-xs text-slate-500">{email}</div>
                </div>
                <Link href="/compte" onClick={() => setOpen(false)} className="mt-1 block rounded-xl px-3 py-2 text-sm hover:bg-slate-50">
                  Mon compte
                </Link>
                {admin && (
                  <div className="my-1 border-y border-slate-100 py-1">
                    <div className="px-3 pb-1 pt-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">Administration</div>
                    {[
                      ['/admin', 'Tableau de bord'],
                      ['/admin/utilisateurs', 'Utilisateurs'],
                      ['/admin/groupes', 'Groupes d’accès'],
                      ['/admin/activite', 'Activité'],
                      ['/admin/recherches', 'Recherches sans résultat'],
                      ['/admin/corbeille', 'Corbeille'],
                      ['/admin/sauvegarde', 'Sauvegarde'],
                    ].map(([href, label]) => (
                      <Link key={href} href={href} onClick={() => setOpen(false)} className="block rounded-xl px-3 py-2 text-sm hover:bg-slate-50">
                        {label}
                      </Link>
                    ))}
                  </div>
                )}
                {admin && (
                  <Link href="/upload" onClick={() => setOpen(false)} className="block rounded-xl px-3 py-2 text-sm hover:bg-slate-50 md:hidden">
                    Ajouter un document
                  </Link>
                )}
                <button onClick={logout} className="w-full rounded-xl px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50">
                  Se déconnecter
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
