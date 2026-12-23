import { type CSSProperties, type JSX, useId } from 'react';

export function PearlTrio({
  withLines = false,
  className = '',
}: {
  readonly withLines?: boolean;
  readonly className?: string;
}): JSX.Element {
  return (
    <div aria-hidden="true" className={`flex items-center justify-center gap-3 ${className}`}>
      {withLines ? (
        <span
          className="h-px w-12"
          style={{ background: 'linear-gradient(90deg, transparent, #C2A65A)' }}
        />
      ) : null}
      <span className="flex items-center gap-2">
        <span className="rb-pearl rb-pearl-sm" />
        <span className="rb-pearl rb-pearl-md" />
        <span className="rb-pearl rb-pearl-sm" />
      </span>
      {withLines ? (
        <span
          className="h-px w-12"
          style={{ background: 'linear-gradient(90deg, #C2A65A, transparent)' }}
        />
      ) : null}
    </div>
  );
}

/**
 * Sculpted tulip bloom centered at (0, 0) at the calyx/stem attachment,
 * blooming straight upward along -Y so `translate(x, y) rotate(angle)`
 * aligns the flower axis identically with its stem tangent.
 */
function TulipHead({
  outerFill,
  innerFill,
  strokeColor = '#C5AC62',
}: {
  readonly outerFill: string;
  readonly innerFill: string;
  readonly strokeColor?: string;
}): JSX.Element {
  return (
    <>
      {/* Left outer petal */}
      <path
        d="M-0.8 0 C -10.5 -2.5, -13.2 -13.5, -8.2 -25 C -4 -21.5, -1.6 -12.5, -0.2 -1.5 Z"
        fill={outerFill}
        stroke={strokeColor}
        strokeOpacity="0.32"
        strokeWidth="0.65"
      />
      {/* Right outer petal */}
      <path
        d="M0.8 0 C 10.5 -2.5, 13.2 -13.5, 8.2 -25 C 4 -21.5, 1.6 -12.5, 0.2 -1.5 Z"
        fill={outerFill}
        stroke={strokeColor}
        strokeOpacity="0.32"
        strokeWidth="0.65"
      />
      {/* Cupped center inner petal */}
      <path
        d="M0 0.4 C -7.4 -2.8, -8.2 -16.5, 0 -28.5 C 8.2 -16.5, 7.4 -2.8, 0 0.4 Z"
        fill={innerFill}
        stroke={strokeColor}
        strokeOpacity="0.28"
        strokeWidth="0.6"
      />
      {/* Subtle olive-sage calyx cradling the base at (0, 0) */}
      <path
        d="M-3.6 0.6 C -2.6 -2.8, 2.6 -2.8, 3.6 0.6 C 1.5 2.1, -1.5 2.1, -3.6 0.6 Z"
        fill="#596A47"
      />
    </>
  );
}

/**
 * Corner botanical sprig (olive/sage leaves + butter-yellow & ivory tulips + tiny pearls)
 * matching the envelope tulip bouquet style on both the envelope canvas and hero card.
 */
