import { z } from 'zod';

export const DEVICE_VERIFICATION_URI = 'https://github.com/login/device';

export const devicePromptSchema = z.strictObject({
  /** Short code the user types on github.com. Not a secret credential. */
  userCode: z
    .string()
    .min(1)
    .max(32)
    .regex(/^[A-Za-z0-9-]+$/),
  verificationUri: z.literal(DEVICE_VERIFICATION_URI),
  /** Epoch milliseconds. */
  expiresAt: z.number().int().nonnegative(),
  intervalSeconds: z.number().int().min(1).max(60),
});
export type DevicePrompt = z.infer<typeof devicePromptSchema>;

export const authFailureSchema = z.enum(['denied', 'expired', 'cancelled', 'network', 'failed']);
export type AuthFailure = z.infer<typeof authFailureSchema>;

/**
 * Authentication state seen by the renderer (ADR 0012). It carries no token, no client ID and no
 * avatar or API URL.
 */
export const authStateSchema = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('unavailable'), reason: z.literal('NOT_CONFIGURED') }),
  z.strictObject({ status: z.literal('signedOut'), lastFailure: authFailureSchema.optional() }),
  z.strictObject({ status: z.literal('pending'), prompt: devicePromptSchema }),
  z.strictObject({
    status: z.literal('signedIn'),
    login: z
      .string()
      .min(1)
      .max(64)
      .regex(/^[A-Za-z0-9-_[\]]+$/),
    persistence: z.enum(['secure', 'session-only']),
  }),
  z.strictObject({ status: z.literal('expired') }),
]);
export type AuthState = z.infer<typeof authStateSchema>;
