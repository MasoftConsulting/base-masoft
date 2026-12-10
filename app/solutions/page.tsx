import Link from 'next/link';
import { loadEntries, loadSolutions } from '@/lib/kb';
import { PageHeader } from '@/components/ui';
import SolutionsClient from './client';
import { estAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function SolutionsPage() {
  const [entries, solutions, admin] = await Promise.all([loadEntries(), loadSolutions(), estAdmin()]);
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Diagnostics"
        title="Solutions"
        subtitle={!admin && !solutions.length ? 'Aucune solution ne vous a encore été attribuée. Contactez votre administrateur.' : 'Symptôme, étapes de résolution et documents utiles.'}
        actions={admin && <Link href="/new" className="btn-dark">+ Nouvelle solution</Link>}
      />
      <SolutionsClient solutions={solutions} entries={entries} />
    </div>
  );
}
