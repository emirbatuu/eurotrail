export interface BrandMarkProps {
  className?: string;
}

export function BrandMark({ className = 'h-9 w-9' }: BrandMarkProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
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
        d="M12 43Q32 36.5 52 43"
        stroke="#F4CF86"
        strokeOpacity="0.18"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      <path
        d="M18 45C18 33 27 39 32 32C37 25 46 31 46 19.5"
        stroke="#F4CF86"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeDasharray="2.8 3.2"
      />
      <circle
        cx="18"
        cy="45"
        r="3.8"
        fill="#8C3B24"
        stroke="#FAF4EA"
        strokeWidth="2.3"
      />
      <circle
        cx="32"
        cy="32"
        r="2.3"
        fill="#FAF4EA"
        stroke="#8C3B24"
        strokeWidth="0.8"
      />
      <circle
        cx="46"
        cy="19.5"
        r="5.8"
        fill="#DE8A33"
        stroke="#FAF4EA"
        strokeWidth="1.8"
      />
      <path
        d="M46 16.2L46.9 18.6L49.3 19.5L46.9 20.4L46 22.8L45.1 20.4L42.7 19.5L45.1 18.6Z"
        fill="#FAF4EA"
      />
    </svg>
  );
}

export default BrandMark;