export function CornerTulipBranch({
  position,
  className = '',
}: {
  readonly position: 'top-left' | 'bottom-right';
  readonly className?: string;
}): JSX.Element {
  const isBottomRight = position === 'bottom-right';

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 220 200"
      fill="none"
      className={`pointer-events-none select-none ${className}`}
      style={isBottomRight ? { transform: 'rotate(180deg)' } : undefined}
    >
      <defs>
        <linearGradient id={`rb-leaf-${position}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#6D7D5C" />
          <stop offset="100%" stopColor="#4F5E41" />
        </linearGradient>
        <linearGradient id={`rb-petal-yellow-${position}`} x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stopColor="#DEC262" />
          <stop offset="50%" stopColor="#F5E59F" />
          <stop offset="100%" stopColor="#FFFDF5" />
        </linearGradient>
        <linearGradient id={`rb-petal-yellow-outer-${position}`} x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stopColor="#D7BA5A" />
          <stop offset="65%" stopColor="#EFE092" />
          <stop offset="100%" stopColor="#FBF6DC" />
        </linearGradient>
        <linearGradient id={`rb-petal-ivory-${position}`} x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stopColor="#E6D9B4" />
          <stop offset="55%" stopColor="#F8F3E1" />
          <stop offset="100%" stopColor="#FFFFFF" />
        </linearGradient>
        <radialGradient id={`rb-pearl-grad-${position}`} cx="35%" cy="30%" r="65%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="65%" stopColor="#F5F2E9" />
          <stop offset="100%" stopColor="#D6CFC0" />
        </radialGradient>
      </defs>

      {/* Main botanical stems — each ends cleanly at the centered base of its tulip */}
      <path
        d="M-6 10 C 36 12, 82 20, 128 38"
        stroke="#5E6E4D"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M-8 -6 C 32 22, 72 52, 108 88"
        stroke="#526142"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M6 -6 C 18 36, 32 80, 52 120"
        stroke="#5E6E4D"
        strokeWidth="1.8"
        strokeLinecap="round"
      />

      {/* Sage & olive leaves with delicate gold edges matching the envelope bouquet */}
      <path
        d="M42 15 C 66 2, 92 4, 110 16 C 88 22, 62 22, 42 15 Z"
        fill={`url(#rb-leaf-${position})`}
        stroke="#C5AC62"
        strokeWidth="0.75"
        opacity="0.88"
      />
      <path
        d="M44 36 C 70 30, 96 40, 112 56 C 86 60, 60 52, 44 36 Z"
        fill={`url(#rb-leaf-${position})`}
        stroke="#C5AC62"
        strokeWidth="0.75"
        opacity="0.92"
      />
      <path
        d="M28 58 C 52 68, 70 90, 76 114 C 52 104, 34 82, 28 58 Z"
        fill={`url(#rb-leaf-${position})`}
        stroke="#C5AC62"
        strokeWidth="0.75"
        opacity="0.9"
      />
      <path
        d="M16 48 C 4 72, 4 98, 16 118 C 26 98, 26 72, 16 48 Z"
        fill="#6D7D5C"
        stroke="#C5AC62"
        strokeWidth="0.75"
        opacity="0.82"
      />

      {/* Upper-right ivory & cream tulip — centered and tangent-aligned (+111deg) */}
      <g transform="translate(128 38) rotate(111) scale(0.95)">
        <TulipHead
          outerFill={`url(#rb-petal-ivory-${position})`}
          innerFill={`url(#rb-petal-yellow-${position})`}
        />
      </g>

      {/* Center primary butter-yellow tulip — centered and tangent-aligned (+135deg) */}
      <g transform="translate(108 88) rotate(135) scale(1.12)">
        <TulipHead
          outerFill={`url(#rb-petal-yellow-outer-${position})`}
          innerFill={`url(#rb-petal-yellow-${position})`}
        />
      </g>

      {/* Lower-left butter-yellow tulip — centered and tangent-aligned (+153deg) */}
      <g transform="translate(52 120) rotate(153) scale(0.96)">
        <TulipHead
          outerFill={`url(#rb-petal-yellow-outer-${position})`}
          innerFill={`url(#rb-petal-yellow-${position})`}
        />
      </g>

      {/* Luminous tiny pearls */}
      <circle cx="92" cy="40" r="3.4" fill={`url(#rb-pearl-grad-${position})`} />
      <circle cx="72" cy="76" r="3.2" fill={`url(#rb-pearl-grad-${position})`} />
      <circle cx="38" cy="100" r="3" fill={`url(#rb-pearl-grad-${position})`} />
      <circle cx="90" cy="96" r="2.5" fill="#DEC262" opacity="0.82" />
    </svg>
  );
}

/**
 * Bouquet of 3 butter-yellow & ivory tulips with gold-outlined olive stems & pearls
 * pinned on the bottom-left face of the olive envelope.
 */
export function EnvelopeTulipBouquet({
  className = '',
}: {
  readonly className?: string;
}): JSX.Element {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 130 140"
      fill="none"
      className={`pointer-events-none select-none ${className}`}
    >
      <defs>
        <linearGradient id="rb-env-tulip-gold" x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stopColor="#E1C668" />
          <stop offset="55%" stopColor="#F5E59F" />
          <stop offset="100%" stopColor="#FFFDF5" />
        </linearGradient>
        <linearGradient id="rb-env-tulip-outer" x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stopColor="#D7BA5A" />
          <stop offset="65%" stopColor="#F2E196" />
          <stop offset="100%" stopColor="#FBF6DC" />
        </linearGradient>
        <radialGradient id="rb-env-pearl" cx="35%" cy="30%" r="65%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="70%" stopColor="#F4F0E6" />
          <stop offset="100%" stopColor="#CFC8B7" />
        </radialGradient>
      </defs>

      {/* Stems — each ends cleanly at the centered base of its tulip */}
      <path
        d="M32 128 C 28 96, 26 68, 24 40"
        stroke="#C5AC62"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M32 128 C 45 96, 58 68, 70 42"
        stroke="#C5AC62"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M32 128 C 56 108, 78 92, 96 74"
        stroke="#C5AC62"
        strokeWidth="1.6"
        strokeLinecap="round"
      />

      {/* Olive-sage leaves with subtle gold outline */}
      <path
        d="M30 98 C 16 84, 14 66, 20 52 C 30 62, 36 80, 30 98 Z"
        fill="#596A47"
        stroke="#C5AC62"
        strokeWidth="0.9"
      />
      <path
        d="M42 82 C 38 64, 42 48, 50 38 C 56 50, 54 68, 42 82 Z"
        fill="#697B55"
        stroke="#C5AC62"
        strokeWidth="0.9"
      />
      <path
        d="M52 108 C 66 98, 82 98, 94 106 C 80 114, 64 116, 52 108 Z"
        fill="#596A47"
        stroke="#C5AC62"
        strokeWidth="0.9"
      />

      {/* Left tulip — tangent-aligned (-4deg) */}
      <g transform="translate(24 40) rotate(-4) scale(0.84)">
        <TulipHead outerFill="url(#rb-env-tulip-outer)" innerFill="url(#rb-env-tulip-gold)" />
      </g>

      {/* Center tulip — tangent-aligned (+25deg) */}
      <g transform="translate(70 42) rotate(25) scale(0.88)">
        <TulipHead outerFill="url(#rb-env-tulip-outer)" innerFill="url(#rb-env-tulip-gold)" />
      </g>

      {/* Right tulip — tangent-aligned (+45deg) */}
      <g transform="translate(96 74) rotate(45) scale(0.82)">
        <TulipHead outerFill="url(#rb-env-tulip-outer)" innerFill="url(#rb-env-tulip-gold)" />
      </g>

      {/* Tiny luminous pearls */}
      <circle cx="34" cy="58" r="2.7" fill="url(#rb-env-pearl)" />
      <circle cx="58" cy="66" r="2.6" fill="url(#rb-env-pearl)" />
      <circle cx="68" cy="90" r="2.8" fill="url(#rb-env-pearl)" />
    </svg>
  );
}

