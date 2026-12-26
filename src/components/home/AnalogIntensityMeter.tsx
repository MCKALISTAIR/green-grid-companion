import { useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { nesoBand, type NesoBand } from '@/lib/nesoBand';

interface AnalogIntensityMeterProps {
  intensity: number;
  className?: string | undefined;
  isInk?: boolean | undefined;
}

/**
 * NESO 2026 Band thresholds:
 * 0-24: Very Low
 * 25-89: Low
 * 90-169: Moderate
 * 170-230: High
 * 231+: Very High
 *
 * Mapped across a 120-degree sweep (-60° to +60°).
 */
function intensityToAngle(grams: number): number {
  const g = Math.max(0, Math.min(350, grams));
  if (g <= 24) {
    // 0 -> 24 maps to -60° -> -36°
    return -60 + (g / 24) * 24;
  }
  if (g <= 89) {
    // 25 -> 89 maps to -36° -> -12°
    return -36 + ((g - 25) / (89 - 25)) * 24;
  }
  if (g <= 169) {
    // 90 -> 169 maps to -12° -> +12°
    return -12 + ((g - 90) / (169 - 90)) * 24;
  }
  if (g <= 230) {
    // 170 -> 230 maps to +12° -> +36°
    return 12 + ((g - 170) / (230 - 170)) * 24;
  }
  // 231 -> 350+ maps to +36° -> +60°
  return 36 + Math.min(1, (g - 231) / (350 - 231)) * 24;
}

const BAND_COLORS: Record<NesoBand, string> = {
  'very low': '#22c55e', // green-500
  low: '#84cc16', // lime-500
  moderate: '#eab308', // yellow-500
  high: '#f97316', // orange-500
  'very high': '#ef4444', // red-500
};

/**
 * Substation-inspired analog galvanometer sweep meter.
 * Living Grid Paper craft: precision analog arc with subtle band ticks,
 * hairline pointer needle, and spring damping.
 */
export function AnalogIntensityMeter({
  intensity,
  className,
  isInk = false,
}: AnalogIntensityMeterProps) {
  const reducedMotion = useReducedMotion();
  const angle = useMemo(() => intensityToAngle(intensity), [intensity]);
  const activeBand = nesoBand(intensity);
  const activeColor = BAND_COLORS[activeBand];

  return (
    <div
      role="meter"
      aria-label="Grid carbon intensity galvanometer"
      aria-valuenow={intensity}
      aria-valuemin={0}
      aria-valuemax={400}
      aria-valuetext={`${intensity} grams per kilowatt hour, ${activeBand.replace('_', ' ')}`}
      className={cn(
        'relative flex flex-col items-center select-none pointer-events-none',
        className,
      )}
    >
      <svg viewBox="0 0 160 38" className="w-36 h-9 overflow-visible" aria-hidden="true">
        <defs>
          <filter id="gauge-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="1" stdDeviation="1.5" floodOpacity="0.4" />
          </filter>
        </defs>

        {/* Outer subtle baseline arc (radius 72, center at 80, 76) */}
        <path
          d="M 18 36 A 72 72 0 0 1 142 36"
          fill="none"
          stroke={isInk ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.3)'}
          strokeWidth="1.5"
          strokeLinecap="round"
        />

        {/* Active glowing color segment up to current angle */}
        <path
          d="M 18 36 A 72 72 0 0 1 142 36"
          fill="none"
          stroke={activeColor}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray="140"
          strokeDashoffset={140 - ((angle + 60) / 120) * 140}
          className="transition-all duration-700 ease-out"
          style={{ filter: isInk ? undefined : 'drop-shadow(0 0 3px rgba(255,255,255,0.4))' }}
        />

        {/* 5 Band division tick marks */}
        {/* Very Low / Low boundary (-36°) */}
        <line
          x1="42"
          y1="20"
          x2="40"
          y2="15"
          stroke={isInk ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.5)'}
          strokeWidth="1"
        />
        {/* Low / Moderate boundary (-12°) */}
        <line
          x1="65"
          y1="10"
          x2="64"
          y2="5"
          stroke={isInk ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.5)'}
          strokeWidth="1"
        />
        {/* Moderate / High boundary (+12°) */}
        <line
          x1="95"
          y1="10"
          x2="96"
          y2="5"
          stroke={isInk ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.5)'}
          strokeWidth="1"
        />
        {/* High / Very High boundary (+36°) */}
        <line
          x1="118"
          y1="20"
          x2="120"
          y2="15"
          stroke={isInk ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.5)'}
          strokeWidth="1"
        />

        {/* Pivot center hub */}
        <circle
          cx="80"
          cy="76"
          r="4.5"
          fill={isInk ? '#1e293b' : '#ffffff'}
          stroke={activeColor}
          strokeWidth="1.5"
        />
      </svg>

      {/* Spring-damped needle pivoting from center */}
      <motion.div
        className="absolute bottom-[-38px] left-1/2 w-[2px] h-[52px] origin-bottom rounded-full"
        style={{
          marginLeft: '-1px',
          backgroundColor: isInk ? '#0f172a' : '#ffffff',
          boxShadow: isInk ? '0 1px 3px rgba(0,0,0,0.3)' : '0 1px 6px rgba(0,0,0,0.7)',
        }}
        initial={false}
        animate={{ rotate: angle }}
        transition={
          reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 280, damping: 30, mass: 1 }
        }
      >
        {/* Needle pointer tip */}
        <div
          className="w-1.5 h-1.5 -ml-[2px] -mt-1 rounded-full"
          style={{ backgroundColor: activeColor }}
        />
      </motion.div>
    </div>
  );
}
