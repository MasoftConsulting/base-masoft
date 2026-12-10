import './globals.css';
import { Inter } from 'next/font/google';
import { getSession } from '@/lib/auth';
import Nav from '@/components/Nav';
import Toaster from '@/components/Toaster';
import { RoleProvider } from '@/components/Role';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });

export const metadata = {
  title: 'Base de connaissance · MASOFT',
  description: 'Trouver la solution en 3 secondes',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  // Mot de passe à changer : seul l'écran « première connexion » est accessible, sans menu
  const user = session?.user.app_metadata?.changer_mot_de_passe ? null : session?.user;

  return (
    <html lang="fr" className={inter.variable}>
      <body className="min-h-screen pb-16 font-sans">
        <RoleProvider admin={session?.profil.role === 'admin'}>
        {user && session && (
          <div className="px-3 sm:px-6">
            <Nav email={session.profil.email} nom={session.profil.nom} admin={session.profil.role === 'admin'} />
          </div>
        )}
        <main className={`mx-auto max-w-6xl px-4 sm:px-6 ${user ? 'mt-10' : ''}`}>{children}</main>
        <Toaster />
        </RoleProvider>
      </body>
    </html>
  );
}
