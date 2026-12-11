'use client';
import { notifierSucces } from '@/components/Toaster';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motDePasseParDefaut } from '@/lib/mot-de-passe';
import { EmptyState, formatDate } from '@/components/ui';

export interface Ligne {
  id: string;
  email: string;
  nom: string;
  role: 'admin' | 'membre';
  creeLe: string;
  derniereConnexion: string | null;
  /** Résumé des accès d'un membre, ex. « 2 dossiers · 1 solution » ('' si rien). */
  acces: string;
  /** Groupes d'accès dont le membre fait partie. */
  groupes: string[];
}

async function call(url: string, init: RequestInit) {
  const r = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...init });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    const fe = d.error?.fieldErrors;
    throw new Error(fe ? Object.values(fe).flat().join(' · ') : typeof d.error === 'string' ? d.error : 'Opération impossible');
  }
  return d;
}

/** Encadré affichant un mot de passe temporaire, à transmettre à l'utilisateur. */
type Envoi = { envoye: boolean; erreur: string | null } | null;

function Identifiants({ email, password, envoi, onClose }: { email: string; password: string; envoi: Envoi; onClose: () => void }) {
  const [copie, setCopie] = useState(false);
  const texte = `Base de connaissance MASOFT\n${location.origin}\nEmail : ${email}\nMot de passe : ${password}`;
  return (
    <div className="rounded-2xl bg-emerald-50 p-5 ring-1 ring-inset ring-emerald-200">
      <p className="font-semibold text-emerald-900">
        {envoi?.envoye ? `Identifiants envoyés par e-mail à ${email}` : `Identifiants à transmettre à ${email}`}
      </p>
      {envoi && !envoi.envoye && (
        <p className="mt-1 text-sm font-medium text-amber-800">⚠ L’e-mail n’a pas pu être envoyé ({envoi.erreur ?? 'erreur inconnue'}) : transmettez-les à la main.</p>
      )}
      <p className="mt-1 text-sm text-emerald-800">
        Ce mot de passe ne sera plus affiché ici. À sa première connexion, l’utilisateur devra choisir son propre mot de passe.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <code className="rounded-lg bg-white px-3 py-2 font-mono text-base font-semibold text-ink ring-1 ring-emerald-200">{password}</code>
        <button
          onClick={async () => { await navigator.clipboard.writeText(texte); setCopie(true); }}
          className="btn-ghost py-2"
        >
          {copie ? 'Copié ✓' : 'Copier les identifiants'}
        </button>
        <button onClick={onClose} className="btn py-2 text-emerald-800 hover:bg-emerald-100">Fermer</button>
      </div>
    </div>
  );
}

