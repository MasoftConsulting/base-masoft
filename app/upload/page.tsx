import { loadEntries } from '@/lib/kb';
import UploadClient from './client';
import { pageAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function UploadPage() {
  await pageAdmin();
  const entries = await loadEntries();
  const folders = [...new Set(entries.map((e) => e.folder))].sort();
  return <UploadClient folders={folders} />;
}
