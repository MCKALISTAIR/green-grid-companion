import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod/v4';

import { ForecastSlot } from '@/lib/api-schemas/grid';
import { apiGet, apiHandlers } from '@/lib/api-route';
import { gridForecast } from '@/lib/grid-phone.server';

export const Route = createFileRoute('/api/public/grid-forecast')({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: 'getGridForecast',
        public: true,
        input: z.object({ regionId: z.number().int().min(0).max(17) }),
        output: z.object({ slots: z.array(ForecastSlot) }),
        handler: async ({ input }) => ({ slots: await gridForecast(input.regionId) }),
      }),
    ),
  },
});
