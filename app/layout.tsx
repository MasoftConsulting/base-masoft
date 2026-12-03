import './globals.css';
import { Inter } from 'next/font/google';
import { createClient } from '@/lib/supabase/server';
import Nav from '@/components/Nav';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });

export const metadata = {
  title: 'Base de connaissance · MASOFT',
  description: 'Trouver la solution en 3 secondes',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const user = data.user;

  return (
    <html lang="fr" className={inter.variable}>
      <body className="min-h-screen pb-16 font-sans">
        {user && (
          <div className="px-3 sm:px-6">
            <Nav email={user.email ?? ''} />
          </div>
        )}
        <main className={`mx-auto max-w-6xl px-4 sm:px-6 ${user ? 'mt-10' : ''}`}>{children}</main>
      </body>
    </html>
  );
}
