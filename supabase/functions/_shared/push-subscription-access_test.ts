import { assert, assertEquals, assertFalse } from 'jsr:@std/assert@1';
import {
  canAccessSubscription,
  isPlausibleDeviceToken,
  ownerForUpsert,
  subscriptionsOverLimit,
} from './push-subscription-access.ts';

Deno.test('owner can access own row', () => {
  assert(canAccessSubscription('u1', 'u1'));
});
Deno.test('another user cannot access an owned row', () => {
  assertFalse(canAccessSubscription('u1', 'u2'));
});
Deno.test('a row with no owner cannot be read, claimed or deleted by any caller', () => {
  assertFalse(canAccessSubscription(null, 'u2'));
  assertFalse(canAccessSubscription(undefined, 'u2'));
  assertFalse(canAccessSubscription('', 'u2'));
});
Deno.test('upsert always stores the caller as owner', () => {
  assertEquals(ownerForUpsert('u9'), 'u9');
});
Deno.test('device token shape', () => {
  assert(isPlausibleDeviceToken('a'.repeat(64)));
  assert(isPlausibleDeviceToken('fcm:APA91b_abc-DEF.ghi1234'));
  assertFalse(isPlausibleDeviceToken('short'));
  assertFalse(isPlausibleDeviceToken('a'.repeat(5000)));
  assertFalse(isPlausibleDeviceToken('bad token with spaces!!'));
  assertFalse(isPlausibleDeviceToken(42));
});

const row = (id: string, day: number) => ({
  id,
  device_token: `token-${id}`,
  updated_at: new Date(Date.UTC(2026, 0, day)).toISOString(),
});
Deno.test('an account at or under five devices keeps them all', () => {
  const rows = [1, 2, 3, 4, 5].map((d) => row(`r${d}`, d));
  assertEquals(subscriptionsOverLimit(rows, 'token-r5'), []);
});
Deno.test('a sixth device drops the oldest, never the one just saved', () => {
  const rows = [1, 2, 3, 4, 5, 6].map((d) => row(`r${d}`, d));
  assertEquals(subscriptionsOverLimit(rows, 'token-r6'), ['r1']);
  // The just-saved device stays even when its timestamp is the oldest.
  assertEquals(subscriptionsOverLimit(rows, 'token-r1'), ['r2']);
});
Deno.test('an account holding many devices is cut back to five', () => {
  const rows = Array.from({ length: 9 }, (_, i) => row(`r${i + 1}`, i + 1));
  assertEquals(subscriptionsOverLimit(rows, 'token-r9').sort(), ['r1', 'r2', 'r3', 'r4']);
});
