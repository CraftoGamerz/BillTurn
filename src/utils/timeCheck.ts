let checkedAt = 0;
let inFlight: Promise<void> | null = null;

export function verifyDeviceTime(): Promise<void> {
  if (Date.now() - checkedAt < 5 * 60 * 1000) return Promise.resolve();
  if (inFlight) return inFlight;
  inFlight = checkTime().finally(() => { inFlight = null; });
  return inFlight;
}

async function checkTime(): Promise<void> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 1500);
  try {
    const res = await fetch('https://firestore.googleapis.com/', {
      method: 'HEAD',
      cache: 'no-store',
      signal: controller.signal,
    });
    const dateHeader = res.headers.get('date');
    if (!dateHeader) return;
    
    const serverTime = new Date(dateHeader).getTime();
    const localTime = Date.now();
    
    // Check if device time is off by more than 2 hours
    if (Math.abs(serverTime - localTime) > 7200000) {
      throw new Error('Your device time is incorrect. Please set your date and time to automatic in your phone settings to prevent glitches.');
    }
    checkedAt = Date.now();
  } catch (err: any) {
    if (String(err?.message).includes('device time is incorrect')) {
      throw err;
    }
    // Offline checks are best effort and never leave the form waiting forever.
  } finally {
    clearTimeout(timeout);
  }
}
