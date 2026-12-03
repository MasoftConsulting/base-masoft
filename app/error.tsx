'use client';

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-md space-y-4 py-20 text-center">
      <h1 className="text-2xl font-bold">Une erreur est survenue</h1>
      <p className="text-sm text-slate-500">{error.message}</p>
      <button onClick={reset} className="btn-dark">Réessayer</button>
    </div>
  );
}
