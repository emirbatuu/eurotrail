import Link from 'next/link';
import { Plus, User } from 'lucide-react';
import type { Profile } from '@/lib/types/database';
import { BrandMark } from '@/components/layout/BrandMark';

export interface SiteHeaderProps {
  profile?: Profile | null;
  active?: 'home' | 'explore' | 'new' | 'profile' | 'login' | 'route';
}

export function SiteHeader({ profile, active }: SiteHeaderProps) {
  const navLinkClass = (isActive: boolean) =>
    isActive
      ? 'text-[#1B4D3E] font-semibold underline decoration-[#C25934] decoration-2 underline-offset-8'
      : 'text-[#57534E] hover:text-[#1C1917] transition-colors';

  return (
    <header className="sticky top-0 z-40 border-b border-[#E5DEC9] bg-[#FAF7F2]/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <Link href="/" className="group flex items-center gap-2.5">
          <BrandMark className="h-9 w-9 shrink-0 shadow-xs transition-transform duration-300 group-hover:-rotate-3" />
          <div className="leading-none">
            <span className="font-editorial text-xl font-semibold tracking-tight text-[#1C1917]">
              EuroTrail
            </span>
            <span className="hidden font-mono text-[10px] tracking-[0.14em] text-[#78716C] uppercase sm:block">
              Student Field Notes
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-5 text-sm sm:gap-7">
          <Link href="/explore" className={navLinkClass(active === 'explore')}>
            Routes
          </Link>

          <Link
            href="/routes/new"
            className={`hidden items-center gap-1.5 sm:inline-flex ${navLinkClass(active === 'new')}`}
          >
            <Plus className="h-3.5 w-3.5" />
            Log a Trip
          </Link>

          {profile ? (
            <Link
              href="/profile"
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
                active === 'profile'
                  ? 'border-[#1B4D3E] bg-[#1B4D3E] text-[#FAF7F2]'
                  : 'border-[#D8CFC0] bg-white text-[#1C1917] hover:border-[#1B4D3E]'
              }`}
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#E8F0EC] font-mono text-[10px] font-semibold text-[#1B4D3E]">
                {profile.full_name.charAt(0).toUpperCase()}
              </span>
              <span className="max-w-[110px] truncate">{profile.full_name.split(' ')[0]}</span>
            </Link>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#1B4D3E] px-4 py-1.5 text-xs font-medium text-[#FAF7F2] transition-colors hover:bg-[#143B2F] sm:text-sm"
            >
              <User className="h-3.5 w-3.5" />
              .edu Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

export default SiteHeader;
