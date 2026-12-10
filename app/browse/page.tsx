import Link from 'next/link';
import { loadEntries } from '@/lib/kb';
import { PageHeader } from '@/components/ui';
import BrowseClient from './client';
import { estAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function BrowsePage({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const [entries, { vue }, admin] = await Promise.all([loadEntries(), searchParams, estAdmin()]);
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Bibliothèque"
        title="Documents"
        subtitle={!admin && !entries.length ? 'Aucun document ne vous a encore été attribué. Contactez votre administrateur.' : `${entries.length} fichiers classés par dossier.`}
        actions={admin && <Link href="/upload" className="btn-dark">Ajouter un document</Link>}
      />
      <BrowseClient entries={entries} onlyUndescribed={vue === 'sans-description'} />
    </div>
  );
}
