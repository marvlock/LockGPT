import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPin, matchesPin } from '../../src/background/pin-service';
import type { Response } from '../../src/shared/messages';
import type { LockState, PinRecord } from '../../src/shared/types';

let store: { lockState: LockState; pinRecord: PinRecord };
let request: (message: object) => Promise<Response>;
beforeEach(async () => {
  vi.resetModules();
  store = { lockState: { phase: 'UNLOCKED', revision: 2, lastGuestSessionId: 'session' }, pinRecord: await createPin('123456') };
  const addListener = vi.fn();
  vi.stubGlobal('chrome', {
    runtime: { onMessage: { addListener } },
    webNavigation: { onHistoryStateUpdated: { addListener: vi.fn() } },
    storage: { local: {
      get: async (key: keyof typeof store) => ({ [key]: structuredClone(store[key]) }),
      set: async (value: object) => { Object.assign(store, structuredClone(value)); },
    } },
    tabs: { query: async () => [] },
  });
  await import('../../src/background/service-worker');
  request = message => new Promise(resolve => { addListener.mock.calls[0][0](message, {}, resolve); });
});
afterEach(() => vi.unstubAllGlobals());

const change = (currentPin: string, pin = '654321') => request({ type: 'CHANGE_PIN', currentPin, pin });

describe('changing the PIN', () => {
  it('replaces the PIN and keeps the pending guest review', async () => {
    expect(await change('123456')).toMatchObject({ ok: true, state: { phase: 'UNLOCKED', lastGuestSessionId: 'session' } });
    expect(await matchesPin('654321', store.pinRecord)).toBe(true);
    expect(await matchesPin('123456', store.pinRecord)).toBe(false);
  });
  it('rejects a wrong current PIN and applies the shared cooldown', async () => {
    for (let i = 0; i < 3; i++) expect(await change('000000')).toMatchObject({ ok: false, error: 'Incorrect PIN.' });
    expect(await change('123456')).toMatchObject({ ok: false, error: 'Try again shortly.' });
    expect(await request({ type: 'UNLOCK', pin: '123456' })).toMatchObject({ ok: false, error: 'Try again shortly.' });
    expect(await matchesPin('123456', store.pinRecord)).toBe(true);
  });
  it('rejects an invalid new PIN', async () => {
    expect(await change('123456', '12345')).toMatchObject({ ok: false, error: 'Use at least six digits.' });
    expect(await matchesPin('123456', store.pinRecord)).toBe(true);
  });
  it('is unavailable during a guest session, even with the correct PIN', async () => {
    store.lockState = { phase: 'LOCKED', revision: 3, guestSessionId: 'guest' };
    expect(await change('123456')).toMatchObject({ ok: false, error: 'Unlock LockGPT first.' });
    expect(await matchesPin('123456', store.pinRecord)).toBe(true);
    expect(await request({ type: 'UNLOCK', pin: '123456' })).toMatchObject({ ok: true, state: { phase: 'UNLOCKED', lastGuestSessionId: 'guest' } });
  });
});
