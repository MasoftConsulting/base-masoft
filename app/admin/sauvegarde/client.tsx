'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import JSZip from 'jszip';
import { formatBytes, formatDateHeure } from '@/components/ui';
import { notifierSucces } from '@/components/Toaster';

type Fichier = {
  chemin: string; dossier: string; nom: string; titre: string; taille: number | null;
  corbeille: boolean; version: number | null; url: string | null;
};
type Historique = { id: number; date: string; par: string; nbFichiers: number; taille: number };

const propre = (s: string) => s.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').replace(/\s+/g, ' ').trim() || 'sans-nom';
const csv = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

const LISEZ_MOI = `Sauvegarde de la Base de connaissance MASOFT
=============================================

fichiers/      Tous les fichiers, rangés par dossier, sous leur nom d'origine.
               Les anciennes versions sont dans « anciennes versions »,
               les éléments de la corbeille dans « _corbeille ».
index.csv      Liste des fichiers : titre, dossier, nom, version, emplacement dans ce ZIP
               et emplacement d'origine dans le stockage Supabase (colonne « chemin_stockage »).
base.json      Toutes les données : fiches des documents (titre, description, tags...),
               solutions, liens solution-documents, catégories, comptes, accès,
               avis, recherches sans résultat, journal d'activité et historique des sauvegardes.

Pour restaurer : chaque fichier doit être replacé dans le bucket « basedeconnaissance »
à son « chemin_stockage », et les tables de base.json réimportées dans le schéma
« basedeconnaissance » de Supabase.
`;

export default function SauvegardeClient({ historique }: { historique: Historique[] }) {
  const router = useRouter();
  const [etape, setEtape] = useState('');
  const [progres, setProgres] = useState<{ fait: number; total: number } | null>(null);
  const [error, setError] = useState('');
  const [avertissement, setAvertissement] = useState('');

  async function sauvegarder() {
    setError('');
    setAvertissement('');
    try {
      setEtape('Lecture de la base…');
      const r = await fetch('/api/admin/sauvegarde');
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? 'Lecture impossible');
      const data: { genereLe: string; tables: Record<string, unknown[]>; fichiers: Fichier[] } = await r.json();

      setEtape('Lecture du journal d’activité…');
      const journal: unknown[] = [];
      for (let debut: number | null = 0; debut !== null; ) {
        const rj = await fetch(`/api/admin/sauvegarde?journal=${debut}`);
        if (!rj.ok) throw new Error('Lecture du journal impossible');
        const dj: { lignes: unknown[]; suite: number | null } = await rj.json();
        journal.push(...dj.lignes);
        debut = dj.suite;
      }

      const zip = new JSZip();
      const dejaPris = new Set<string>();
      const place = (f: Fichier) => {
        const base = `fichiers/${f.corbeille ? '_corbeille/' : ''}${propre(f.dossier)}/${f.version ? 'anciennes versions/' : ''}`;
        const nom = propre(f.version ? `v${f.version} - ${f.nom}` : f.nom);
        let chemin = base + nom;
        for (let i = 2; dejaPris.has(chemin.toLowerCase()); i++) chemin = base + nom.replace(/(\.[^.]*)?$/, ` (${i})$1`);
        dejaPris.add(chemin.toLowerCase());
        return chemin;
      };

      setEtape('Téléchargement des fichiers…');
      setProgres({ fait: 0, total: data.fichiers.length });
      const index: string[] = [['titre', 'dossier', 'nom_fichier', 'version', 'corbeille', 'emplacement_zip', 'chemin_stockage'].join(';')];
      const manquants: string[] = [];
      let fait = 0;
      const file = [...data.fichiers];
      // 4 téléchargements en parallèle
      await Promise.all(Array.from({ length: 4 }, async () => {
        for (let f = file.shift(); f; f = file.shift()) {
          const chemin = place(f);
          try {
            if (!f.url) throw new Error('lien absent');
            const rf = await fetch(f.url);
            if (!rf.ok) throw new Error(String(rf.status));
            const blob = await rf.blob();
            zip.file(chemin, blob, { compression: 'STORE' });
            index.push([f.titre, f.dossier, f.nom, f.version ?? 'actuelle', f.corbeille ? 'oui' : 'non', chemin, f.chemin].map(csv).join(';'));
          } catch {
            manquants.push(`${f.dossier} / ${f.nom}`);
          }
          setProgres({ fait: ++fait, total: data.fichiers.length });
        }
      }));

      zip.file('base.json', JSON.stringify({ genereLe: data.genereLe, tables: { ...data.tables, journal } }, null, 1));
      zip.file('index.csv', '﻿' + index.join('\r\n'));
      zip.file('LISEZ-MOI.txt', LISEZ_MOI);

      setEtape('Création du fichier ZIP…');
      setProgres(null);
      const contenu = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
      const jour = new Date().toISOString().slice(0, 10);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(contenu);
      a.download = `sauvegarde-base-connaissance-${jour}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60_000);

      const nbFichiers = data.fichiers.length - manquants.length;
      await fetch('/api/admin/sauvegarde', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nbFichiers, taille: contenu.size }),
      });
      if (manquants.length) setAvertissement(`${manquants.length} fichier(s) n’ont pas pu être ajoutés : ${manquants.slice(0, 5).join(', ')}${manquants.length > 5 ? '…' : ''}`);
      notifierSucces(`Sauvegarde téléchargée : ${nbFichiers} fichiers, ${formatBytes(contenu.size)}.`);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setEtape('');
      setProgres(null);
    }
  }

  const enCours = !!etape;
  const derniere = historique[0];
  const jours = derniere ? Math.floor((Date.now() - new Date(derniere.date).getTime()) / 86_400_000) : null;

  return (
    <div className="space-y-6">
      <section className="card space-y-4 p-6 sm:p-8">
        <p className={`text-sm ${jours === null || jours > 7 ? 'font-medium text-amber-700' : 'text-slate-600'}`}>
          {jours === null
            ? 'Aucune sauvegarde n’a encore été faite.'
            : `Dernière sauvegarde : ${jours === 0 ? 'aujourd’hui' : jours === 1 ? 'hier' : `il y a ${jours} jours`} (${formatDateHeure(derniere.date)}).`}
        </p>
        <button onClick={sauvegarder} disabled={enCours} className="btn-primary px-6 py-3">
          {enCours ? 'Sauvegarde en cours…' : 'Télécharger une sauvegarde'}
        </button>
        {enCours && (
          <div className="space-y-2">
            <p className="text-sm text-slate-600">
              {etape}
              {progres && ` ${progres.fait}/${progres.total}`}
            </p>
            {progres && (
              <div className="h-2 overflow-hidden rounded-full bg-sand">
                <div className="h-full bg-brand-600 transition-all" style={{ width: `${(progres.fait / Math.max(1, progres.total)) * 100}%` }} />
              </div>
            )}
            <p className="text-xs text-slate-400">Gardez cette page ouverte jusqu’au téléchargement du fichier.</p>
          </div>
        )}
        {avertissement && <p role="alert" className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">{avertissement}</p>}
        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      </section>

      {historique.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold">Dernières sauvegardes</h2>
          <div className="card divide-y divide-slate-100">
            {historique.map((h) => (
              <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                <span className="font-medium text-ink">{formatDateHeure(h.date)}</span>
                <span className="text-slate-500">{h.nbFichiers} fichiers · {formatBytes(h.taille)} · par {h.par}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
