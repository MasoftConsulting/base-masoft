import Link from 'next/link';
import { pageAdmin } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { PageHeader } from '@/components/ui';

export const dynamic = 'force-dynamic';

const JOUR = 86_400_000;
const PERIODE = 30;

type Ligne = { cree_le: string; user_id: string | null; action: string; document_id: string | null };

/** Lit toutes les lignes du journal utiles au tableau de bord, par paquets de 1000. */
async function lireJournal(db: ReturnType<typeof createAdminClient>): Promise<Ligne[]> {
  const lignes: Ligne[] = [];
  for (let depart = 0; ; depart += 1000) {
    const { data, error } = await db
      .from('journal')
      .select('cree_le, user_id, action, document_id')
      .in('action', ['consultation', 'telechargement'])
      .order('id')
      .range(depart, depart + 999);
    if (error || !data?.length) break;
    lignes.push(...(data as Ligne[]));
    if (data.length < 1000) break;
  }
  return lignes;
}

function ilYa(date: string | null | undefined) {
  if (!date) return 'Jamais';
  const jours = Math.floor((Date.now() - new Date(date).getTime()) / JOUR);
  if (jours <= 0) return 'Aujourd’hui';
  if (jours === 1) return 'Hier';
  return `Il y a ${jours} jours`;
}

function compter<T>(items: T[], cle: (t: T) => string | null | undefined) {
  const m = new Map<string, number>();
  for (const it of items) {
    const k = cle(it);
    if (k) m.set(k, (m.get(k) ?? 0) + 1);
  }
  return m;
}

