import { redirect } from 'next/navigation';
import { getCurrentProfile } from '@/lib/auth/session';
import { RouteBuilderClient } from './RouteBuilderClient';

export const dynamic = 'force-dynamic';

export default async function NewRoutePage() {
  const profile = await getCurrentProfile();

  if (!profile) {
    redirect('/login?next=/routes/new');
  }

  return <RouteBuilderClient profile={profile} />;
}
