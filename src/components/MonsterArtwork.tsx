import type { MonsterArchetype } from '../game/types';

interface MonsterArtworkProps {
  archetype: MonsterArchetype;
  size?: number;
  className?: string;
}

export function MonsterArtwork({ archetype, size = 96, className = '' }: MonsterArtworkProps) {
  switch (archetype) {
    case 'add_slime':
      return (
        <svg viewBox="0 0 120 120" width={size} height={size} className={className} aria-hidden="true">
          <defs>
            <radialGradient id="slimeG" cx="40%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#6EE7B7" />
              <stop offset="65%" stopColor="#10B981" />
              <stop offset="100%" stopColor="#065F46" />
            </radialGradient>
          </defs>
          <ellipse cx="60" cy="100" rx="36" ry="9" fill="rgba(0,0,0,0.35)" />
          <path
            d="M22 86 C20 50, 38 24, 60 24 C82 24, 100 50, 98 86 C96 98, 24 98, 22 86 Z"
            fill="url(#slimeG)"
            stroke="#D1FAE5"
            strokeWidth="2.5"
          />
          <ellipse cx="43" cy="44" rx="8" ry="5" fill="#ECFDF5" opacity="0.5" transform="rotate(-24 43 44)" />
          <circle cx="47" cy="64" r="5" fill="#064E3B" />
          <circle cx="73" cy="64" r="5" fill="#064E3B" />
          <circle cx="48.5" cy="62.5" r="1.8" fill="#ECFDF5" />
          <circle cx="74.5" cy="62.5" r="1.8" fill="#ECFDF5" />
          <path d="M54 78 H66 M60 72 V84" stroke="#FEF3C7" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );

    case 'sum_sprite':
      return (
        <svg viewBox="0 0 120 120" width={size} height={size} className={className} aria-hidden="true">
          <defs>
            <radialGradient id="spriteG" cx="50%" cy="45%" r="55%">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="65%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#92400E" />
            </radialGradient>
          </defs>
          <ellipse cx="60" cy="102" rx="22" ry="7" fill="rgba(0,0,0,0.32)" />
          <path d="M18 48 C30 28, 46 38, 52 52 C38 56, 26 58, 18 48 Z" fill="#FDE68A" opacity="0.82" stroke="#D97706" strokeWidth="1.5" />
          <path d="M102 48 C90 28, 74 38, 68 52 C82 56, 94 58, 102 48 Z" fill="#FDE68A" opacity="0.82" stroke="#D97706" strokeWidth="1.5" />
          <polygon points="60,22 86,58 60,92 34,58" fill="url(#spriteG)" stroke="#FFFBEB" strokeWidth="2.5" />
          <circle cx="51" cy="54" r="4" fill="#451A03" />
          <circle cx="69" cy="54" r="4" fill="#451A03" />
          <path d="M55 68 H65 M60 63 V73" stroke="#FFFBEB" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );

    case 'plus_golem':
      return (
        <svg viewBox="0 0 120 120" width={size} height={size} className={className} aria-hidden="true">
          <ellipse cx="60" cy="104" rx="40" ry="9" fill="rgba(0,0,0,0.42)" />
          <rect x="18" y="42" width="18" height="44" rx="6" fill="#78716C" stroke="#D4A24C" strokeWidth="2.5" />
          <rect x="84" y="42" width="18" height="44" rx="6" fill="#78716C" stroke="#D4A24C" strokeWidth="2.5" />
          <rect x="34" y="24" width="52" height="68" rx="10" fill="#57534E" stroke="#FDE68A" strokeWidth="2.5" />
          <rect x="44" y="34" width="32" height="14" rx="4" fill="#292524" />
          <circle cx="53" cy="41" r="3.5" fill="#FBBF24" />
          <circle cx="67" cy="41" r="3.5" fill="#FBBF24" />
          <path d="M48 68 H72 M60 56 V80" stroke="#F59E0B" strokeWidth="6" strokeLinecap="round" />
          <polygon points="60,12 68,24 52,24" fill="#D4A24C" stroke="#FEF3C7" strokeWidth="1.5" />
        </svg>
      );

    case 'minus_imp':
      return (
        <svg viewBox="0 0 120 120" width={size} height={size} className={className} aria-hidden="true">
          <ellipse cx="60" cy="102" rx="28" ry="8" fill="rgba(0,0,0,0.38)" />
          <path d="M36 36 L24 14 L46 28 Z" fill="#9A3412" stroke="#FDBA74" strokeWidth="2" />
          <path d="M84 36 L96 14 L74 28 Z" fill="#9A3412" stroke="#FDBA74" strokeWidth="2" />
          <circle cx="60" cy="60" r="30" fill="#EA580C" stroke="#FED7AA" strokeWidth="2.5" />
          <path d="M44 52 L54 57" stroke="#431407" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M76 52 L66 57" stroke="#431407" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="50" cy="60" r="3.5" fill="#FEF3C7" />
          <circle cx="70" cy="60" r="3.5" fill="#FEF3C7" />
          <path d="M46 76 H74" stroke="#FFFBEB" strokeWidth="5" strokeLinecap="round" />
        </svg>
      );

    case 'remainder_wolf':
      return (
        <svg viewBox="0 0 120 120" width={size} height={size} className={className} aria-hidden="true">
          <ellipse cx="60" cy="102" rx="36" ry="8" fill="rgba(0,0,0,0.38)" />
          <polygon points="34,42 26,18 48,34" fill="#C2410C" stroke="#FDBA74" strokeWidth="2" />
          <polygon points="86,42 94,18 72,34" fill="#C2410C" stroke="#FDBA74" strokeWidth="2" />
          <path d="M28 58 L44 32 H76 L92 58 L78 88 L60 98 L42 88 Z" fill="#7C2D12" stroke="#FB923C" strokeWidth="2.5" />
          <path d="M44 58 L54 64 L44 68 Z" fill="#FDE047" />
          <path d="M76 58 L66 64 L76 68 Z" fill="#FDE047" />
          <path d="M46 80 H74" stroke="#FED7AA" strokeWidth="4" strokeLinecap="round" />
          <polygon points="60,38 70,48 50,48" fill="#F97316" />
        </svg>
      );

    case 'deficit_sentinel':
      return (
        <svg viewBox="0 0 120 120" width={size} height={size} className={className} aria-hidden="true">
          <ellipse cx="60" cy="104" rx="38" ry="9" fill="rgba(0,0,0,0.45)" />
          <polygon points="60,12 96,44 82,94 38,94 24,44" fill="#881337" stroke="#F59E0B" strokeWidth="3" />
          <polygon points="60,26 80,46 72,82 48,82 40,46" fill="#4C0519" stroke="#FB7185" strokeWidth="1.5" />
          <circle cx="49" cy="48" r="4" fill="#FBBF24" />
          <circle cx="71" cy="48" r="4" fill="#FBBF24" />
          <path d="M42 66 H78" stroke="#FDE68A" strokeWidth="6" strokeLinecap="round" />
          <path d="M16 44 L24 44 M96 44 L104 44" stroke="#F59E0B" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );

    case 'factor_knight':
      return (
        <svg viewBox="0 0 120 120" width={size} height={size} className={className} aria-hidden="true">
          <ellipse cx="60" cy="104" rx="34" ry="8" fill="rgba(0,0,0,0.42)" />
          <path d="M40 24 L60 12 L80 24 L84 62 L60 96 L36 62 Z" fill="#1E3A8A" stroke="#93C5FD" strokeWidth="2.5" />
          <rect x="44" y="34" width="32" height="12" rx="3" fill="#0F172A" />
          <rect x="48" y="38" width="9" height="4" rx="1" fill="#60A5FA" />
          <rect x="63" y="38" width="9" height="4" rx="1" fill="#60A5FA" />
          <path d="M48 60 L72 80 M72 60 L48 80" stroke="#FDE68A" strokeWidth="5" strokeLinecap="round" />
          <rect x="20" y="36" width="14" height="40" rx="5" fill="#3B82F6" stroke="#DBEAFE" strokeWidth="2" />
          <rect x="86" y="36" width="14" height="40" rx="5" fill="#3B82F6" stroke="#DBEAFE" strokeWidth="2" />
        </svg>
      );

    case 'array_drake':
      return (
        <svg viewBox="0 0 120 120" width={size} height={size} className={className} aria-hidden="true">
          <ellipse cx="60" cy="102" rx="38" ry="8" fill="rgba(0,0,0,0.42)" />
          <path d="M12 36 L44 48 L36 74 L18 60 Z" fill="#047857" stroke="#6EE7B7" strokeWidth="2" />
          <path d="M108 36 L76 48 L84 74 L102 60 Z" fill="#047857" stroke="#6EE7B7" strokeWidth="2" />
          <path d="M40 30 L60 18 L80 30 L86 72 L60 94 L34 72 Z" fill="#065F46" stroke="#A7F3D0" strokeWidth="2.5" />
          <circle cx="49" cy="48" r="4" fill="#FDE047" />
          <circle cx="71" cy="48" r="4" fill="#FDE047" />
          <path d="M48 64 L72 82 M72 64 L48 82" stroke="#FEF08A" strokeWidth="4.5" strokeLinecap="round" />
        </svg>
      );

    case 'product_warden':
      return (
        <svg viewBox="0 0 120 120" width={size} height={size} className={className} aria-hidden="true">
          <ellipse cx="60" cy="104" rx="42" ry="9" fill="rgba(0,0,0,0.46)" />
          <polygon points="60,10 100,32 100,74 60,96 20,74 20,32" fill="#1E293B" stroke="#D4A24C" strokeWidth="3.5" />
          <polygon points="60,22 86,38 86,68 60,84 34,68 34,38" fill="#0F172A" stroke="#60A5FA" strokeWidth="1.5" />
          <circle cx="48" cy="44" r="4.5" fill="#FBBF24" />
          <circle cx="72" cy="44" r="4.5" fill="#FBBF24" />
          <path d="M46 58 L74 78 M74 58 L46 78" stroke="#FBBF24" strokeWidth="6" strokeLinecap="round" />
        </svg>
      );

    case 'quotient_wraith':
      return (
        <svg viewBox="0 0 120 120" width={size} height={size} className={className} aria-hidden="true">
          <ellipse cx="60" cy="103" rx="28" ry="7" fill="rgba(0,0,0,0.38)" />
          <path
            d="M30 88 C28 46, 38 18, 60 18 C82 18, 92 46, 90 88 L76 78 L60 94 L44 78 Z"
            fill="#312E81"
            stroke="#C4B5FD"
            strokeWidth="2.5"
          />
          <ellipse cx="49" cy="46" rx="5" ry="3.5" fill="#E9D5FF" />
          <ellipse cx="71" cy="46" rx="5" ry="3.5" fill="#E9D5FF" />
          <path d="M46 68 H74" stroke="#FDE68A" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="60" cy="59" r="3" fill="#FDE68A" />
          <circle cx="60" cy="77" r="3" fill="#FDE68A" />
        </svg>
      );

    case 'fraction_titan':
      return (
        <svg viewBox="0 0 120 120" width={size} height={size} className={className} aria-hidden="true">
          <ellipse cx="60" cy="104" rx="40" ry="9" fill="rgba(0,0,0,0.44)" />
          <path d="M22 28 H98 L88 52 H32 Z" fill="#0284C7" stroke="#BAE6FD" strokeWidth="2.5" />
          <path d="M32 62 H88 L78 92 H42 Z" fill="#1E293B" stroke="#7DD3FC" strokeWidth="2.5" />
          <line x1="16" y1="57" x2="104" y2="57" stroke="#FDE68A" strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="48" cy="40" r="4" fill="#FEF08A" />
          <circle cx="72" cy="40" r="4" fill="#FEF08A" />
          <circle cx="60" cy="76" r="5" fill="#38BDF8" />
        </svg>
      );

    case 'prime_archon':
    default:
      return (
        <svg viewBox="0 0 120 120" width={size} height={size} className={className} aria-hidden="true">
          <ellipse cx="60" cy="105" rx="42" ry="9" fill="rgba(0,0,0,0.5)" />
          <circle cx="60" cy="54" r="42" fill="none" stroke="#D4A24C" strokeWidth="1.5" strokeDasharray="6 5" opacity="0.7" />
          <polygon points="60,8 94,30 98,68 60,96 22,68 26,30" fill="#4C1D95" stroke="#FBBF24" strokeWidth="3" />
          <polygon points="60,20 82,42 74,76 46,76 38,42" fill="#1E1B4B" stroke="#C4B5FD" strokeWidth="1.5" />
          <circle cx="49" cy="44" r="4.5" fill="#FEF08A" />
          <circle cx="71" cy="44" r="4.5" fill="#FEF08A" />
          <line x1="42" y1="62" x2="78" y2="62" stroke="#FBBF24" strokeWidth="4" strokeLinecap="round" />
          <circle cx="60" cy="53" r="3.5" fill="#FBBF24" />
          <circle cx="60" cy="71" r="3.5" fill="#FBBF24" />
        </svg>
      );
  }
}
