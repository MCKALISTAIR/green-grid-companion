import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod/v4';

import { apiHandlers, apiPost } from '@/lib/api-route';
import { OldAppPushToken, stopOldAppPush } from '@/lib/old-app-push.server';

export const Route = createFileRoute('/api/public/old-app-push')({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: 'stopOldAppPush',
        public: true,
        // Sent by a phone that has moved over from 1.6.0, in the body so the token never appears in an address.
        input: z.object({ deviceToken: OldAppPushToken }),
        output: z.object({ stopped: z.boolean() }),
        handler: async ({ input }) => stopOldAppPush(input.deviceToken),
      }),
    ),
  },
});
