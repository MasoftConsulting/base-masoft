import Link from 'next/link';
import { loadEntries, loadSolutions } from '@/lib/kb';
import { PageHeader } from '@/components/ui';
import SolutionsClient from './client';

export const dynamic = 'force-dynamic';

export default async function SolutionsPage() {
  const [entries, solutions] = await Promise.all([loadEntries(), loadSolutions()]);
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Diagnostics"
        title="Solutions"
        subtitle="Symptôme, étapes de résolution et documents utiles."
        actions={<Link href="/new" className="btn-dark">+ Nouvelle solution</Link>}
      />
      <SolutionsClient solutions={solutions} entries={entries} />
    </div>
  );
}
