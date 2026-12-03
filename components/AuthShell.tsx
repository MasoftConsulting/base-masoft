import Image from 'next/image';
import Link from 'next/link';

/** Mise en page sobre des écrans hors connexion (mot de passe oublié…). */
export default function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-sand">
      <div className="flex min-h-full flex-col items-center justify-center px-6 py-12">
        <Link href="/login" aria-label="Retour à la connexion">
          <Image src="/logo-masoft.png" alt="MASOFT Consulting — Data Insight" width={674} height={569} priority className="h-20 w-auto" />
        </Link>
        <div className="card mt-8 w-full max-w-[420px] animate-fade-up p-8">{children}</div>
        <p className="mt-8 text-xs text-slate-400">© {new Date().getFullYear()} MASOFT Consulting · Data Insight</p>
      </div>
    </div>
  );
}
