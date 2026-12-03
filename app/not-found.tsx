import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md space-y-4 py-20 text-center">
      <div className="text-6xl font-bold text-muted">404</div>
      <h1 className="text-2xl font-bold">Introuvable</h1>
      <p className="text-slate-500">Ce document ou cette solution n'existe pas, ou a été supprimé.</p>
      <Link href="/" className="btn-dark">Retour à l'accueil</Link>
    </div>
  );
}
