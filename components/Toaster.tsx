'use client';
import { useEffect, useState } from 'react';

// Message de confirmation affiché en bas de l'écran après une opération réussie.
// Il reste visible même si l'opération change de page (le Toaster est dans le layout).
const EVENEMENT = 'masoft:succes';

export function notifierSucces(message: string) {
  window.dispatchEvent(new CustomEvent(EVENEMENT, { detail: message }));
}

type Message = { id: number; texte: string };

export default function Toaster() {
  const [messages, setMessages] = useState<Message[]>([]);

  useEffect(() => {
    let n = 0;
    function recevoir(e: Event) {
      const id = ++n;
      setMessages((l) => [...l.slice(-2), { id, texte: (e as CustomEvent<string>).detail }]);
      setTimeout(() => setMessages((l) => l.filter((m) => m.id !== id)), 4500);
    }
    window.addEventListener(EVENEMENT, recevoir);
    return () => window.removeEventListener(EVENEMENT, recevoir);
  }, []);

  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex flex-col items-center gap-2 px-4">
      {messages.map((m) => (
        <div
          key={m.id}
          role="status"
          className="pointer-events-auto flex max-w-md animate-fade-up items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-sm font-medium text-white shadow-lift"
        >
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-xs">✓</span>
          <span>{m.texte}</span>
          <button
            onClick={() => setMessages((l) => l.filter((x) => x.id !== m.id))}
            aria-label="Fermer"
            className="ml-1 text-white/60 transition hover:text-white"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
