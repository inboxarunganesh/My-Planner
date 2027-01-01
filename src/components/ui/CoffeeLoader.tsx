import { cn } from '../../utils/cn'

export function CoffeeLoader({
  fullScreen = false,
  className,
}: {
  fullScreen?: boolean
  className?: string
}) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className={cn(
        'flex flex-col items-center justify-center',
        fullScreen ? 'min-h-screen bg-canvas' : 'min-h-[60vh]',
        className,
      )}
    >
      <div className="relative flex flex-col items-center select-none">
        <svg
          width="112"
          height="96"
          viewBox="0 0 112 96"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className="overflow-visible"
        >
          <defs>
            {/* Clip path for the coffee liquid inside the rounded cup body */}
            <clipPath id="pg-cup-inner">
              <path d="M27 36 H75 V58 C75 70.15 65.15 80 53 80 H49 C36.85 80 27 70.15 27 58 V36 Z" />
            </clipPath>
            <linearGradient id="pg-coffee-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E5B85B" />
              <stop offset="100%" stopColor="#C98A2B" />
            </linearGradient>
            <linearGradient id="pg-coffee-wave-back" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8EB69B" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#D9A441" stopOpacity="0.45" />
            </linearGradient>
          </defs>

          {/* Subtle rising steam wisps */}
          <g className="stroke-[#8EB69B] dark:stroke-[#DAF1DE]" strokeWidth="2.4" strokeLinecap="round">
            <path
              className="coffee-steam coffee-steam-1"
              d="M40 27 C37 21 43 17 40 11"
            />
            <path
              className="coffee-steam coffee-steam-2"
              d="M51 25 C48 18 54 13 51 6"
            />
            <path
              className="coffee-steam coffee-steam-3"
              d="M62 27 C59 21 65 17 62 11"
            />
          </g>

          {/* Gently wobbling cup + liquid group */}
          <g className="coffee-cup-wobble">
            {/* Liquid inside cup */}
            <g clipPath="url(#pg-cup-inner)">
              {/* Back gentle wave */}
              <path
                className="coffee-wave-back"
                fill="url(#pg-coffee-wave-back)"
                d="M-20 55 Q-5 49 10 55 T40 55 T70 55 T100 55 T130 55 V88 H-20 Z"
              />
              {/* Front warm amber wave */}
              <path
                className="coffee-wave-front"
                fill="url(#pg-coffee-fill)"
                d="M-20 58 Q-5 52 10 58 T40 58 T70 58 T100 58 T130 58 V88 H-20 Z"
              />
              {/* Subtle glowing bubble */}
              <circle
                className="coffee-bubble"
                cx="53"
                cy="73"
                r="2.2"
                fill="#DAF1DE"
                fillOpacity="0.72"
              />
            </g>

            {/* Cup handle */}
            <path
              d="M76 41 H81 C87.075 41 92 45.925 92 52 C92 58.075 87.075 63 81 63 H75"
              className="stroke-[#163832] dark:stroke-[#DAF1DE]"
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Rounded cup body outline */}
            <path
              d="M25 36 H77 V58 C77 71.255 66.255 82 53 82 H49 C35.745 82 25 71.255 25 58 V36 Z"
              className="stroke-[#163832] dark:stroke-[#DAF1DE]"
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Rim top highlight */}
            <line
              x1="28"
              y1="36"
              x2="74"
              y2="36"
              className="stroke-[#163832] dark:stroke-[#DAF1DE]"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
          </g>

          {/* Minimalist saucer line & accent dashes */}
          <line
            x1="18"
            y1="86"
            x2="78"
            y2="86"
            className="stroke-[#163832] dark:stroke-[#8EB69B]"
            strokeWidth="3.6"
            strokeLinecap="round"
          />
          <circle cx="85" cy="86" r="1.9" className="fill-[#D9A441]" />
          <line
            x1="92"
            y1="86"
            x2="98"
            y2="86"
            className="stroke-[#8EB69B] dark:stroke-[#DAF1DE]/70"
            strokeWidth="3.4"
            strokeLinecap="round"
          />
        </svg>

        {/* Minimal three-dot indicator (zero legacy text) */}
        <div className="mt-1 flex items-center gap-1.5" aria-hidden="true">
          <span className="coffee-dot coffee-dot-1 w-1.5 h-1.5 rounded-full bg-[#163832] dark:bg-[#DAF1DE]" />
          <span className="coffee-dot coffee-dot-2 w-1.5 h-1.5 rounded-full bg-[#8EB69B]" />
          <span className="coffee-dot coffee-dot-3 w-1.5 h-1.5 rounded-full bg-[#D9A441]" />
        </div>
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  )
}
