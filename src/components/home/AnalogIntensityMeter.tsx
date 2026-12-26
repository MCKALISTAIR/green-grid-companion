import { useEffect } from 'react';
import { motion, useReducedMotion, useSpring, useTransform } from 'framer-motion';
import { cn } from '@/lib/utils';
import { nesoBand, type NesoBand } from '@/lib/nesoBand';
import {
  BAND_BOUNDARY_ANGLES,
  DIAL_CX,
  DIAL_CY,
  DIAL_RADIUS,
  METER_VIEW_HEIGHT,
  METER_VIEW_WIDTH,
  NEEDLE_LENGTH,
  dialArcPath,
  dialPoint,
  intensityToAngle,
  sweepFraction,
} from '@/lib/analogMeter';

interface AnalogIntensityMeterProps {
  intensity: number;
  className?: string | undefined;
  isInk?: boolean | undefined;
}

const BAND_COLORS: Record<NesoBand, string> = {
  'very low': '#22c55e', // green-500
  low: '#84cc16', // lime-500
  moderate: '#eab308', // yellow-500
  high: '#f97316', // orange-500
  'very high': '#ef4444', // red-500
};

const NEEDLE_SPRING = { stiffness: 280, damping: 30, mass: 1 };
const ARC_PATH = dialArcPath();

/**
 * Substation-inspired analog galvanometer sweep meter.
 * Living Grid Paper craft: precision analog arc with subtle band ticks,
 * hairline pointer needle, and spring damping.
 *
 * The needle is drawn inside the SVG from a pivot below the viewBox, and the SVG
 * clips it (see src/lib/analogMeter.ts), so it never crosses the band label.
 */
export function AnalogIntensityMeter({
  intensity,
  className,
  isInk = false,
}: AnalogIntensityMeterProps) {
  const reducedMotion = useReducedMotion();
  const angle = intensityToAngle(intensity);
  const activeBand = nesoBand(intensity);
  const activeColor = BAND_COLORS[activeBand];

  const needleAngle = useSpring(angle, NEEDLE_SPRING);
  useEffect(() => {
    if (reducedMotion) needleAngle.jump(angle);
    else needleAngle.set(angle);
  }, [angle, reducedMotion, needleAngle]);
  const tipX = useTransform(needleAngle, (a) => dialPoint(a, NEEDLE_LENGTH).x);
  const tipY = useTransform(needleAngle, (a) => dialPoint(a, NEEDLE_LENGTH).y);

  const tickStroke = isInk ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.5)';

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
      <svg
        viewBox={`0 0 ${METER_VIEW_WIDTH} ${METER_VIEW_HEIGHT}`}
        className="w-36 h-9 overflow-hidden"
        aria-hidden="true"
        data-testid="analog-meter-dial"
      >
        {/* Subtle baseline arc */}
        <path
          d={ARC_PATH}
          fill="none"
          stroke={isInk ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.3)'}
          strokeWidth="1.5"
          strokeLinecap="round"
        />

        {/* Active glowing colour segment up to the current angle */}
        <path
          d={ARC_PATH}
          fill="none"
          stroke={activeColor}
          strokeWidth="2.5"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray="100"
          strokeDashoffset={100 - sweepFraction(angle) * 100}
          className="transition-all duration-700 ease-out"
          style={{ filter: isInk ? undefined : 'drop-shadow(0 0 3px rgba(255,255,255,0.4))' }}
        />

        {/* Band boundary ticks, just inside the arc */}
        {BAND_BOUNDARY_ANGLES.map((tickAngle) => {
          const inner = dialPoint(tickAngle, DIAL_RADIUS - 7);
          const outer = dialPoint(tickAngle, DIAL_RADIUS - 2);
          return (
            <line
              key={tickAngle}
              x1={inner.x}
              y1={inner.y}
              x2={outer.x}
              y2={outer.y}
              stroke={tickStroke}
              strokeWidth="1"
            />
          );
        })}

        {/* Spring-damped needle from the hidden pivot; the SVG clips it at the window's edge */}
        <motion.line
          data-testid="analog-meter-needle"
          x1={DIAL_CX}
          y1={DIAL_CY}
          x2={tipX}
          y2={tipY}
          stroke={isInk ? '#0f172a' : '#ffffff'}
          strokeWidth="2.2"
          strokeLinecap="round"
          style={{
            filter: isInk
              ? 'drop-shadow(0 1px 1.5px rgba(0,0,0,0.3))'
              : 'drop-shadow(0 1px 3px rgba(0,0,0,0.7))',
          }}
        />

        {/* Needle pointer tip */}
        <motion.circle cx={tipX} cy={tipY} r="3" fill={activeColor} />
      </svg>
    </div>
  );
}