export default async function TableauDeBord() {
  const { supabase } = await pageAdmin();
  const db = createAdminClient();
  const maintenant = Date.now();
  const debut = new Date(maintenant - PERIODE * JOUR).toISOString();

  const [
    journal,
    { data: documents },
    { data: solutions },
    { data: retours },
    { data: favoris },
    { data: profils },
    { data: usersData },
    { data: membresGroupes },
    { count: nbRecherches },
    { count: nbCorbeilleDocs },
    { count: nbCorbeilleSols },
    { data: derniereSauvegarde },
  ] = await Promise.all([
    lireJournal(db),
    supabase.from('documents').select('id, titre, description').is('supprime_le', null),
    supabase.from('solutions').select('id, symptome').is('supprime_le', null),
    supabase.from('retours_solutions').select('solution_id, utile'),
    supabase.from('favoris').select('document_id, solution_id'),
    supabase.from('profils').select('user_id, nom, email, role'),
    db.auth.admin.listUsers({ perPage: 1000 }),
    supabase.from('groupe_membres').select('user_id, groupes(nom)'),
    supabase.from('recherches').select('id', { count: 'exact', head: true }).gte('cree_le', debut),
    supabase.from('documents').select('id', { count: 'exact', head: true }).not('supprime_le', 'is', null),
    supabase.from('solutions').select('id', { count: 'exact', head: true }).not('supprime_le', 'is', null),
    supabase.from('sauvegardes').select('cree_le').order('cree_le', { ascending: false }).limit(1).maybeSingle(),
  ]);

  const docs = documents ?? [];
  const sols = solutions ?? [];
  const titreDoc = new Map(docs.map((d) => [d.id, d.titre as string]));
  const symptome = new Map(sols.map((s) => [s.id, s.symptome as string]));

  // ── Période en cours et période précédente
  const t = (l: Ligne) => new Date(l.cree_le).getTime();
  const recent = journal.filter((l) => t(l) >= maintenant - PERIODE * JOUR);
  const avant = journal.filter((l) => t(l) < maintenant - PERIODE * JOUR && t(l) >= maintenant - 2 * PERIODE * JOUR);
  const nb = (ls: Ligne[], action: string) => ls.filter((l) => l.action === action).length;

  // ── Comptes
  const derniereConnexion = new Map((usersData?.users ?? []).map((u) => [u.id, u.last_sign_in_at ?? null]));
  const groupesDe = new Map<string, string[]>();
  for (const gm of (membresGroupes ?? []) as { user_id: string; groupes: { nom: string } | { nom: string }[] | null }[]) {
    const g = Array.isArray(gm.groupes) ? gm.groupes[0] : gm.groupes;
    if (g) groupesDe.set(gm.user_id, [...(groupesDe.get(gm.user_id) ?? []), g.nom]);
  }
  const consultParUser = compter(recent.filter((l) => l.action === 'consultation'), (l) => l.user_id);
  const membres = (profils ?? [])
    .filter((p) => p.role === 'membre')
    .map((p) => ({
      id: p.user_id as string,
      nom: (p.nom as string) || (p.email as string).split('@')[0],
      groupes: groupesDe.get(p.user_id) ?? [],
      connexion: derniereConnexion.get(p.user_id) ?? null,
      consultations: consultParUser.get(p.user_id) ?? 0,
    }))
    .sort((a, b) => (b.connexion ?? '').localeCompare(a.connexion ?? ''));
  const actifs = membres.filter((m) => m.connexion && new Date(m.connexion).getTime() >= maintenant - PERIODE * JOUR).length;

  // ── Documents
  const topDocs = [...compter(recent.filter((l) => l.action === 'consultation'), (l) => l.document_id)]
    .filter(([id]) => titreDoc.has(id))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);
  const maxDoc = topDocs[0]?.[1] ?? 1;
  const dejaConsultes = new Set(journal.filter((l) => l.action === 'consultation').map((l) => l.document_id));
  const jamaisConsultes = docs.filter((d) => !dejaConsultes.has(d.id));
  const sansDescription = docs.filter((d) => !(d.description as string | null)?.trim()).length;

  // ── Solutions : avis
  const avis = new Map<string, { oui: number; non: number }>();
  for (const r of retours ?? []) {
    if (!symptome.has(r.solution_id)) continue;
    const a = avis.get(r.solution_id) ?? { oui: 0, non: 0 };
    if (r.utile) a.oui++;
    else a.non++;
    avis.set(r.solution_id, a);
  }
  const aRevoir = [...avis].filter(([, a]) => a.non > 0).sort((a, b) => b[1].non - a[1].non || a[1].oui - b[1].oui).slice(0, 5);
  const utiles = [...avis].filter(([, a]) => a.oui > 0).sort((a, b) => b[1].oui - a[1].oui || a[1].non - b[1].non).slice(0, 5);

  // ── Favoris
  const topFavoris = [
    ...[...compter(favoris ?? [], (f) => f.document_id)].filter(([id]) => titreDoc.has(id)).map(([id, n]) => ({ lien: `/f/${id}`, titre: titreDoc.get(id)!, type: 'Document', n })),
    ...[...compter(favoris ?? [], (f) => f.solution_id)].filter(([id]) => symptome.has(id)).map(([id, n]) => ({ lien: '/solutions', titre: symptome.get(id)!, type: 'Solution', n })),
  ]
    .sort((a, b) => b.n - a.n)
    .slice(0, 5);

  const joursSauvegarde = derniereSauvegarde ? Math.floor((maintenant - new Date(derniereSauvegarde.cree_le).getTime()) / JOUR) : null;

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Administration"
        title="Tableau de bord"
        subtitle={`L’usage de la base sur les ${PERIODE} derniers jours, et ce qui demande votre attention.`}
      />

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Tuile libelle="Consultations" valeur={nb(recent, 'consultation')} precedent={nb(avant, 'consultation')} />
        <Tuile libelle="Téléchargements" valeur={nb(recent, 'telechargement')} precedent={nb(avant, 'telechargement')} />
        <Tuile libelle="Membres connectés" valeur={actifs} suffixe={` / ${membres.length}`} note={`sur les ${PERIODE} derniers jours`} />
        <Tuile
          libelle="Recherches sans résultat"
          valeur={nbRecherches ?? 0}
          note={`sur les ${PERIODE} derniers jours`}
          lien={{ href: '/admin/recherches', texte: 'Voir les recherches' }}
        />
        <Tuile libelle="Documents" valeur={docs.length} note={`${sols.length} solution${sols.length > 1 ? 's' : ''} de diagnostic`} />
        <Tuile
          libelle="Fiches sans description"
          valeur={sansDescription}
          note={sansDescription ? 'plus difficiles à trouver' : 'toutes les fiches sont décrites'}
        />
        <Tuile
          libelle="Dans la corbeille"
          valeur={(nbCorbeilleDocs ?? 0) + (nbCorbeilleSols ?? 0)}
          lien={{ href: '/admin/corbeille', texte: 'Ouvrir la corbeille' }}
        />
        <div className="card p-5">
          <p className="text-sm text-slate-500">Dernière sauvegarde</p>
          <p className="mt-1 text-2xl font-bold text-ink">
            {joursSauvegarde === null ? 'Jamais' : joursSauvegarde === 0 ? 'Aujourd’hui' : `Il y a ${joursSauvegarde} j`}
          </p>
          {joursSauvegarde === null || joursSauvegarde > 7 ? (
            <p className="mt-1 text-xs font-medium text-amber-700">⚠ À faire : plus de 7 jours</p>
          ) : (
            <p className="mt-1 text-xs font-medium text-emerald-700">✓ À jour</p>
          )}
          <Link href="/admin/sauvegarde" className="mt-2 inline-block text-xs font-medium text-brand-600 hover:underline">
            Sauvegarder
          </Link>
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-2">
        <section className="space-y-3">
          <h2 className="eyebrow">Documents les plus consultés · {PERIODE} jours</h2>
          <div className="card p-5">
            {topDocs.length ? (
              <ol className="space-y-3">
                {topDocs.map(([id, n]) => (
                  <li key={id}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <Link href={`/f/${id}`} className="truncate font-medium text-ink hover:text-brand-600">{titreDoc.get(id)}</Link>
                      <span className="shrink-0 tabular-nums text-slate-600">{n}</span>
                    </div>
                    <div className="mt-1 h-2 rounded-r bg-sand" title={`${titreDoc.get(id)} : ${n} consultation${n > 1 ? 's' : ''}`}>
                      <div className="h-2 rounded-r bg-brand-500" style={{ width: `${Math.max(2, (n / maxDoc) * 100)}%` }} />
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-slate-400">Aucune consultation sur la période.</p>
            )}
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="eyebrow">Avis sur les solutions</h2>
          <div className="card divide-y divide-slate-100">
            <ListeAvis titre="À revoir : jugées pas utiles" lignes={aRevoir} symptome={symptome} vide="Aucun avis négatif." />
            <ListeAvis titre="Les plus utiles" lignes={utiles} symptome={symptome} vide="Aucun avis positif pour l’instant." />
          </div>
        </section>
      </div>

      <section className="space-y-3">
        <h2 className="eyebrow">Membres · {membres.length}</h2>
        <div className="card overflow-x-auto">
          {membres.length ? (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                  <th className="px-5 py-3 font-medium">Nom</th>
                  <th className="px-5 py-3 font-medium">Groupes</th>
                  <th className="px-5 py-3 font-medium">Dernière connexion</th>
                  <th className="px-5 py-3 text-right font-medium">Consultations ({PERIODE} j)</th>
                </tr>
              </thead>
              <tbody>
                {membres.map((m) => (
                  <tr key={m.id} className="border-b border-slate-50 last:border-0">
                    <td className="px-5 py-3">
                      <Link href={`/admin/utilisateurs/${m.id}/acces`} className="font-medium text-ink hover:text-brand-600">{m.nom}</Link>
                    </td>
                    <td className="px-5 py-3 text-slate-600">{m.groupes.join(', ') || '—'}</td>
                    <td className={`px-5 py-3 ${m.connexion ? 'text-slate-600' : 'font-medium text-amber-700'}`}>
                      {m.connexion ? ilYa(m.connexion) : 'Jamais connecté'}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums text-slate-700">{m.consultations}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="p-5 text-sm text-slate-400">Aucun membre pour l’instant.</p>
          )}
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-2">
        <section className="space-y-3">
          <h2 className="eyebrow">Documents jamais consultés · {jamaisConsultes.length}</h2>
          <div className="card p-5">
            {jamaisConsultes.length ? (
              <ul className="space-y-2 text-sm">
                {jamaisConsultes.slice(0, 10).map((d) => (
                  <li key={d.id} className="truncate">
                    <Link href={`/f/${d.id}`} className="text-ink hover:text-brand-600">{d.titre}</Link>
                  </li>
                ))}
                {jamaisConsultes.length > 10 && <li className="text-slate-400">et {jamaisConsultes.length - 10} autres…</li>}
              </ul>
            ) : (
              <p className="text-sm text-slate-400">Tous les documents ont été consultés au moins une fois.</p>
            )}
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="eyebrow">Les plus mis en favori</h2>
          <div className="card p-5">
            {topFavoris.length ? (
              <ul className="space-y-2 text-sm">
                {topFavoris.map((f) => (
                  <li key={f.type + f.titre} className="flex items-baseline justify-between gap-3">
                    <Link href={f.lien} className="truncate text-ink hover:text-brand-600">
                      <span className="mr-2 text-xs text-slate-400">{f.type}</span>
                      {f.titre}
                    </Link>
                    <span className="shrink-0 tabular-nums text-slate-600">★ {f.n}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-400">Aucun favori pour l’instant.</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function Tuile({
  libelle, valeur, precedent, suffixe, note, lien,
}: {
  libelle: string; valeur: number; precedent?: number; suffixe?: string; note?: string; lien?: { href: string; texte: string };
}) {
  let delta: string | null = null;
  if (precedent !== undefined) {
    const d = valeur - precedent;
    delta = `${d > 0 ? '+' : d < 0 ? '−' : '±'}${Math.abs(d)} vs les ${PERIODE} jours précédents`;
  }
  return (
    <div className="card p-5">
      <p className="text-sm text-slate-500">{libelle}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums text-ink">
        {valeur}
        {suffixe && <span className="text-base font-medium text-slate-400">{suffixe}</span>}
      </p>
      {(delta ?? note) && <p className="mt-1 text-xs text-slate-500">{delta ?? note}</p>}
      {lien && (
        <Link href={lien.href} className="mt-2 inline-block text-xs font-medium text-brand-600 hover:underline">{lien.texte}</Link>
      )}
    </div>
  );
}

function ListeAvis({
  titre, lignes, symptome, vide,
}: {
  titre: string; lignes: [string, { oui: number; non: number }][]; symptome: Map<string, string>; vide: string;
}) {
  return (
    <div className="p-5">
      <p className="mb-2 text-sm font-semibold text-ink">{titre}</p>
      {lignes.length ? (
        <ul className="space-y-2 text-sm">
          {lignes.map(([id, a]) => (
            <li key={id} className="flex items-baseline justify-between gap-3">
              <Link href={`/solutions/${id}/modifier`} className="truncate text-slate-700 hover:text-brand-600">{symptome.get(id)}</Link>
              <span className="shrink-0 text-xs tabular-nums text-slate-500">{a.oui} oui · {a.non} non</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-400">{vide}</p>
      )}
    </div>
  );
}
