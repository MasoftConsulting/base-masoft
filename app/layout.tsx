import './globals.css';
import { Inter } from 'next/font/google';
import { getSession } from '@/lib/auth';
import Nav from '@/components/Nav';
import Toaster from '@/components/Toaster';
import { RoleProvider } from '@/components/Role';
import Link from 'next/link';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });

export const metadata = {
  title: 'Base de connaissance · MASOFT',
  description: 'Trouver la solution en 3 secondes',
};

/** Rappel pour l'admin : pas de sauvegarde depuis plus de 7 jours. Renvoie le message, ou null. */
async function rappelSauvegarde(session: NonNullable<Awaited<ReturnType<typeof getSession>>>) {
  if (session.profil.role !== 'admin') return null;
  const { data, error } = await session.supabase.from('sauvegardes').select('cree_le').order('cree_le', { ascending: false }).limit(1).maybeSingle();
  if (error) return null;
  if (!data) return 'Aucune sauvegarde de la base n’a encore été faite.';
  const jours = Math.floor((Date.now() - new Date(data.cree_le).getTime()) / 86_400_000);
  return jours > 7 ? `Dernière sauvegarde de la base il y a ${jours} jours.` : null;
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  // Mot de passe à changer : seul l'écran « première connexion » est accessible, sans menu
  const user = session?.user.app_metadata?.changer_mot_de_passe ? null : session?.user;
  const rappel = user && session ? await rappelSauvegarde(session) : null;

  return (
    <html lang="fr" className={inter.variable}>
      <body className="min-h-screen pb-16 font-sans">
        <RoleProvider admin={session?.profil.role === 'admin'}>
        {user && session && (
          <div className="px-3 sm:px-6">
            <Nav email={session.profil.email} nom={session.profil.nom} admin={session.profil.role === 'admin'} />
          </div>
        )}
        {rappel && (
          <div className="mx-auto mt-4 max-w-6xl px-4 sm:px-6">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-inset ring-amber-200">
              <span>⚠ {rappel}</span>
              <Link href="/admin/sauvegarde" className="font-semibold underline-offset-2 hover:underline">Télécharger une sauvegarde →</Link>
            </p>
          </div>
        )}
        <main className={`mx-auto max-w-6xl px-4 sm:px-6 ${user ? 'mt-10' : ''}`}>{children}</main>
        <Toaster />
        </RoleProvider>
      </body>
    </html>
  );
}