/**
 * Dark olive ribbon bow with dangling gold chain holding pearl -> gold heart -> pearl -> gold star
 * pinned on the top-right corner of the olive envelope.
 */
export function EnvelopePearlCharm({
  className = '',
}: {
  readonly className?: string;
}): JSX.Element {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 136"
      fill="none"
      className={`pointer-events-none select-none ${className}`}
    >
      <defs>
        <radialGradient id="rb-charm-pearl" cx="35%" cy="30%" r="65%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="68%" stopColor="#F3EFE4" />
          <stop offset="100%" stopColor="#C8C0AE" />
        </radialGradient>
      </defs>

      {/* Ribbon bow */}
      <path
        d="M32 18 C 21 7, 6 9, 9 20 C 11 28, 24 26, 32 20 Z"
        fill="#4E603B"
        stroke="#222C18"
        strokeWidth="1.15"
      />
      <path
        d="M32 18 C 43 7, 58 9, 55 20 C 53 28, 40 26, 32 20 Z"
        fill="#4E603B"
        stroke="#222C18"
        strokeWidth="1.15"
      />
      <path
        d="M30 22 L 21 39 L 27.5 36.5 L 32 24 Z"
        fill="#3D4D2E"
        stroke="#222C18"
        strokeWidth="0.7"
      />
      <path
        d="M34 22 L 43 39 L 36.5 36.5 L 32 24 Z"
        fill="#3D4D2E"
        stroke="#222C18"
        strokeWidth="0.7"
      />
      <rect
        x="27.5"
        y="14.5"
        width="9"
        height="9"
        rx="3.2"
        fill="#596C44"
        stroke="#D5BC72"
        strokeWidth="1"
      />

      {/* Vertical gold thread */}
      <line x1="32" y1="24" x2="32" y2="112" stroke="#D5BC72" strokeWidth="1" />

      {/* Top pearl */}
      <circle cx="32" cy="48" r="5" fill="url(#rb-charm-pearl)" />

      {/* Gold heart outline */}
      <path
        d="M32 76 C 28 72, 23 68, 23 63.5 C 23 60.5, 25.5 58.5, 28.2 58.5 C 30 58.5, 31.3 59.6, 32 61 C 32.7 59.6, 34 58.5, 35.8 58.5 C 38.5 58.5, 41 60.5, 41 63.5 C 41 68, 36 72, 32 76 Z"
        stroke="#D8BD70"
        strokeWidth="1.5"
        fill="none"
      />

      {/* Second pearl */}
      <circle cx="32" cy="92" r="4.5" fill="url(#rb-charm-pearl)" />

      {/* Bottom gold star */}
      <path
        d="M32 105 L 34.1 110.2 L 39.7 110.6 L 35.4 114.2 L 36.8 119.6 L 32 116.6 L 27.2 119.6 L 28.6 114.2 L 24.3 110.6 L 29.9 110.2 Z"
        fill="#E5CB7C"
      />
    </svg>
  );
}

