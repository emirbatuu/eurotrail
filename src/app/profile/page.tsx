import { redirect } from 'next/navigation';
import { getCurrentProfile } from '@/lib/auth/session';
import { getRoutes, getSavedTrips } from '@/lib/db/store';
import ProfileClient from './ProfileClient';

export const dynamic = 'force-dynamic';

export default async function ProfilePage() {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect('/login?next=/profile');
  }

  const [createdRoutes, savedTrips] = await Promise.all([
    getRoutes({ creatorId: profile.id, includeUnpublished: true }),
    getSavedTrips({ userId: profile.id }),
  ]);

  return (
    <ProfileClient
      initialProfile={profile}
      initialCreatedRoutes={createdRoutes}
      initialSavedTrips={savedTrips}
    />
  );
}
