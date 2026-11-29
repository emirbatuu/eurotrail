import { getCurrentProfile } from '@/lib/auth/session';
import { getRoutes } from '@/lib/db/store';
import { ExploreClient } from '@/app/explore/ExploreClient';

export const dynamic = 'force-dynamic';

export default async function ExplorePage() {
  const [routes, currentProfile] = await Promise.all([
    getRoutes(),
    getCurrentProfile(),
  ]);

  return (
    <ExploreClient initialRoutes={routes} currentProfile={currentProfile} />
  );
}
