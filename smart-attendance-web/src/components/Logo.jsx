export default function Logo({ size = 120 }) {
  return (
    <div className="logo-card glass" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" width={size * 0.6} height={size * 0.6}>
        <defs>
          <linearGradient id="w1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#C9D6FF" />
          </linearGradient>
          <linearGradient id="w2" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#4F8BFF" /><stop offset="1" stopColor="#2A55E8" />
          </linearGradient>
          <linearGradient id="w3" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#2A55E8" /><stop offset="1" stopColor="#1B2FC0" />
          </linearGradient>
        </defs>
        <path d="M58 6 C80 14 84 34 70 46 C62 52 56 44 60 34 C64 24 52 16 58 6Z" fill="url(#w1)" />
        <path d="M36 26 C62 34 70 58 52 74 C44 80 34 72 40 60 C46 48 28 40 36 26Z" fill="url(#w2)" />
        <path d="M16 44 C40 50 50 74 34 92 C28 96 18 90 22 80 C26 68 8 62 16 44Z" fill="url(#w3)" />
      </svg>
    </div>
  );
}