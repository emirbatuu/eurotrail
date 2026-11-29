import fs from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';
import { getRouteById, getRoutes } from '@/lib/db/store';
import {
  formatEur,
  getCategoryBreakdown,
  getTierLabel,
} from '@/lib/utils/budgetHelpers';
import { getRouteCoverMedia } from '@/lib/utils/routeMedia';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CATEGORY_META = [
  { key: 'transport' as const, label: 'Transport', color: '#2B5B84' },
  { key: 'stay' as const, label: 'Stay', color: '#6E4E7E' },
  { key: 'food' as const, label: 'Food', color: '#C88A2E' },
  { key: 'activity' as const, label: 'Activity', color: '#1B4D3E' },
];

async function loadLocalCoverDataUri(publicSrc: string): Promise<string | null> {
  try {
    const cleanRel = publicSrc.replace(/^\/+/, '');
    const filePath = path.join(process.cwd(), 'public', cleanRel);
    const buffer = await fs.readFile(filePath);
    const ext = path.extname(filePath).toLowerCase();
    const mime = ext === '.png' ? 'image/png' : 'image/jpeg';
    return `data:${mime};base64,${buffer.toString('base64')}`;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id')?.trim();

  let route = id ? await getRouteById(id) : null;
  if (!id) {
    const allRoutes = await getRoutes();
    route = allRoutes[0] ?? null;
  }

  if (!route) {
    return new Response('Route not found', { status: 404 });
  }

  const breakdown = getCategoryBreakdown(route.stops);
  const perDay =
    route.duration_days > 0
      ? Math.round((route.total_budget_eur / route.duration_days) * 10) / 10
      : route.total_budget_eur;
  const topHack =
    route.stops.find((s) => s.student_hack && s.student_hack.trim().length > 0)
      ?.student_hack ?? null;
  const media = getRouteCoverMedia(route);
  const coverDataUri = await loadLocalCoverDataUri(media.src);

  return new ImageResponse(
    (
      <div
        style={{
          width: '1080px',
          height: '1920px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '72px 68px',
          backgroundColor: '#FAF7F2',
          color: '#1C1917',
          fontFamily: 'Georgia, serif',
        }}
      >
        {/* Editorial Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
            borderBottom: '2px solid #E5DEC9',
            paddingBottom: '32px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '22px' }}>
            <svg width="76" height="76" viewBox="0 0 64 64" fill="none">
              <rect x="2" y="2" width="60" height="60" rx="15.5" fill="#8C3B24" />
              <rect
                x="6.5"
                y="6.5"
                width="51"
                height="51"
                rx="11.5"
                stroke="#FAF4EA"
                strokeOpacity="0.52"
                strokeWidth="1.5"
              />
              <path
                d="M18 45C18 33 27 39 32 32C37 25 46 31 46 19.5"
                stroke="#F4CF86"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeDasharray="2.8 3.2"
              />
              <circle cx="18" cy="45" r="3.8" fill="#8C3B24" stroke="#FAF4EA" strokeWidth="2.3" />
              <circle cx="32" cy="32" r="2.3" fill="#FAF4EA" stroke="#8C3B24" strokeWidth="0.8" />
              <circle cx="46" cy="19.5" r="5.8" fill="#DE8A33" stroke="#FAF4EA" strokeWidth="1.8" />
              <path
                d="M46 16.2L46.9 18.6L49.3 19.5L46.9 20.4L46 22.8L45.1 20.4L42.7 19.5L45.1 18.6Z"
                fill="#FAF4EA"
              />
            </svg>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span
                style={{
                  fontSize: '46px',
                  fontWeight: 700,
                  letterSpacing: '-0.02em',
                  color: '#1C1917',
                }}
              >
                EuroTrail
              </span>
              <span
                style={{
                  fontSize: '20px',
                  letterSpacing: '0.16em',
                  color: '#C25934',
                  fontFamily: 'sans-serif',
                  fontWeight: 700,
                  marginTop: '6px',
                }}
              >
                STUDENT FIELD NOTES
              </span>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              padding: '14px 28px',
              borderRadius: '999px',
              backgroundColor: '#E8F0EC',
              border: '2px solid #1B4D3E',
              color: '#1B4D3E',
              fontSize: '22px',
              fontFamily: 'sans-serif',
              fontWeight: 700,
            }}
          >
            {getTierLabel(route.tier).toUpperCase()}
          </div>
        </div>

        {/* Framed 35mm Cover Photo */}
        {coverDataUri && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              padding: '18px',
              backgroundColor: '#FFFFFF',
              borderRadius: '28px',
              border: '2px solid #E5DEC9',
              marginTop: '36px',
            }}
          >
            <img
              src={coverDataUri}
              alt={media.alt}
              width={904}
              height={520}
              style={{
                width: '904px',
                height: '520px',
                objectFit: 'cover',
                borderRadius: '18px',
              }}
            />
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginTop: '16px',
                padding: '0 8px',
                fontSize: '20px',
                color: '#78716C',
                fontFamily: 'sans-serif',
              }}
            >
              <span>{media.locationStamp}</span>
              <span>
                {route.duration_days} DAYS · {route.stops.length} STOPS
              </span>
            </div>
          </div>
        )}

        {/* Title & Receipt Total */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            marginTop: '36px',
          }}
        >
          <span
            style={{
              fontSize: '54px',
              fontWeight: 700,
              lineHeight: 1.12,
              letterSpacing: '-0.02em',
              color: '#1C1917',
            }}
          >
            {route.title}
          </span>

          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              marginTop: '28px',
              padding: '28px 36px',
              backgroundColor: '#FFFFFF',
              borderRadius: '24px',
              border: '2px solid #E5DEC9',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span
                style={{
                  fontSize: '20px',
                  letterSpacing: '0.14em',
                  color: '#78716C',
                  fontFamily: 'sans-serif',
                }}
              >
                TOTAL RECEIPT
              </span>
              <span
                style={{
                  fontSize: '84px',
                  fontWeight: 700,
                  color: '#1B4D3E',
                  fontFamily: 'sans-serif',
                  lineHeight: 1.05,
                  marginTop: '6px',
                }}
              >
                {formatEur(route.total_budget_eur)}
              </span>
            </div>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-end',
              }}
            >
              <span
                style={{
                  fontSize: '28px',
                  fontWeight: 700,
                  color: '#1C1917',
                  fontFamily: 'sans-serif',
                }}
              >
                {formatEur(perDay)} / day
              </span>
              <span
                style={{
                  fontSize: '22px',
                  color: '#57534E',
                  fontFamily: 'sans-serif',
                  marginTop: '6px',
                }}
              >
                {route.countries.join(' · ')}
              </span>
            </div>
          </div>
        </div>

        {/* Category Breakdown */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '18px',
            marginTop: '32px',
            padding: '28px 34px',
            backgroundColor: '#F2EDE4',
            borderRadius: '24px',
            border: '2px solid #E5DEC9',
            fontFamily: 'sans-serif',
          }}
        >
          <div
            style={{
              display: 'flex',
              width: '100%',
              height: '22px',
              borderRadius: '999px',
              overflow: 'hidden',
              backgroundColor: '#E5DEC9',
              gap: '4px',
            }}
          >
            {CATEGORY_META.map((cat) => {
              const item = breakdown[cat.key];
              if (item.total <= 0) return null;
              return (
                <div
                  key={cat.key}
                  style={{
                    width: `${Math.max(4, item.percentage)}%`,
                    height: '100%',
                    backgroundColor: cat.color,
                  }}
                />
              );
            })}
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: '16px',
              marginTop: '8px',
            }}
          >
            {CATEGORY_META.map((cat) => {
              const item = breakdown[cat.key];
              return (
                <div
                  key={cat.key}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    flex: 1,
                    backgroundColor: '#FFFFFF',
                    borderRadius: '16px',
                    padding: '16px 18px',
                    border: '1px solid #E5DEC9',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div
                      style={{
                        width: '14px',
                        height: '14px',
                        borderRadius: '999px',
                        backgroundColor: cat.color,
                      }}
                    />
                    <span style={{ fontSize: '20px', color: '#57534E' }}>
                      {cat.label}
                    </span>
                  </div>
                  <span
                    style={{
                      fontSize: '30px',
                      fontWeight: 700,
                      color: '#1C1917',
                      marginTop: '8px',
                    }}
                  >
                    {formatEur(item.total)}
                  </span>
                  <span style={{ fontSize: '18px', color: '#78716C' }}>
                    {item.percentage}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Top Student Tip + Footer */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '24px',
            marginTop: '32px',
          }}
        >
          {topHack && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                padding: '24px 30px',
                borderRadius: '20px',
                backgroundColor: '#FBF0EB',
                border: '2px solid #E8C6B6',
                fontFamily: 'sans-serif',
              }}
            >
              <span
                style={{
                  fontSize: '18px',
                  fontWeight: 700,
                  letterSpacing: '0.12em',
                  color: '#C25934',
                }}
              >
                STUDENT TIP
              </span>
              <span
                style={{
                  fontSize: '25px',
                  lineHeight: 1.38,
                  color: '#5C2D1B',
                  marginTop: '8px',
                }}
              >
                {topHack.length > 150 ? `${topHack.slice(0, 147)}...` : topHack}
              </span>
            </div>
          )}

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontFamily: 'sans-serif',
              fontSize: '22px',
              color: '#57534E',
            }}
          >
            <span>
              Logged by {route.creator.full_name} · {route.creator.home_university}
            </span>
            <span style={{ color: '#1B4D3E', fontWeight: 700 }}>eurotrail</span>
          </div>
        </div>
      </div>
    ),
    {
      width: 1080,
      height: 1920,
    },
  );
}
