import { expect, firstWindow, launchApp, shutdownApp, test } from './fixtures/launch';

// D-003 (docs/testing/skin-engine-qa-report.md): `app://` was reported as installed only after the
// skin scan. This test asks main for the renderer document as soon as Electron is ready, before
// any window is awaited. Reproduced in 3 of 3 launches at HEAD 09168d1 with
// net::ERR_UNKNOWN_URL_SCHEME. The cause is in src/main/index.ts: installAppProtocol runs after
// `await service.initialize()` inside the whenReady handler. Owner: desktop-engineer.
// This test asserts the correct behavior and fails until the handler is installed first.
test('D-003: app://renderer/index.html is served as soon as main is ready', async () => {
  const launched = await launchApp();
  try {
    const outcome = await launched.app.evaluate(async ({ app, net }) => {
      await app.whenReady();
      try {
        const response = await net.fetch('app://renderer/index.html');
        return { status: response.status, error: null as string | null };
      } catch (error) {
        return { status: 0, error: (error as Error).message };
      }
    });
    expect(outcome).toEqual({ status: 200, error: null });
  } finally {
    await shutdownApp(launched);
  }
});

test('D-003 control: app://renderer/index.html is served once the first window exists', async () => {
  const launched = await launchApp();
  try {
    await firstWindow(launched.app);
    const status = await launched.app.evaluate(async ({ net }) => {
      const response = await net.fetch('app://renderer/index.html');
      return response.status;
    });
    expect(status).toBe(200);
  } finally {
    await shutdownApp(launched);
  }
});
