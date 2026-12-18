import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod/v4';

import { RegionReading } from '@/lib/api-schemas/grid';
import { apiGet, apiHandlers } from '@/lib/api-route';
import { gridRegions } from '@/lib/grid-phone.server';

export const Route = createFileRoute('/api/public/grid-regions')({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: 'listGridRegions',
        public: true,
        output: z.object({ regions: z.array(RegionReading) }),
        handler: async () => ({ regions: await gridRegions() }),
      }),
    ),
  },
});
