/**
 * Shared client-side UI control bridge so Moon (both voice calls and text chat)
 * can switch work categories, run the moon-swarm layout arrange animations,
 * flip/open the Journal tear-off calendar, or switch homepage story topics.
 */
export type UiControlAction = {
  kind: 'ui_control';
  target: 'work' | 'journal' | 'home_pulse';
  lane?: 'products' | 'devtools' | 'opensource';
  view?: 'gallery' | 'shelf' | 'collage' | 'ledger';
  tab?: 'events' | 'news' | 'releases';
  /** 'all' | 'YYYY-MM' | 'YYYY-MM-DD' */
  date?: string;
  topic?: 'pulse' | 'events' | 'writing' | 'releases' | 'news';
  openCalendar?: boolean;
  showArchive?: boolean;
};

type Listener = (action: UiControlAction) => void;

const listeners = new Map<UiControlAction['target'], Set<Listener>>();
const pending = new Map<UiControlAction['target'], { action: UiControlAction; expiresAt: number }>();

const PENDING_TTL_MS = 4500;

/** Dispatch a UI control action immediately to mounted listeners, or queue briefly across navigation. */
export function dispatchUiControl(action: UiControlAction): void {
  const bucket = listeners.get(action.target);
  if (bucket && bucket.size > 0) {
    for (const listener of bucket) listener(action);
    return;
  }
  pending.set(action.target, { action, expiresAt: Date.now() + PENDING_TTL_MS });
}

/** Subscribe a page/section to UI control actions targeting it, draining any recently queued action on mount. */
export function onUiControl(target: UiControlAction['target'], listener: Listener): () => void {
  let bucket = listeners.get(target);
  if (!bucket) {
    bucket = new Set();
    listeners.set(target, bucket);
  }
  bucket.add(listener);

  const queued = pending.get(target);
  if (queued) {
    pending.delete(target);
    if (queued.expiresAt >= Date.now()) {
      window.setTimeout(() => listener(queued.action), 220);
    }
  }

  return () => {
    bucket?.delete(listener);
  };
}
