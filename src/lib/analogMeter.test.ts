import { describe, expect, it } from 'vitest';
import {
  BAND_BOUNDARY_ANGLES,
  DIAL_CY,
  DIAL_RADIUS,
  METER_VIEW_HEIGHT,
  METER_VIEW_WIDTH,
  NEEDLE_LENGTH,
  SWEEP_DEGREES,
  dialPoint,
  intensityToAngle,
  sweepFraction,
} from './analogMeter';

const inWindow = ({ x, y }: { x: number; y: number }) =>
  x >= 0 && x <= METER_VIEW_WIDTH && y >= 0 && y <= METER_VIEW_HEIGHT;

/** Length of needle between its tip and the bottom of the window. */
function visibleNeedle(degrees: number): number {
  const tip = dialPoint(degrees, NEEDLE_LENGTH);
  return (METER_VIEW_HEIGHT - tip.y) / Math.cos((Math.abs(degrees) * Math.PI) / 180);
}

describe('intensityToAngle', () => {
  it('gives each NESO band an equal share of the sweep', () => {
    expect(intensityToAngle(0)).toBe(-60);
    expect(intensityToAngle(25)).toBe(BAND_BOUNDARY_ANGLES[0]);
    expect(intensityToAngle(90)).toBe(BAND_BOUNDARY_ANGLES[1]);
    expect(intensityToAngle(170)).toBe(BAND_BOUNDARY_ANGLES[2]);
    expect(intensityToAngle(231)).toBe(BAND_BOUNDARY_ANGLES[3]);
    expect(intensityToAngle(350)).toBe(60);
  });

  it('pins readings off either end of the dial', () => {
    expect(intensityToAngle(-5)).toBe(-SWEEP_DEGREES);
    expect(intensityToAngle(900)).toBe(SWEEP_DEGREES);
  });
});

describe('meter geometry', () => {
  it('keeps the pivot below the window, so the clipped needle cannot reach the band label', () => {
    expect(DIAL_CY).toBeGreaterThan(METER_VIEW_HEIGHT);
  });

  it('keeps the needle tip and the arc ends inside the window for every reading', () => {
    for (let g = 0; g <= 400; g += 5) {
      expect(inWindow(dialPoint(intensityToAngle(g), NEEDLE_LENGTH))).toBe(true);
    }
    expect(inWindow(dialPoint(-SWEEP_DEGREES, DIAL_RADIUS))).toBe(true);
    expect(inWindow(dialPoint(SWEEP_DEGREES, DIAL_RADIUS))).toBe(true);
  });

  it('still shows a readable length of needle at 0 g and at the top of the dial', () => {
    expect(visibleNeedle(-SWEEP_DEGREES)).toBeGreaterThanOrEqual(10);
    expect(visibleNeedle(SWEEP_DEGREES)).toBeGreaterThanOrEqual(10);
  });

  it('fills the coloured arc in step with the needle', () => {
    expect(sweepFraction(-SWEEP_DEGREES)).toBe(0);
    expect(sweepFraction(0)).toBe(0.5);
    expect(sweepFraction(SWEEP_DEGREES)).toBe(1);
  });
});
