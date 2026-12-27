// GridSense 1.6.0 on iPhone had the server send its daily outlook, keyed by the phone's push token. The phone app that
// replaces it plans its own, so once a phone has moved over it asks for that server sign-up to go, or it would get
// both. Holding the token is the proof: only that phone has it. The token is never logged or kept.
import { z } from 'zod/v4';

import { apiError } from '@/lib/api-route';

/** An APNs device token as 1.6.0 stored it: hex, 32 bytes today, with room if Apple lengthens them. */
export const OldAppPushToken = z.string().regex(/^[0-9a-fA-F]{64,200}$/);

export type RemoveOldSignUp = (deviceToken: string) => Promise<{ error: unknown }>;

// 1.6.0 only shipped on iPhone. The service-role client is loaded here, never at the top of a module a route imports.
const removeWithAdmin: RemoveOldSignUp = async (deviceToken) => {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { error } = await supabaseAdmin
    .from('push_subscriptions')
    .delete()
    .eq('device_token', deviceToken)
    .eq('platform', 'ios');
  return { error };
};

/** Removes this phone's 1.6.0 server sign-up. Succeeds when there was none, so a repeat is harmless. */
export async function stopOldAppPush(
  deviceToken: string,
  remove: RemoveOldSignUp = removeWithAdmin,
): Promise<{ stopped: boolean }> {
  let failed: boolean;
  try {
    failed = (await remove(deviceToken)).error != null;
  } catch {
    failed = true;
  }
  // The cause is dropped on purpose: a database error can quote the token, and errors here are logged.
  if (failed) throw apiError(503, 'The old notifications could not be stopped just now');
  return { stopped: true };
}
