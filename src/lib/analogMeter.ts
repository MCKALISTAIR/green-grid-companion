/**
 * Geometry for the hero's analogue intensity meter (AnalogIntensityMeter).
 *
 * The dial's pivot sits below the meter's window, like a panel meter whose
 * pivot is hidden behind the bezel: only the top of the arc and the outer part
 * of the needle are drawn, and the SVG clips the rest. The needle can therefore
 * never reach the band label below the meter.
 */

/** viewBox size; rendered at 144 x 36 px (w-36 h-9), a uniform 0.9 scale. */
export const METER_VIEW_WIDTH = 160;
export const METER_VIEW_HEIGHT = 40;

/** Dial centre (the needle's pivot, below the window) and arc radius. */
export const DIAL_CX = 80;
export const DIAL_CY = 64;
export const DIAL_RADIUS = 60;

/** Half the sweep: the needle runs from -60° (0 g) to +60° (350 g and up). */
export const SWEEP_DEGREES = 60;

/** The needle stops just inside the arc so its tip dot sits on the stroke. */
export const NEEDLE_LENGTH = DIAL_RADIUS - 1;

/** Angles of the four NESO band boundaries on the dial. */
export const BAND_BOUNDARY_ANGLES = [-36, -12, 12, 36] as const;

/**
 * NESO 2026 bands, each given an equal 24° of the 120° sweep:
 * very low 0-24, low 25-89, moderate 90-169, high 170-230, very high 231+
 * (the dial tops out at 350 g).
 */
export function intensityToAngle(grams: number): number {
  const g = Math.max(0, Math.min(350, grams));
  if (g <= 24) return -60 + (g / 24) * 24;
  if (g <= 89) return -36 + ((g - 25) / (89 - 25)) * 24;
  if (g <= 169) return -12 + ((g - 90) / (169 - 90)) * 24;
  if (g <= 230) return 12 + ((g - 170) / (230 - 170)) * 24;
  return 36 + Math.min(1, (g - 231) / (350 - 231)) * 24;
}

/** A point on the dial: `degrees` from straight up (clockwise positive), `radius` from the pivot. */
export function dialPoint(degrees: number, radius: number): { x: number; y: number } {
  const rad = (degrees * Math.PI) / 180;
  return {
    x: round(DIAL_CX + radius * Math.sin(rad)),
    y: round(DIAL_CY - radius * Math.cos(rad)),
  };
}

/** The dial arc from -SWEEP to +SWEEP, as an SVG path. */
export function dialArcPath(): string {
  const start = dialPoint(-SWEEP_DEGREES, DIAL_RADIUS);
  const end = dialPoint(SWEEP_DEGREES, DIAL_RADIUS);
  return `M ${start.x} ${start.y} A ${DIAL_RADIUS} ${DIAL_RADIUS} 0 0 1 ${end.x} ${end.y}`;
}

/** Share of the sweep (0 to 1) the needle has covered at `degrees`. */
export function sweepFraction(degrees: number): number {
  return (degrees + SWEEP_DEGREES) / (2 * SWEEP_DEGREES);
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}
