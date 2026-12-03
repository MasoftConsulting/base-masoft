'use client';
import { useRouter } from 'next/navigation';

export default function BackButton({ label = 'Retour' }: { label?: string }) {
  const router = useRouter();
  return (
    <button
      onClick={() => router.back()}
      className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 transition hover:text-ink"
    >
      <span aria-hidden>←</span> {label}
    </button>
  );
}
