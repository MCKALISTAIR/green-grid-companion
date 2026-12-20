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
  /**
   * Only when the request asked for it and NESO is down: the reading is
   * GridSense's GB-wide estimate from Elexon grid data, never a regional figure.
   */
  estimate: z
    .object({
      source: z.string(),
      /** Start of the 5-minute Elexon interval the estimate describes. */
      asOf: z.iso.datetime({ offset: true }),
    })
    .optional(),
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