export default function UtilisateursClient({ lignes, moi, emailActif = false }: { lignes: Ligne[]; moi: string; emailActif?: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [prenom, setPrenom] = useState('');
  const [nom, setNom] = useState('');
  const [role, setRole] = useState<'membre' | 'admin'>('membre');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [identifiants, setIdentifiants] = useState<{ email: string; password: string; envoi: Envoi } | null>(null);
  const [envoyer, setEnvoyer] = useState(true);

  async function creer(e: React.FormEvent) {
    e.preventDefault();
    setBusy('creer');
    setError('');
    try {
      const d = await call('/api/admin/utilisateurs', { method: 'POST', body: JSON.stringify({ email, prenom, nom, role, envoyer: emailActif && envoyer }) });
      const envoi = emailActif && envoyer ? { envoye: !!d.emailEnvoye, erreur: d.emailErreur } : null;
      setIdentifiants({ email: d.email, password: d.password, envoi });
      notifierSucces(`Compte créé pour ${d.email}.${envoi?.envoye ? ' Identifiants envoyés par e-mail.' : ''}`);
      setEmail('');
      setPrenom('');
      setNom('');
      setRole('membre');
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy('');
  }

  async function action(l: Ligne, body: object | null, confirmation?: string) {
    if (confirmation && !confirm(confirmation)) return;
    setBusy(l.id);
    setError('');
    try {
      const url = `/api/admin/utilisateurs/${l.id}`;
      if (body === null) {
        await call(url, { method: 'DELETE' });
        notifierSucces(`Compte de ${l.email} supprimé.`);
      } else {
        const d = await call(url, { method: 'PATCH', body: JSON.stringify(body) });
        const envoi = d.password && emailActif ? { envoye: !!d.emailEnvoye, erreur: d.emailErreur } : null;
        if (d.password) setIdentifiants({ email: l.email, password: d.password, envoi });
        notifierSucces(d.password ? `Nouveau mot de passe généré pour ${l.email}.${envoi?.envoye ? ' Envoyé par e-mail.' : ''}` : `Rôle de ${l.email} mis à jour.`);
      }
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy('');
  }

  return (
    <div className="space-y-6">
      <form onSubmit={creer} className="card grid gap-4 p-6 md:grid-cols-[1.3fr_1fr_1fr_170px_auto] md:items-end">
        <div>
          <label className="label" htmlFor="u-email">Email</label>
          <input id="u-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder="Adresse email" className="input py-2.5" />
        </div>
        <div>
          <label className="label" htmlFor="u-prenom">Prénom</label>
          <input id="u-prenom" required value={prenom} onChange={(e) => setPrenom(e.target.value)} placeholder="Jean" className="input py-2.5" />
        </div>
        <div>
          <label className="label" htmlFor="u-nom">Nom</label>
          <input id="u-nom" required value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Dupont" className="input py-2.5" />
        </div>
        <div>
          <label className="label" htmlFor="u-role">Rôle</label>
          <select id="u-role" value={role} onChange={(e) => setRole(e.target.value as 'membre' | 'admin')} className="input py-2.5">
            <option value="membre">Membre</option>
            <option value="admin">Administrateur</option>
          </select>
        </div>
        <button type="submit" disabled={busy === 'creer'} className="btn-primary py-3">
          {busy === 'creer' ? 'Création…' : 'Créer le compte'}
        </button>
        <p className="text-xs text-slate-500 md:col-span-5">
          Mot de passe par défaut : <strong className="font-mono text-ink">{prenom.trim() && nom.trim() ? motDePasseParDefaut(prenom, nom) : 'prénom.nom'}</strong>
          {' '}(en minuscules, sans accents ni espaces). L’utilisateur devra le changer à sa première connexion.
        </p>
        {emailActif && (
          <label className="flex items-center gap-2 text-sm text-slate-600 md:col-span-5">
            <input type="checkbox" checked={envoyer} onChange={(e) => setEnvoyer(e.target.checked)} className="h-4 w-4 accent-brand-600" />
            Envoyer les identifiants par e-mail au nouvel utilisateur
          </label>
        )}
      </form>

      {identifiants && <Identifiants {...identifiants} onClose={() => setIdentifiants(null)} />}
      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      {lignes.length === 0 ? (
        <EmptyState title="Aucun utilisateur" />
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="hidden bg-sand/60 text-left md:table-header-group">
              <tr className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">Utilisateur</th>
                <th className="px-5 py-3">Rôle</th>
                <th className="px-5 py-3">Dernière connexion</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {lignes.map((l) => {
                const soi = l.id === moi;
                return (
                  <tr key={l.id} className={`flex flex-col gap-2 px-5 py-4 md:table-row ${busy === l.id ? 'opacity-50' : ''}`}>
                    <td className="md:px-5 md:py-4">
                      <div className="flex items-center gap-3">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-50 text-sm font-bold uppercase text-brand-700">
                          {(l.nom || l.email).slice(0, 1)}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate font-medium text-ink">
                            {l.nom || l.email.split('@')[0]} {soi && <span className="text-xs font-normal text-slate-400">(vous)</span>}
                          </div>
                          <div className="truncate text-xs text-slate-500">{l.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="md:px-5 md:py-4">
                      <select
                        value={l.role}
                        disabled={soi || !!busy}
                        onChange={(e) => action(l, { action: 'role', role: e.target.value })}
                        className={`rounded-full border-0 py-1 pl-3 pr-8 text-xs font-bold uppercase tracking-wide ring-1 ring-inset disabled:opacity-70 ${
                          l.role === 'admin' ? 'bg-brand-50 text-brand-700 ring-brand-100' : 'bg-slate-50 text-slate-600 ring-slate-200'
                        }`}
                        aria-label={`Rôle de ${l.email}`}
                      >
                        <option value="membre">Membre</option>
                        <option value="admin">Admin</option>
                      </select>
                      {l.role === 'admin' ? (
                        <p className="mt-1.5 text-xs text-slate-400">Accès complet</p>
                      ) : (
                        <Link href={`/admin/utilisateurs/${l.id}/acces`} className={`mt-1.5 block text-xs font-medium hover:underline ${l.acces || l.groupes.length ? 'text-brand-600' : 'text-amber-600'}`}>
                          {l.acces || l.groupes.length
                            ? `Lit : ${[l.acces, l.groupes.length ? `${l.groupes.length > 1 ? 'groupes' : 'groupe'} ${l.groupes.join(', ')}` : ''].filter(Boolean).join(' + ')}`
                            : 'Aucun accès : à attribuer'} →
                        </Link>
                      )}
                    </td>
                    <td className="text-xs text-slate-500 md:px-5 md:py-4">
                      {l.derniereConnexion ? formatDate(l.derniereConnexion) : <span className="text-slate-400">Jamais connecté</span>}
                    </td>
                    <td className="md:px-5 md:py-4 md:text-right">
                      <div className="flex gap-1 md:justify-end">
                        <button
                          disabled={!!busy}
                          onClick={() => action(l, { action: 'reinitialiser', envoyer: emailActif }, `Générer un nouveau mot de passe temporaire pour ${l.email} ?${emailActif ? '\nIl lui sera envoyé par e-mail.' : ''}`)}
                          className="rounded-full px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-sand"
                        >
                          Nouveau mot de passe
                        </button>
                        {!soi && (
                          <button
                            disabled={!!busy}
                            onClick={() => action(l, null, `Supprimer définitivement le compte de ${l.email} ?`)}
                            className="rounded-full px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                          >
                            Supprimer
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
