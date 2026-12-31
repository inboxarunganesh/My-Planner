import { motion } from 'framer-motion'

/**
 * Semi-circular arc progress gauge inspired by Donezo / AeuxGlobal dashboard references.
 * Shows Completed (solid deep forest), In Progress (emerald/sage), and Pending (hatched stripes).
 */
export function SemiGaugeChart({
  completedPct,
  inProgressPct = 0,
  centerValue,
  centerLabel,
  size = 210,
}: {
  completedPct: number
  inProgressPct?: number
  centerValue: string
  centerLabel: string
  size?: number
}) {
  const c = Math.max(0, Math.min(100, completedPct))
  const ip = Math.max(0, Math.min(100 - c, inProgressPct))
  const strokeWidth = 22
  const r = (size - strokeWidth) / 2
  const cx = size / 2
  const cy = size / 2
  const halfCirc = Math.PI * r
  const cLen = (c / 100) * halfCirc
  const ipLen = (ip / 100) * halfCirc

  const d = `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`
  const patternId = `gauge-hatch-${Math.round(r)}`

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size / 2 + 16 }}>
        <svg
          width={size}
          height={size / 2 + 16}
          viewBox={`0 0 ${size} ${size / 2 + 16}`}
          className="overflow-visible"
        >
          <defs>
            <pattern
              id={patternId}
              patternUnits="userSpaceOnUse"
              width="7"
              height="7"
              patternTransform="rotate(42)"
            >
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="7"
                stroke="var(--hatch-stroke)"
                strokeWidth="2.4"
              />
            </pattern>
          </defs>
          {/* Pending hatched track */}
          <path
            d={d}
            fill="none"
            stroke={`url(#${patternId})`}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />
          {/* In-progress segment */}
          {ip > 0 && (
            <motion.path
              d={d}
              fill="none"
              stroke="#3F7D68"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={`${ipLen} ${halfCirc}`}
              initial={{ strokeDashoffset: -halfCirc }}
              animate={{ strokeDashoffset: -cLen }}
              transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            />
          )}
          {/* Completed segment */}
          {c > 0 && (
            <motion.path
              d={d}
              fill="none"
              stroke="#163832"
              className="dark:stroke-[#8EB69B]"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={`${cLen} ${halfCirc}`}
              initial={{ strokeDashoffset: cLen }}
              animate={{ strokeDashoffset: 0 }}
              transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
            />
          )}
        </svg>

        <div className="absolute inset-x-0 bottom-0 flex flex-col items-center text-center pointer-events-none">
          <span className="text-3xl font-extrabold font-display tracking-tight text-text-primary tabular-nums leading-none">
            {centerValue}
          </span>
          <span className="text-[11px] font-medium text-text-muted mt-1">{centerLabel}</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-4 mt-4 text-[11px] font-medium text-text-secondary">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#163832] dark:bg-[#8EB69B]" />
          Completed ({Math.round(c)}%)
        </span>
        {inProgressPct > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#3F7D68]" />
            In Progress ({Math.round(ip)}%)
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-surface-muted border border-border-strong" />
          Remaining
        </span>
      </div>
    </div>
  )
}
