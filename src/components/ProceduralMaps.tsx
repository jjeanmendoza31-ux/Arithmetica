import type { MapId } from '../game/types';

interface ProceduralMapProps {
  mapId: MapId;
}

export function ProceduralMapBackdrop({ mapId }: ProceduralMapProps) {
  if (mapId === 'subtraction_canyon') {
    return (
      <svg
        viewBox="0 0 1200 675"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full object-cover select-none pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="canyonBg" cx="50%" cy="48%" r="70%">
            <stop offset="0%" stopColor="#6D331E" />
            <stop offset="55%" stopColor="#4A2115" />
            <stop offset="100%" stopColor="#26110B" />
          </radialGradient>
          <linearGradient id="canyonPath" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#D69F72" />
            <stop offset="100%" stopColor="#A86942" />
          </linearGradient>
        </defs>
        <rect width="1200" height="675" fill="url(#canyonBg)" />
        {/* Layered terracotta contour terraces */}
        <path d="M0 130 Q260 60 520 140 T1200 110 L1200 0 L0 0 Z" fill="#3B1A11" opacity="0.85" />
        <path d="M0 570 Q320 510 640 590 T1200 540 L1200 675 L0 675 Z" fill="#2D130C" opacity="0.9" />
        {/* Winding carved canyon paths */}
        <path
          d="M160 520 C280 410, 420 380, 600 370 C790 360, 920 260, 1020 200"
          fill="none"
          stroke="url(#canyonPath)"
          strokeWidth="66"
          strokeLinecap="round"
        />
        <path
          d="M240 200 C360 280, 460 350, 600 370 C740 390, 820 480, 960 440"
          fill="none"
          stroke="url(#canyonPath)"
          strokeWidth="54"
          strokeLinecap="round"
        />
        {/* Central carved subtraction stone circle */}
        <circle cx="600" cy="370" r="108" fill="#B87A50" stroke="#F4D3A1" strokeWidth="4" />
        <circle cx="600" cy="370" r="88" fill="#8E5434" stroke="#F4D3A1" strokeWidth="1.5" strokeDasharray="10 8" />
        <line x1="552" y1="370" x2="648" y2="370" stroke="#FDE68A" strokeWidth="12" strokeLinecap="round" opacity="0.55" />
        {/* Corner sandstone mesas */}
        <ellipse cx="110" cy="110" rx="130" ry="70" fill="#592819" stroke="#C07E53" strokeWidth="3" />
        <ellipse cx="1090" cy="590" rx="140" ry="75" fill="#592819" stroke="#C07E53" strokeWidth="3" />
        <ellipse cx="1070" cy="95" rx="110" ry="52" fill="#4A2115" stroke="#9A5B37" strokeWidth="2.5" />
        {/* Subtle stone pillars */}
        {[
          [420, 200],
          [780, 210],
          [430, 520],
          [790, 520],
        ].map(([cx, cy], i) => (
          <g key={i}>
            <ellipse cx={cx} cy={cy + 8} rx="22" ry="10" fill="rgba(0,0,0,0.35)" />
            <circle cx={cx} cy={cy} r="17" fill="#C28154" stroke="#FDE68A" strokeWidth="2" />
            <circle cx={cx} cy={cy} r="7" fill="#5A2A18" />
          </g>
        ))}
        {/* Carved geometric crack lines */}
        <path d="M80 340 L210 380 L190 420" stroke="#2D120B" strokeWidth="4" fill="none" opacity="0.6" />
        <path d="M1010 340 L1140 310 L1160 355" stroke="#2D120B" strokeWidth="4" fill="none" opacity="0.6" />
      </svg>
    );
  }

  // Multiplication Citadel
  return (
    <svg
      viewBox="0 0 1200 675"
      preserveAspectRatio="xMidYMid slice"
      className="w-full h-full object-cover select-none pointer-events-none"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="citadelBg" cx="50%" cy="50%" r="70%">
          <stop offset="0%" stopColor="#1F4A4C" />
          <stop offset="60%" stopColor="#132F33" />
          <stop offset="100%" stopColor="#09191B" />
        </radialGradient>
        <pattern id="tileGrid" width="60" height="60" patternUnits="userSpaceOnUse">
          <path d="M 60 0 L 0 0 0 60" fill="none" stroke="rgba(212,162,76,0.16)" strokeWidth="1.2" />
        </pattern>
      </defs>
      <rect width="1200" height="675" fill="url(#citadelBg)" />
      <rect width="1200" height="675" fill="url(#tileGrid)" />
      {/* Four quadrant courtyards */}
      <rect x="140" y="95" width="320" height="190" rx="18" fill="#1E4347" stroke="#D4A24C" strokeWidth="3" />
      <rect x="740" y="95" width="320" height="190" rx="18" fill="#1E4347" stroke="#D4A24C" strokeWidth="3" />
      <rect x="140" y="390" width="320" height="190" rx="18" fill="#1E4347" stroke="#D4A24C" strokeWidth="3" />
      <rect x="740" y="390" width="320" height="190" rx="18" fill="#1E4347" stroke="#D4A24C" strokeWidth="3" />
      {/* Brass lattice walkways */}
      <rect x="520" y="65" width="160" height="545" rx="12" fill="#294D50" stroke="#D4A24C" strokeWidth="2.5" />
      <rect x="120" y="295" width="960" height="85" rx="12" fill="#294D50" stroke="#D4A24C" strokeWidth="2.5" />
      {/* Central multiplication emblem */}
      <circle cx="600" cy="338" r="102" fill="#18363A" stroke="#FDE68A" strokeWidth="4" />
      <circle cx="600" cy="338" r="80" fill="none" stroke="#60A5FA" strokeWidth="2" strokeDasharray="8 6" opacity="0.6" />
      <path d="M558 296 L642 380 M642 296 L558 380" stroke="#FDE68A" strokeWidth="10" strokeLinecap="round" opacity="0.38" />
      {/* Corner brass gears */}
      {[
        [100, 70],
        [1100, 70],
        [100, 605],
        [1100, 605],
      ].map(([cx, cy], i) => (
        <g key={i}>
          <circle cx={cx} cy={cy} r="44" fill="#122B2E" stroke="#D4A24C" strokeWidth="4" strokeDasharray="12 8" />
          <circle cx={cx} cy={cy} r="18" fill="#D4A24C" opacity="0.65" />
        </g>
      ))}
    </svg>
  );
}
