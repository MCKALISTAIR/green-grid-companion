import { z } from 'zod/v4';

/** Shapes the phone app receives. Installed phone builds depend on them: add fields, never rename. */
export const IntensityBand = z.enum(['very low', 'low', 'moderate', 'high', 'very high']);

export const FuelShare = z.object({ fuel: z.string(), percent: z.number() });

export const GridNow = z.object({
  regionId: z.number().int(),
  regionName: z.string(),
  from: z.iso.datetime({ offset: true }),
  to: z.iso.datetime({ offset: true }),
  intensity: z.number(),
  band: IntensityBand,
  mix: z.array(FuelShare),
});

export const ForecastSlot = z.object({
  from: z.iso.datetime({ offset: true }),
  to: z.iso.datetime({ offset: true }),
  intensity: z.number(),
  band: IntensityBand,
});

export const RegionReading = z.object({
  regionId: z.number().int(),
  regionName: z.string(),
  intensity: z.number(),
  band: IntensityBand,
});
