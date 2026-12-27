import { describe, expect, it, vi } from 'vitest';
import { ApiRouteError } from '@/lib/api-route';
import { OldAppPushToken, stopOldAppPush } from '@/lib/old-app-push.server';

// A made-up token of the right shape; never a real device's.
const TOKEN = 'ab'.repeat(32);

describe('stopOldAppPush', () => {
  it('removes the sign-up for exactly the token it was given', async () => {
    const remove = vi.fn(async () => ({ error: null }));
    await expect(stopOldAppPush(TOKEN, remove)).resolves.toEqual({ stopped: true });
    expect(remove).toHaveBeenCalledWith(TOKEN);
  });

  it('answers 503 without the cause when the database refuses', async () => {
    const remove = vi.fn(async () => ({ error: { message: `row ${TOKEN} is locked` } }));
    const failure = await stopOldAppPush(TOKEN, remove).catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(ApiRouteError);
    expect((failure as ApiRouteError).status).toBe(503);
    expect(String((failure as Error).message)).not.toContain(TOKEN);
  });

  it('answers 503 when the database cannot be reached', async () => {
    const remove = vi.fn(async () => {
      throw new Error(`fetch failed for ${TOKEN}`);
    });
    const failure = await stopOldAppPush(TOKEN, remove).catch((e: unknown) => e);
    expect((failure as ApiRouteError).status).toBe(503);
    expect(String((failure as Error).message)).not.toContain(TOKEN);
  });
});

describe('OldAppPushToken', () => {
  it('takes an APNs hex token', () => {
    expect(OldAppPushToken.safeParse(TOKEN).success).toBe(true);
    expect(OldAppPushToken.safeParse(TOKEN.toUpperCase()).success).toBe(true);
  });

  it('refuses anything else', () => {
    for (const bad of ['', 'ab'.repeat(31), 'zz'.repeat(32), `${TOKEN} `, 'ab'.repeat(101)]) {
      expect(OldAppPushToken.safeParse(bad).success).toBe(false);
    }
  });
});
