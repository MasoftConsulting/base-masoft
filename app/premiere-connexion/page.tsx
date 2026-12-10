import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import PremiereConnexion from './client';

export const dynamic = 'force-dynamic';

export default async function PremiereConnexionPage() {
  const s = await getSession();
  if (!s) redirect('/login');
  const prenom = (s.profil.nom || '').split(' ')[0];
  return <PremiereConnexion prenom={prenom} email={s.profil.email} />;
}
