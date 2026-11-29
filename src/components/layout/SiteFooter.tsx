import Link from 'next/link';
import { BrandMark } from '@/components/layout/BrandMark';

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-[#E5DEC9] bg-[#F2EDE4]/70">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-end sm:justify-between sm:px-6">
        <div className="max-w-sm space-y-2.5">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <BrandMark className="h-7 w-7 shrink-0" />
            <span className="font-editorial text-lg font-semibold text-[#1C1917]">
              EuroTrail
            </span>
          </Link>
          <p className="text-sm leading-relaxed text-[#57534E]">
            Honest, receipt-backed itineraries shared by Erasmus &amp; university students across
            Europe. No sponsored hotel lists—just trains, hostels, milk bars, and real numbers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[#57534E]">
          <Link href="/explore" className="hover:text-[#1B4D3E] transition-colors">
            Explore Routes
          </Link>
          <Link href="/routes/new" className="hover:text-[#1B4D3E] transition-colors">
            Share a Trip
          </Link>
          <Link href="/profile" className="hover:text-[#1B4D3E] transition-colors">
            Student Passport
          </Link>
          <span className="font-mono text-xs text-[#78716C]">LOCAL-FIRST · ZERO TRACKING</span>
        </div>
      </div>
    </footer>
  );
}

export default SiteFooter;
