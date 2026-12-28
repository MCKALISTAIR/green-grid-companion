/**
 * Access rules for the push-subscriptions function (BH-149).
 *
 * Every call needs a valid Supabase session (anonymous sessions count). A
 * row can only be read, changed or deleted by the user who owns it. Every save
 * stores the caller as owner, so a row with no owner is not something the app
 * creates: nobody can read, claim or delete one through this function.
 *
 * There is no device attestation: the old stub accepted every request, so the
 * claim has been dropped rather than kept as false security.
 */
export type PushAction = 'get' | 'upsert' | 'delete';

export const PUSH_USER_LIMIT = 30; // per minute per user
export const PUSH_IP_LIMIT = 60; // per minute per IP
export const PUSH_WINDOW_SECONDS = 60;
/**
 * Devices one account may keep signed up. Without device attestation a caller
 * can register any token they know, so this bounds how many phones one account
 * can ever point the scheduled alerts and reports at.
 */
export const MAX_SUBSCRIPTIONS_PER_USER = 5;

export interface OwnedSubscription {
  id: string;
  device_token: string;
  updated_at: string;
}

/**
 * Ids of the caller's sign-ups to remove so that at most `max` remain: the one
 * just saved always stays, then the most recently updated. Oldest go first, so
 * a phone whose token changed never gets refused.
 */
export function subscriptionsOverLimit(
  rows: OwnedSubscription[],
  keepToken: string,
  max: number = MAX_SUBSCRIPTIONS_PER_USER,
): string[] {
  const ordered = [...rows].sort((a, b) => {
    if (a.device_token === keepToken) return -1;
    if (b.device_token === keepToken) return 1;
    return Date.parse(b.updated_at) - Date.parse(a.updated_at);
  });
  return ordered.slice(Math.max(1, max)).map((r) => r.id);
}

export function canAccessSubscription(
  existingOwner: string | null | undefined,
  callerId: string,
): boolean {
  if (!existingOwner) return false;
  return existingOwner === callerId;
}

/** The owner to store on upsert: always the caller. */
export function ownerForUpsert(callerId: string): string {
  return callerId;
}

/** A device token is opaque, but bound its size and characters. */
export function isPlausibleDeviceToken(token: unknown): token is string {
  return typeof token === 'string' && /^[A-Za-z0-9:_\-.]{16,4096}$/.test(token);
}