/**
 * Embossed gold wax seal with monogram & olive ribbon bow tucked underneath.
 * Renders the two initials slightly larger than the ampersand (e.g. "S&J").
 */
export function WaxSealMonogram({
  monogram,
  imageUrl,
  className = '',
}: {
  readonly monogram: string;
  readonly imageUrl?: string | undefined;
  readonly className?: string;
}): JSX.Element {
  const uid = useId().replace(/:/g, '');
  const ampParts = /^([^&]+)&([^&]+)$/.exec(monogram.trim());

  const outerWaxPath =
    'M 60 9 C 68 9, 73 18, 82 22 C 92 26, 100 30, 101 41 C 102 49, 109 53, 109 61 C 109 69, 103 75, 102 84 C 101 97, 92 108, 79 109 C 71 109, 67 107, 60 109 C 52 111, 46 115, 39 114 C 31 113, 28 104, 24 96 C 19 88, 10 83, 10 72 C 10 62, 16 56, 17 47 C 18 35, 20 25, 31 22 C 42 19, 51 9, 60 9 Z';
  const raisedBeadPath =
    'M 60 15.5 C 66.5 15.5, 71 22.5, 78.5 26 C 87 30, 94 33.5, 95 43 C 96 49.5, 102 53.5, 102 61 C 102 67.5, 97 73, 96 81 C 95 92, 87.5 101.5, 77 102.5 C 70.5 103, 66.5 101.5, 60 103 C 53.5 104.5, 48 108, 41.5 107 C 35 106, 32.5 98.5, 29 91.5 C 24.5 84.5, 17 80.5, 17 71 C 17 62.5, 22 57.5, 23 49.5 C 24 39.5, 26 31, 35 28 C 44 25, 52.5 15.5, 60 15.5 Z';

  return (
    <div className={`relative inline-flex flex-col items-center justify-center ${className}`}>
      {/* Hand-poured antique gold wax seal with recessed stamped basin */}
      <div className="relative z-10 flex size-[88px] items-center justify-center sm:size-[100px]">
        <svg
          aria-hidden="true"
          viewBox="0 0 120 120"
          className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
        >
          <defs>
            <filter id={`rb-wax-shadow-${uid}`} x="-25%" y="-25%" width="150%" height="150%">
              <feDropShadow
                dx="0"
                dy="4"
                stdDeviation="4"
                floodColor="#10160A"
                floodOpacity="0.58"
              />
              <feDropShadow
                dx="0"
                dy="1.2"
                stdDeviation="1.2"
                floodColor="#0E1408"
                floodOpacity="0.45"
              />
            </filter>

            <radialGradient id={`rb-wax-body-${uid}`} cx="32%" cy="26%" r="74%">
              <stop offset="0%" stopColor="#F7E49E" />
              <stop offset="30%" stopColor="#E4C36A" />
              <stop offset="64%" stopColor="#C69E3F" />
              <stop offset="86%" stopColor="#9E7722" />
              <stop offset="100%" stopColor="#6A4B0E" />
            </radialGradient>

            <linearGradient id={`rb-wax-rim-light-${uid}`} x1="12%" y1="10%" x2="88%" y2="90%">
              <stop offset="0%" stopColor="#FFF6CC" stopOpacity="0.85" />
              <stop offset="48%" stopColor="#E5C56E" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#4D3408" stopOpacity="0.72" />
            </linearGradient>

            <radialGradient id={`rb-wax-basin-${uid}`} cx="64%" cy="68%" r="72%">
              <stop offset="0%" stopColor="#ECD284" />
              <stop offset="42%" stopColor="#DFC068" />
              <stop offset="78%" stopColor="#A78028" />
              <stop offset="100%" stopColor="#8C671A" />
            </radialGradient>

            <linearGradient id={`rb-wax-basin-shadow-${uid}`} x1="15%" y1="12%" x2="85%" y2="88%">
              <stop offset="0%" stopColor="#4B3207" stopOpacity="0.78" />
              <stop offset="50%" stopColor="#9E7722" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#FFF3C2" stopOpacity="0.72" />
            </linearGradient>

            <filter id={`rb-wax-grain-${uid}`} x="0%" y="0%" width="100%" height="100%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.85"
                numOctaves="3"
                seed="7"
                result="noise"
              />
              <feColorMatrix type="saturate" values="0" in="noise" />
            </filter>

            <filter id={`rb-wax-rim-blur-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="2.2" />
            </filter>

            <filter id={`rb-wax-sheen-blur-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="1.1" />
            </filter>

            <clipPath id={`rb-wax-clip-${uid}`}>
              <path d={outerWaxPath} />
            </clipPath>
          </defs>

          {/* Outer organic poured-wax silhouette */}
          <path
            d={outerWaxPath}
            fill={`url(#rb-wax-body-${uid})`}
            filter={`url(#rb-wax-shadow-${uid})`}
          />

          {/* Subtle wax grain, rolled molten rim, and specular catchlights */}
          <g clipPath={`url(#rb-wax-clip-${uid})`}>
            <rect
              x="0"
              y="0"
              width="120"
              height="120"
              filter={`url(#rb-wax-grain-${uid})`}
              opacity="0.09"
              style={{ mixBlendMode: 'overlay' }}
            />
            <path
              d={raisedBeadPath}
              fill="none"
              stroke={`url(#rb-wax-rim-light-${uid})`}
              strokeWidth="7.5"
              opacity="0.72"
            />
            <path
              d="M 48 18 C 53 13.5, 61 12.5, 69 17.5"
              fill="none"
              stroke="#FFF8D6"
              strokeWidth="2.4"
              strokeLinecap="round"
              opacity="0.72"
              filter={`url(#rb-wax-sheen-blur-${uid})`}
            />
            <path
              d="M 92 31 C 96 34.5, 97.5 39, 97 44"
              fill="none"
              stroke="#FFF6CE"
              strokeWidth="1.8"
              strokeLinecap="round"
              opacity="0.52"
              filter={`url(#rb-wax-sheen-blur-${uid})`}
            />
            <path
              d="M 104 54 C 106 58.5, 105.5 63.5, 102.5 68"
              fill="none"
              stroke="#FFF8D6"
              strokeWidth="2.1"
              strokeLinecap="round"
              opacity="0.65"
              filter={`url(#rb-wax-sheen-blur-${uid})`}
            />
            <path
              d="M 96 90 C 93 98, 86 103.5, 78 104.5"
              fill="none"
              stroke="#FFF6CE"
              strokeWidth="2.1"
              strokeLinecap="round"
              opacity="0.58"
              filter={`url(#rb-wax-sheen-blur-${uid})`}
            />
            <path
              d="M 47 109 C 41 111.5, 36 110, 32.5 105"
              fill="none"
              stroke="#FFF8D6"
              strokeWidth="2.3"
              strokeLinecap="round"
              opacity="0.68"
              filter={`url(#rb-wax-sheen-blur-${uid})`}
            />
            <path
              d="M 15.5 64 C 13.5 70.5, 14.5 77.5, 19.5 83.5"
              fill="none"
              stroke="#FFF8D6"
              strokeWidth="2.3"
              strokeLinecap="round"
              opacity="0.68"
              filter={`url(#rb-wax-sheen-blur-${uid})`}
            />
            <path
              d="M 22 40 C 23 32, 27 27, 35 25"
              fill="none"
              stroke="#FFF8D6"
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.55"
              filter={`url(#rb-wax-sheen-blur-${uid})`}
            />
            <path
              d={outerWaxPath}
              fill="none"
              stroke="#4A3207"
              strokeWidth="4"
              opacity="0.35"
              filter={`url(#rb-wax-rim-blur-${uid})`}
            />
          </g>

          {/* Crisp circular stamp ridge */}
          <circle
            cx="60"
            cy="62"
            r="36.5"
            fill="none"
            stroke={`url(#rb-wax-rim-light-${uid})`}
            strokeWidth="2.6"
            opacity="0.85"
          />

          {/* Deeply recessed circular stamped basin */}
          <circle cx="60" cy="62" r="33.5" fill={`url(#rb-wax-basin-${uid})`} />
          <circle
            cx="60"
            cy="62"
            r="32.7"
            fill="none"
            stroke={`url(#rb-wax-basin-shadow-${uid})`}
            strokeWidth="2.8"
          />

          {/* Delicate engraved inner hairline ring */}
          <circle
            cx="60"
            cy="62"
            r="29"
            fill="none"
            stroke="#6B4C10"
            strokeWidth="0.7"
            opacity="0.45"
          />
          <circle
            cx="60.4"
            cy="62.5"
            r="29"
            fill="none"
            stroke="#FFF2C2"
            strokeWidth="0.6"
            opacity="0.42"
          />
        </svg>

        <span
          data-testid="wax-seal-monogram"
          className="relative z-10 mt-[2px] inline-flex items-baseline justify-center italic tracking-wide"
          style={{
            fontFamily: "Garamond, 'Baskerville Old Face', 'Palatino Linotype', Georgia, serif",
            color: '#3E2B09',
            textShadow: '0 1px 0 rgba(255, 246, 204, 0.58), 0 -0.75px 0.6px rgba(48, 30, 4, 0.35)',
          }}
        >
          {imageUrl ? (
            <img
              data-testid="wax-seal-monogram-image"
              src={imageUrl}
              alt={monogram ? `${monogram} monogram` : 'Wedding monogram'}
              className="size-10 object-contain sm:size-11"
              style={{
                filter:
                  'drop-shadow(0 1px 0 rgba(255, 246, 204, 0.55)) drop-shadow(0 -0.6px 0.8px rgba(48, 30, 4, 0.38))',
              }}
            />
          ) : ampParts ? (
            <>
              <span
                data-testid="wax-seal-initial-first"
                className="text-[20px] leading-none sm:text-[23px]"
              >
                {ampParts[1]}
              </span>
              <span
                data-testid="wax-seal-ampersand"
                className="mx-[1px] text-[13px] leading-none opacity-90 sm:text-[15px]"
              >
                &amp;
              </span>
              <span
                data-testid="wax-seal-initial-second"
                className="text-[20px] leading-none sm:text-[23px]"
              >
                {ampParts[2]}
              </span>
            </>
          ) : (
            <span className="text-base sm:text-lg">{monogram}</span>
          )}
        </span>
      </div>

      {/* Olive ribbon bow peeking cleanly beneath the wax seal */}
      <svg
        aria-hidden="true"
        viewBox="0 0 68 32"
        fill="none"
        className="-mt-3 h-8 w-16 drop-shadow-[0_3px_5px_rgba(16,22,10,0.45)]"
      >
        <path
          d="M34 11 C 23 2, 7 4, 9 15 C 11 22, 24 19, 34 14 Z"
          fill="#4F613C"
          stroke="#232E19"
          strokeWidth="1.15"
        />
        <path
          d="M34 11 C 45 2, 61 4, 59 15 C 57 22, 44 19, 34 14 Z"
          fill="#4F613C"
          stroke="#232E19"
          strokeWidth="1.15"
        />
        <path
          d="M31 14 L 21 30 L 27.5 27.5 L 33.5 16 Z"
          fill="#3D4C2D"
          stroke="#232E19"
          strokeWidth="0.8"
        />
        <path
          d="M37 14 L 47 30 L 40.5 27.5 L 34.5 16 Z"
          fill="#3D4C2D"
          stroke="#232E19"
          strokeWidth="0.8"
        />
        <rect
          x="30.5"
          y="9"
          width="7"
          height="7"
          rx="2.5"
          fill="#5D7148"
          stroke="#D5BC72"
          strokeWidth="0.9"
        />
      </svg>
    </div>
  );
}

interface BotanicalPetalParticle {
  readonly leftPercent: number;
  readonly topPercent: number;
  readonly sizePx: number;
  readonly durationSec: number;
  readonly delaySec: number;
  readonly swayPx: number;
  readonly color: string;
  readonly opacity: number;
}

const ROYAL_BOTANICAL_PETALS: readonly BotanicalPetalParticle[] = [
  {
    leftPercent: 3,
    topPercent: -10,
    sizePx: 18,
    durationSec: 12.5,
    delaySec: 0,
    swayPx: 40,
    color: '#F5E59F',
    opacity: 0.8,
  },
  {
    leftPercent: 7,
    topPercent: -12,
    sizePx: 14,
    durationSec: 15.5,
    delaySec: -6.2,
    swayPx: -32,
    color: '#FFFBF0',
    opacity: 0.84,
  },
  {
    leftPercent: 11,
    topPercent: -9,
    sizePx: 21,
    durationSec: 14,
    delaySec: -3.1,
    swayPx: 44,
    color: '#EFE092',
    opacity: 0.76,
  },
  {
    leftPercent: 15,
    topPercent: -13,
    sizePx: 15,
    durationSec: 16.5,
    delaySec: -10.4,
    swayPx: -36,
    color: '#FAF2CE',
    opacity: 0.82,
  },
  {
    leftPercent: 19,
    topPercent: -10,
    sizePx: 17,
    durationSec: 13.5,
    delaySec: -7.8,
    swayPx: 34,
    color: '#E8CF74',
    opacity: 0.7,
  },
  {
    leftPercent: 23,
    topPercent: -8,
    sizePx: 20,
    durationSec: 14.5,
    delaySec: -1.6,
    swayPx: -42,
    color: '#F5E59F',
    opacity: 0.78,
  },
  {
    leftPercent: 27,
    topPercent: -11,
    sizePx: 13,
    durationSec: 17.5,
    delaySec: -12.1,
    swayPx: 28,
    color: '#FFFDF5',
    opacity: 0.85,
  },
  {
    leftPercent: 31,
    topPercent: -14,
    sizePx: 16,
    durationSec: 15,
    delaySec: -4.9,
    swayPx: -30,
    color: '#FAF2CE',
    opacity: 0.8,
  },
  {
    leftPercent: 35,
    topPercent: -9,
    sizePx: 19,
    durationSec: 13,
    delaySec: -9.3,
    swayPx: 38,
    color: '#EFE092',
    opacity: 0.74,
  },
  {
    leftPercent: 39,
    topPercent: -12,
    sizePx: 14,
    durationSec: 16,
    delaySec: -2.4,
    swayPx: -34,
    color: '#E8CF74',
    opacity: 0.68,
  },
  {
    leftPercent: 43,
    topPercent: -10,
    sizePx: 18,
    durationSec: 14.2,
    delaySec: -11.2,
    swayPx: 36,
    color: '#F5E59F',
    opacity: 0.78,
  },
  {
    leftPercent: 47,
    topPercent: -11,
    sizePx: 22,
    durationSec: 12.8,
    delaySec: -5.5,
    swayPx: -44,
    color: '#FFFBF0',
    opacity: 0.82,
  },
  {
    leftPercent: 51,
    topPercent: -9,
    sizePx: 15,
    durationSec: 16.8,
    delaySec: -8.7,
    swayPx: 30,
    color: '#FAF2CE',
    opacity: 0.8,
  },
  {
    leftPercent: 55,
    topPercent: -13,
    sizePx: 17,
    durationSec: 14.8,
    delaySec: -0.9,
    swayPx: -38,
    color: '#EFE092',
    opacity: 0.75,
  },
  {
    leftPercent: 59,
    topPercent: -10,
    sizePx: 14,
    durationSec: 17.2,
    delaySec: -13.4,
    swayPx: 32,
    color: '#FFFDF5',
    opacity: 0.84,
  },
  {
    leftPercent: 63,
    topPercent: -8,
    sizePx: 20,
    durationSec: 13.2,
    delaySec: -3.8,
    swayPx: -36,
    color: '#F5E59F',
    opacity: 0.76,
  },
  {
    leftPercent: 67,
    topPercent: -12,
    sizePx: 16,
    durationSec: 15.8,
    delaySec: -9.9,
    swayPx: 42,
    color: '#E8CF74',
    opacity: 0.7,
  },
  {
    leftPercent: 71,
    topPercent: -10,
    sizePx: 19,
    durationSec: 14.4,
    delaySec: -6.7,
    swayPx: -34,
    color: '#FAF2CE',
    opacity: 0.82,
  },
  {
    leftPercent: 75,
    topPercent: -13,
    sizePx: 15,
    durationSec: 16.4,
    delaySec: -1.9,
    swayPx: 34,
    color: '#FFFBF0',
    opacity: 0.84,
  },
  {
    leftPercent: 79,
    topPercent: -9,
    sizePx: 17,
    durationSec: 13.8,
    delaySec: -11.8,
    swayPx: -40,
    color: '#F5E59F',
    opacity: 0.78,
  },
  {
    leftPercent: 83,
    topPercent: -11,
    sizePx: 21,
    durationSec: 15.2,
    delaySec: -4.3,
    swayPx: 38,
    color: '#EFE092',
    opacity: 0.74,
  },
  {
    leftPercent: 87,
    topPercent: -10,
    sizePx: 14,
    durationSec: 17.6,
    delaySec: -8.1,
    swayPx: -28,
    color: '#FAF2CE',
    opacity: 0.82,
  },
  {
    leftPercent: 91,
    topPercent: -12,
    sizePx: 18,
    durationSec: 13.6,
    delaySec: -2.7,
    swayPx: 36,
    color: '#E8CF74',
    opacity: 0.7,
  },
  {
    leftPercent: 95,
    topPercent: -9,
    sizePx: 15,
    durationSec: 16.2,
    delaySec: -10.6,
    swayPx: -32,
    color: '#FFFDF5',
    opacity: 0.84,
  },
  {
    leftPercent: 17,
    topPercent: -11,
    sizePx: 13,
    durationSec: 18.2,
    delaySec: -14.2,
    swayPx: 26,
    color: '#F5E59F',
    opacity: 0.74,
  },
  {
    leftPercent: 69,
    topPercent: -10,
    sizePx: 14,
    durationSec: 18.5,
    delaySec: -13.9,
    swayPx: -28,
    color: '#EFE092',
    opacity: 0.74,
  },
];

/**
 * Gentle drifting butter-yellow & ivory tulip petals for the Royal Botanical
 * envelope cover and opened invitation letter.
 */
export function RoyalBotanicalFallingPetals({
  fixed = false,
  className = '',
}: {
  readonly fixed?: boolean;
  readonly className?: string;
}): JSX.Element {
  return (
    <div
      aria-hidden="true"
      data-testid="royal-botanical-falling-petals"
      className={`pointer-events-none ${fixed ? 'fixed inset-0' : 'absolute inset-0'} z-[15] overflow-hidden select-none ${className}`}
    >
      {ROYAL_BOTANICAL_PETALS.map((petal, idx) => (
        <span
          key={idx}
          className="inv-ambient-fall absolute"
          style={
            {
              left: `${petal.leftPercent}%`,
              top: `${petal.topPercent}%`,
              width: `${petal.sizePx}px`,
              height: `${petal.sizePx}px`,
              color: petal.color,
              '--inv-p-duration': `${petal.durationSec}s`,
              '--inv-p-delay': `${petal.delaySec}s`,
              '--inv-p-sway': `${petal.swayPx}px`,
            } as CSSProperties
          }
        >
          <svg
            viewBox="0 0 24 24"
            fill="currentColor"
            className="h-full w-full drop-shadow-[0_1px_2px_rgba(62,76,48,0.12)]"
            style={{ opacity: petal.opacity }}
          >
            <path
              d="M12 2C8.8 5.4 6 9.4 6.4 14C6.8 17.8 9.2 20.6 12 21.5C14.8 20.6 17.2 17.8 17.6 14C18 9.4 15.2 5.4 12 2Z"
              stroke="#C5AC62"
              strokeOpacity="0.35"
              strokeWidth="0.7"
            />
          </svg>
        </span>
      ))}
    </div>
  );
}

/**
 * Curly upward gold arrow beside "Tap to Open".
 */
export function CurlyGoldArrow({ className = '' }: { readonly className?: string }): JSX.Element {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 28 32"
      fill="none"
      className={`inline-block h-6 w-5 ${className}`}
    >
      <path
        d="M5 27 C 15 26, 21 20, 17 15 C 14 12, 10 15, 13 18 C 16 20, 21 15, 20 5"
        stroke="#C2A65A"
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M15.5 9.5 L 20 4.5 L 24 9.5"
        stroke="#C2A65A"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}
