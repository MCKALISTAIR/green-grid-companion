import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod/v4';

import { apiGet, apiHandlers } from '@/lib/api-route';

export const Route = createFileRoute('/api/public/app-links')({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: 'getAppLinks',
        public: true,
        output: z.object({ privacy: z.url(), terms: z.url(), help: z.url() }),
        handler: async ({ request }) => {
          const site = (process.env['LOVABLE_SITE_URL'] ?? new URL(request.url).origin).replace(/\/+$/, '');
          return { privacy: `${site}/privacy`, terms: `${site}/terms`, help: `${site}/help` };
        },
      }),
    ),
  },
});
