export function AppLogo({ size = 34 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="Каталог 1С-разработок"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="logo-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F2724F" />
          <stop offset="100%" stopColor="#B8321E" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#logo-bg)" />
      {/* Слои-ревизии: стопка версий разработки */}
      <path d="M32 12 55 23 32 34 9 23z" fill="#FFF3EC" opacity="0.95" />
      <path
        d="M10 32.5 32 43.5 54 32.5"
        fill="none"
        stroke="#FFF3EC"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.8"
      />
      <path
        d="M10 42 32 53 54 42"
        fill="none"
        stroke="#FFF3EC"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.6"
      />
    </svg>
  );
}
