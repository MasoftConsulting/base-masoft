export default function Loading() {
  return (
    <div className="animate-pulse space-y-6" aria-busy aria-label="Chargement">
      <div className="h-10 w-72 rounded-2xl bg-sand-dark" />
      <div className="h-16 rounded-3xl bg-white" />
      <div className="grid gap-4 md:grid-cols-2">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-40 rounded-3xl bg-white" />)}
      </div>
    </div>
  );
}
