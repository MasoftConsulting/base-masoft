import Link from 'next/link';
import { loadEntries } from '@/lib/kb';
import { PageHeader } from '@/components/ui';
import BrowseClient from './client';

export const dynamic = 'force-dynamic';

export default async function BrowsePage({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const [entries, { vue }] = await Promise.all([loadEntries(), searchParams]);
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Bibliothèque"
        title="Documents"
        subtitle={`${entries.length} fichiers classés par dossier.`}
        actions={<Link href="/upload" className="btn-dark">Ajouter un document</Link>}
      />
      <BrowseClient entries={entries} onlyUndescribed={vue === 'sans-description'} />
    </div>
  );
}
