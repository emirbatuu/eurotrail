import { notFound, redirect } from 'next/navigation';
import { getCurrentProfile } from '@/lib/auth/session';
import { getRouteById } from '@/lib/db/store';
import RouteEditorClient from '@/app/routes/[id]/edit/RouteEditorClient';

export const dynamic = 'force-dynamic';

interface EditRoutePageProps {
  params: Promise<{ id: string }>;
}

export default async function EditRoutePage({ params }: EditRoutePageProps) {
  const { id } = await params;
  const currentProfile = await getCurrentProfile();

  if (!currentProfile) {
    redirect(`/login?next=${encodeURIComponent(`/routes/${id}/edit`)}`);
  }

  const route = await getRouteById(id);
  if (!route) {
    notFound();
  }

  if (route.creator_id !== currentProfile.id) {
    redirect(`/routes/${id}`);
  }

  return (
    <RouteEditorClient initialRoute={route} currentUser={currentProfile} />
  );
}
