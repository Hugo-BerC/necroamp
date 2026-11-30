import { z } from 'zod';
import { DEVICE_VERIFICATION_URI, type DevicePrompt } from '@shared/github';
import { ACCESS_TOKEN_URL, DEVICE_CODE_URL, DEVICE_GRANT_TYPE } from '../api/endpoints';
import { TransportError, type GuardedTransport } from '../transport/guarded-transport';

const deviceCodeSchema = z.object({
  device_code: z.string().min(1).max(256),
  user_code: z
    .string()
    .min(1)
    .max(32)
    .regex(/^[A-Za-z0-9-]+$/),
  verification_uri: z.literal(DEVICE_VERIFICATION_URI),
  expires_in: z.number().int().min(1).max(3600),
  interval: z.number().int().min(1).max(60),
});

const tokenSuccessSchema = z.object({
  access_token: z.string().min(1).max(2048),
  token_type: z.string().max(32).optional(),
  expires_in: z.number().int().positive().optional(),
});

const tokenErrorSchema = z.object({
  error: z.string().max(64),
  interval: z.number().int().min(1).max(120).optional(),
});

export interface DeviceCode {
  readonly deviceCode: string;
  readonly prompt: DevicePrompt;
}

export type DeviceCodeResult =
  | { readonly ok: true; readonly value: DeviceCode }
  | { readonly ok: false; readonly reason: 'network' | 'failed' | 'cancelled' };

export type PollResult =
  | { readonly kind: 'token'; readonly token: string; readonly expiresAt: number | null }
  | { readonly kind: 'denied' | 'expired' | 'cancelled' | 'network' | 'failed' };

export type Sleep = (ms: number, signal: AbortSignal) => Promise<void>;

/** Cancellable wait. Resolves early when the signal aborts. */
export const defaultSleep: Sleep = (ms, signal) =>
  new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const timer = setTimeout(done, ms);
    function done(): void {
      clearTimeout(timer);
      signal.removeEventListener('abort', done);
      resolve();
    }
    signal.addEventListener('abort', done, { once: true });
  });

function networkReason(error: unknown): 'network' | 'cancelled' | 'failed' {
  if (error instanceof TransportError) {
    if (error.code === 'CANCELLED') return 'cancelled';
    if (error.code === 'OFFLINE' || error.code === 'TIMEOUT') return 'network';
  }
  return 'failed';
}

/** Step 1 of the device flow: request a user code. No client secret is sent. */
export async function requestDeviceCode(deps: {
  readonly transport: GuardedTransport;
  readonly clientId: string;
  readonly now: () => number;
  readonly signal: AbortSignal;
}): Promise<DeviceCodeResult> {
  try {
    const { status, json } = await deps.transport.postForm(
      DEVICE_CODE_URL,
      { client_id: deps.clientId },
      deps.signal,
    );
    const parsed = deviceCodeSchema.safeParse(json);
    if (status !== 200 || !parsed.success) return { ok: false, reason: 'failed' };
    return {
      ok: true,
      value: {
        deviceCode: parsed.data.device_code,
        prompt: {
          userCode: parsed.data.user_code,
          verificationUri: DEVICE_VERIFICATION_URI,
          expiresAt: deps.now() + parsed.data.expires_in * 1000,
          intervalSeconds: parsed.data.interval,
        },
      },
    };
  } catch (error) {
    return { ok: false, reason: networkReason(error) };
  }
}

const MAX_INTERVAL_SECONDS = 120;
const MAX_CONSECUTIVE_NETWORK_ERRORS = 3;

/**
 * Step 2: polls the token endpoint at the given interval until a token, a terminal error, expiry
 * or cancellation. Honors `authorization_pending` and `slow_down` (interval + 5 s). Never logs.
 */
export async function pollForToken(deps: {
  readonly transport: GuardedTransport;
  readonly clientId: string;
  readonly deviceCode: string;
  readonly intervalSeconds: number;
  readonly expiresAt: number;
  readonly now: () => number;
  readonly sleep: Sleep;
  readonly signal: AbortSignal;
}): Promise<PollResult> {
  let interval = deps.intervalSeconds;
  let networkErrors = 0;
  for (;;) {
    await deps.sleep(interval * 1000, deps.signal);
    if (deps.signal.aborted) return { kind: 'cancelled' };
    if (deps.now() >= deps.expiresAt) return { kind: 'expired' };
    let response: { readonly status: number; readonly json: unknown };
    try {
      response = await deps.transport.postForm(
        ACCESS_TOKEN_URL,
        { client_id: deps.clientId, device_code: deps.deviceCode, grant_type: DEVICE_GRANT_TYPE },
        deps.signal,
      );
    } catch (error) {
      const reason = networkReason(error);
      if (reason === 'cancelled') return { kind: 'cancelled' };
      networkErrors += 1;
      if (reason === 'failed' || networkErrors >= MAX_CONSECUTIVE_NETWORK_ERRORS) {
        return { kind: reason === 'failed' ? 'failed' : 'network' };
      }
      continue;
    }
    networkErrors = 0;
    const success = tokenSuccessSchema.safeParse(response.json);
    if (response.status === 200 && success.success) {
      const expiresIn = success.data.expires_in;
      return {
        kind: 'token',
        token: success.data.access_token,
        expiresAt: expiresIn === undefined ? null : deps.now() + expiresIn * 1000,
      };
    }
    const failure = tokenErrorSchema.safeParse(response.json);
    if (!failure.success) return { kind: 'failed' };
    switch (failure.data.error) {
      case 'authorization_pending':
        break;
      case 'slow_down':
        interval = Math.min(MAX_INTERVAL_SECONDS, failure.data.interval ?? interval + 5);
        break;
      case 'expired_token':
        return { kind: 'expired' };
      case 'access_denied':
        return { kind: 'denied' };
      default:
        return { kind: 'failed' };
    }
  }
}
