'use client';
import { notifierSucces } from '@/components/Toaster';
import { useState } from 'react';

/** Changement du mot de passe de l'utilisateur connecté. */
export default function PasswordForm({ onDone, submitLabel = 'Changer le mot de passe' }: {
  onDone?: () => void; submitLabel?: string;
}) {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (pw.length < 8) return setMsg({ ok: false, text: 'Le mot de passe doit contenir au moins 8 caractères.' });
    if (pw !== pw2) return setMsg({ ok: false, text: 'Les deux mots de passe ne correspondent pas.' });
    setBusy(true);
    // Par le serveur : il lève aussi l'obligation de changer le mot de passe à la première connexion
    const r = await fetch('/api/compte/mot-de-passe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: pw }),
    });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setMsg({ ok: false, text: typeof d.error === 'string' ? d.error : 'Changement impossible' });
    setPw('');
    setPw2('');
    setMsg({ ok: true, text: 'Mot de passe mis à jour.' });
    notifierSucces('Mot de passe mis à jour.');
    onDone?.();
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div>
        <label className="label" htmlFor="pw">Nouveau mot de passe</label>
        <input id="pw" type={show ? 'text' : 'password'} autoComplete="new-password" value={pw}
          onChange={(e) => setPw(e.target.value)} placeholder="8 caractères minimum" className="input" />
      </div>
      <div>
        <label className="label" htmlFor="pw2">Confirmation</label>
        <input id="pw2" type={show ? 'text' : 'password'} autoComplete="new-password" value={pw2}
          onChange={(e) => setPw2(e.target.value)} className="input" />
      </div>
      <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
        <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="accent-brand-600" />
        Afficher les mots de passe
      </label>
      {msg && (
        <p role="status" className={`rounded-xl px-4 py-3 text-sm ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>
          {msg.text}
        </p>
      )}
      <button type="submit" disabled={busy} className="btn-primary">{busy ? 'Enregistrement…' : submitLabel}</button>
    </form>
  );
}
