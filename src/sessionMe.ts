// One shared GET /api/auth/me for everything that asks at the same moment.
// Only requests that overlap are shared: once a response arrives the next call asks the server again,
// so nothing is ever served from a stale cache (sign-in, sign-out and profile changes are always seen).
let inFlight: Promise<any> | null = null;

export function fetchMe(): Promise<any> {
  if (!inFlight) {
    inFlight = fetch('/api/auth/me')
      .then(r => r.json())
      .finally(() => { inFlight = null; });
  }
  return inFlight;
}
