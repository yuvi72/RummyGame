// ─────────────────────────────────────────────────────────────────────────────
// serverStatus.ts — tiny pub/sub so the UI can show a "waking up server…"
// indicator during a backend cold start.
//
// Free hosts (Render free tier) sleep after ~15 min idle; the first request then
// takes ~30–50s. pokerApi marks a request "slow" once it passes a threshold so
// the user knows it's waking, not frozen.
// ─────────────────────────────────────────────────────────────────────────────

type Listener = (waking: boolean) => void;

const listeners = new Set<Listener>();
let pending = 0;
let waking = false;
let timer: ReturnType<typeof setTimeout> | null = null;

const SLOW_AFTER_MS = 2500; // show the indicator if a call takes longer than this

function setWaking(value: boolean) {
  if (value === waking) return;
  waking = value;
  listeners.forEach(l => l(waking));
}

export function subscribeWaking(listener: Listener): () => void {
  listeners.add(listener);
  listener(waking);
  return () => {
    listeners.delete(listener);
  };
}

// Called by pokerApi around each backend request.
export function beginRequest() {
  pending += 1;
  if (pending === 1) {
    timer = setTimeout(() => setWaking(true), SLOW_AFTER_MS);
  }
}

export function endRequest() {
  pending = Math.max(0, pending - 1);
  if (pending === 0) {
    if (timer) clearTimeout(timer);
    timer = null;
    setWaking(false);
  }
}
