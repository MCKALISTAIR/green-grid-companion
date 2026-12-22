import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod/v4';

import { apiGet, apiHandlers } from '@/lib/api-route';
import { areaForPosition } from '@/lib/grid-phone.server';

export const Route = createFileRoute('/api/public/grid-area')({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: 'findGridArea',
        public: true,
        // The phone sends a position already rounded to about a kilometre. Nothing is stored.
        input: z.object({
          latitude: z.number().min(-90).max(90),
          longitude: z.number().min(-180).max(180),
        }),
        output: z.object({
          regionId: z.number().int(),
          regionName: z.string(),
          /** The outward code nearest the position, such as "LS1". */
          postcode: z.string(),
        }),
        handler: async ({ input }) => areaForPosition(input.latitude, input.longitude),
      }),
    ),
  },
});
