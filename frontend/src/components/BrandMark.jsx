export default function BrandMark({ className = 'h-7 w-7' }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="32" height="32" rx="8" fill="#0F172A" />
      <path
        d="M16 10V16M16 16H9.5V21M16 16H22.5V21"
        stroke="#94A3B8"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="8.5" r="2.75" fill="#14B8A6" />
      <circle cx="9.5" cy="22.5" r="2.5" fill="#FFFFFF" />
      <circle cx="22.5" cy="22.5" r="2.5" fill="#FFFFFF" />
    </svg>
  );
}
