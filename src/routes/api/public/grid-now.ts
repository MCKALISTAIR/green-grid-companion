import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod/v4';

import { GridNow } from '@/lib/api-schemas/grid';
import { apiGet, apiHandlers } from '@/lib/api-route';
import { gridNow, NATIONAL_REGION_ID, regionIdForPostcode } from '@/lib/grid-phone.server';

export const Route = createFileRoute('/api/public/grid-now')({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: 'getGridNow',
        public: true,
        // A postcode wins over a region; neither means the Great Britain average.
        input: z.object({
          regionId: z.number().int().min(0).max(17).optional(),
          postcode: z.string().trim().min(2).max(8).optional(),
          // Builds that can label it opt in to a GB-wide Elexon estimate while NESO is down.
          estimate: z.boolean().optional(),
        }),
        output: GridNow,
        handler: async ({ input }) => {
          const regionId = input.postcode
            ? await regionIdForPostcode(input.postcode)
            : (input.regionId ?? NATIONAL_REGION_ID);
          return gridNow(regionId, { allowEstimate: input.estimate === true });
        },
      }),
    ),
  },
});
