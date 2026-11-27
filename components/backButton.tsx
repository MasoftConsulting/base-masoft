'use client';
import { useRouter } from 'next/navigation';

export default function BackButton() {
  const router = useRouter();
  return (
    <button 
      onClick={() => router.back()} 
      className="mb-6 inline-flex items-center text-sm font-medium text-slate-500 hover:text-[#1A1A1A] transition"
    >
      ← Retour
    </button>
  );
}