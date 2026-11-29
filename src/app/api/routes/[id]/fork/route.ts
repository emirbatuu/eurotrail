import { NextResponse } from 'next/server';
import { getCurrentProfile } from '@/lib/auth/session';
import { forkRoute } from '@/lib/db/store';

interface ForkRouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, context: ForkRouteContext) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json(
      { error: 'Sign in with a verified student email to fork routes' },
      { status: 401 },
    );
  }

  const { id } = await context.params;

  let overrides: {
    title?: string;
    description?: string;
    origin_city?: string;
    is_published?: boolean;
  } = {};

  try {
    const text = await request.text();
    if (text.trim().length > 0) {
      const parsed = JSON.parse(text) as Record<string, unknown>;
      overrides = {
        title: typeof parsed.title === 'string' ? parsed.title : undefined,
        description:
          typeof parsed.description === 'string'
            ? parsed.description
            : undefined,
        origin_city:
          typeof parsed.origin_city === 'string'
            ? parsed.origin_city
            : undefined,
        is_published:
          typeof parsed.is_published === 'boolean'
            ? parsed.is_published
            : undefined,
      };
    }
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body' },
      { status: 400 },
    );
  }

  const forked = await forkRoute(id, profile.id, overrides);
  if (!forked) {
    return NextResponse.json({ error: 'Route not found' }, { status: 404 });
  }

  return NextResponse.json({ route: forked }, { status: 201 });
}
