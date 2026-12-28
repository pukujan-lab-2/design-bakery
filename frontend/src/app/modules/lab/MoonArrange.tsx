import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { motion, useReducedMotion } from 'motion/react';
import { Moon } from 'lucide-react';
import { scrollStageToElement, scrollStageToTop, scrollStageToY } from './stageScroll';

export type MoonViewOption<T extends string> = {
  id: T;
  label: string;
};

type DocRect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

type WorkerMeta = {
  id: string;
  label: string;
  color: string;
  ink: string;
};

type WorkerLive = {
  x: number;
  y: number;
  carrying: boolean;
  bubble: string;
  visible: boolean;
  rotation: number;
};

type SlotGhost = {
  id: string;
  rect: DocRect;
  color: string;
  landed: boolean;
};

const WORKERS: readonly WorkerMeta[] = [
  { id: 'm1', label: 'Mochi', color: '#c6f432', ink: '#0b0b0a' },
  { id: 'm2', label: 'Biscuit', color: '#94d2f6', ink: '#0b0b0a' },
  { id: 'm3', label: 'Brioche', color: '#f6c880', ink: '#0b0b0a' },
  { id: 'm4', label: 'Crumb', color: '#c9b8ff', ink: '#0b0b0a' },
];

/** Cap carried cards so even a 60-post list stays crisp, fast, and uncluttered. */
const MAX_CARRIED = 8;
const MAX_DX = 380;
const MAX_DY = 320;
const MIN_HANDLE_Y = 128;

/** Exact cubic ease-in-out from Swarm Studio `web/canvas/carry.js`. */
const carryEase = (t: number) =>
  t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const rand = (min: number, max: number) => min + Math.random() * (max - min);
const waitMs = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));
const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

function readDocRect(el: HTMLElement): DocRect {
  const r = el.getBoundingClientRect();
  return {
    left: r.left + window.scrollX,
    top: r.top + window.scrollY,
    width: r.width,
    height: r.height,
  };
}

function clearCardStyle(el: HTMLElement) {
  el.style.transform = '';
  el.style.transformOrigin = '';
  el.style.zIndex = '';
  el.style.willChange = '';
  el.style.pointerEvents = '';
  el.classList.remove('is-moon-carried');
}

function clearAllCards(container: HTMLElement | null) {
  if (!container) return;
  container.querySelectorAll<HTMLElement>('[data-moon-card]').forEach(clearCardStyle);
}

type OverlayHandle = {
  setActive: (active: boolean) => void;
  setWorkers: (list: WorkerLive[]) => void;
  setGhosts: (list: SlotGhost[]) => void;
};

/**
 * Physical FLIP + Swarm Studio `carry.js` engine:
 *   - Uses pure translation (never non-uniform scale), so cards keep their natural proportions even between Ledger and Collage
 *   - Caps animation to the 8 cards nearest the viewport (2 coordinated waves max), leaving distant cards untouched
 *   - Clamps travel offsets so cards glide smoothly from nearby instead of piling up from thousands of pixels away
 *   - Runs every Moon on its own independent randomized timing so cards lock into place organically one by one
 */
export function useMoonCarry<T extends string>({
  onApplyView,
  containerRef,
  returnToPageTop = false,
}: {
  onApplyView: (next: T) => void;
  containerRef: RefObject<HTMLElement | null>;
  returnToPageTop?: boolean;
}) {
  const [isRunning, setIsRunning] = useState(false);
  const [active, setActive] = useState(false);
  const [workers, setWorkers] = useState<WorkerLive[]>(() =>
    WORKERS.map(() => ({ x: -80, y: -80, carrying: false, bubble: '', visible: false, rotation: 0 })),
  );
  const [ghosts, setGhosts] = useState<SlotGhost[]>([]);

  const genRef = useRef(0);
  const rafRef = useRef(0);
  const userTookScrollRef = useRef(false);
  const overlayRef = useRef<OverlayHandle>({ setActive, setWorkers, setGhosts });
  overlayRef.current = { setActive, setWorkers, setGhosts };

  const stopEverything = useCallback(() => {
    genRef.current += 1;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
    clearAllCards(containerRef.current);
    setActive(false);
    setGhosts([]);
    setIsRunning(false);
  }, [containerRef]);

  useEffect(() => {
    return () => {
      genRef.current += 1;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      clearAllCards(containerRef.current);
    };
  }, [containerRef]);

  useEffect(() => {
    if (!isRunning) return;
    const cancelScroll = () => {
      userTookScrollRef.current = true;
    };
    window.addEventListener('wheel', cancelScroll, { passive: true });
    window.addEventListener('touchstart', cancelScroll, { passive: true });
    window.addEventListener('keydown', cancelScroll, { passive: true });
    return () => {
      window.removeEventListener('wheel', cancelScroll);
      window.removeEventListener('touchstart', cancelScroll);
      window.removeEventListener('keydown', cancelScroll);
    };
  }, [isRunning]);

  const startArrange = useCallback(
    async (nextView: T) => {
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const container = containerRef.current;
      if (reduced || !container) {
        onApplyView(nextView);
        return;
      }

      stopEverything();
      const myGen = genRef.current + 1;
      genRef.current = myGen;
      const alive = () => genRef.current === myGen;

      userTookScrollRef.current = false;
      setIsRunning(true);
      overlayRef.current.setActive(true);
      overlayRef.current.setGhosts([]);

      // 0. Measure BEFORE document rects while the old layout is still live.
      const beforeRects = new Map<string, DocRect>();
      container.querySelectorAll<HTMLElement>('[data-moon-card]').forEach((el) => {
        const id = el.dataset.moonCard;
        if (id) beforeRects.set(id, readDocRect(el));
      });

      const animateWorkersStaggered = (
        froms: { x: number; y: number }[],
        tos: { x: number; y: number }[],
        delays: number[],
        durations: number[],
        leadBubble: string,
        spinDeg = 0,
      ) =>
        new Promise<void>((resolve) => {
          const totalMs = Math.max(...delays.map((d, i) => d + durations[i]));
          const t0 = performance.now();
          const step = (now: number) => {
            if (!alive()) return resolve();
            const elapsed = now - t0;
            overlayRef.current.setWorkers(
              WORKERS.map((_, i) => {
                const raw = Math.min(1, Math.max(0, (elapsed - delays[i]) / durations[i]));
                const k = carryEase(raw);
                return {
                  x: froms[i].x + (tos[i].x - froms[i].x) * k,
                  y: froms[i].y + (tos[i].y - froms[i].y) * k,
                  carrying: false,
                  bubble: i === 0 && raw > 0.2 ? leadBubble : '',
                  visible: true,
                  rotation: spinDeg * Math.sin(Math.PI * raw) * (i % 2 === 0 ? -1 : 1),
                };
              }),
            );
            if (elapsed < totalMs) rafRef.current = requestAnimationFrame(step);
            else resolve();
          };
          rafRef.current = requestAnimationFrame(step);
        });

      // 1. Act 1 — Moons trickle in at slightly different times; Moon 1 says "hi!".
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const startPos = WORKERS.map((_, i) => ({
        x: i % 2 === 0 ? -56 : vw + 56,
        y: Math.round(vh * (0.18 + i * 0.08)),
      }));
      const gatherPos = WORKERS.map((_, i) => ({
        x: Math.round(vw * (0.28 + i * 0.145)),
        y: Math.round(Math.max(132, Math.min(240, vh * 0.26)) + (i % 2 === 0 ? -12 : 14)),
      }));

      await animateWorkersStaggered(
        startPos,
        gatherPos,
        WORKERS.map(() => rand(0, 220)),
        WORKERS.map(() => rand(400, 640)),
        'hi!',
        14,
      );
      if (!alive()) return;
      await waitMs(380);
      if (!alive()) return;

      // 2. Act 2 — Commit layout synchronously & pick at most the 8 moved cards nearest the viewport.
      flushSync(() => {
        onApplyView(nextView);
      });
      await nextFrame();
      if (!alive()) return;

      type CardJob = {
        id: string;
        el: HTMLElement;
        after: DocRect;
        offsetX: number;
        offsetY: number;
        distanceToView: number;
      };

      const viewFocusY = window.scrollY + 260;
      const candidates: CardJob[] = [];
      container.querySelectorAll<HTMLElement>('[data-moon-card]').forEach((el) => {
        const id = el.dataset.moonCard;
        if (!id) return;
        const before = beforeRects.get(id);
        if (!before) return;
        const after = readDocRect(el);
        const rawDx = before.left - after.left;
        const rawDy = before.top - after.top;
        if (Math.abs(rawDx) <= 4 && Math.abs(rawDy) <= 4) return;

        candidates.push({
          id,
          el,
          after,
          offsetX: clamp(rawDx, -MAX_DX, MAX_DX),
          offsetY: clamp(rawDy, -MAX_DY, MAX_DY),
          distanceToView: Math.abs(after.top - viewFocusY),
        });
      });

      const jobs = candidates
        .sort((a, b) => a.distanceToView - b.distanceToView)
        .slice(0, MAX_CARRIED)
        .sort((a, b) => a.after.top - b.after.top || a.after.left - b.after.left);

      // Pure translation FLIP inversion — never distorts card aspect ratio!
      for (const job of jobs) {
        job.el.style.transformOrigin = 'center center';
        job.el.style.willChange = 'transform';
        job.el.style.pointerEvents = 'none';
        job.el.style.transform = `translate3d(${job.offsetX.toFixed(1)}px, ${job.offsetY.toFixed(1)}px, 0)`;
      }

      let curWorkerPos = gatherPos.map((p) => ({ ...p }));

      // 3. Act 3 — Independent per-moon waves (max 2 waves).
      const WAVE_SIZE = WORKERS.length;
      for (let offset = 0; offset < jobs.length; offset += WAVE_SIZE) {
        if (!alive()) return;
        const wave = jobs.slice(offset, offset + WAVE_SIZE);

        if (!userTookScrollRef.current && wave.length > 0) {
          const minTop = Math.min(...wave.map((j) => j.after.top));
          const maxBottom = Math.max(...wave.map((j) => j.after.top + j.after.height));
          const targetMid = (minTop + maxBottom) / 2;
          const desiredY = targetMid - window.innerHeight * 0.54;
          if (Math.abs(desiredY - window.scrollY) > 75) {
            scrollStageToY(desiredY, 0.7);
            await waitMs(450);
            if (!alive()) return;
          }
        }

        const waveGhosts: SlotGhost[] = wave.map((j, i) => ({
          id: j.id,
          rect: j.after,
          color: WORKERS[i % WORKERS.length].color,
          landed: false,
        }));
        overlayRef.current.setGhosts(waveGhosts);

        const froms = curWorkerPos.map((p) => ({ ...p }));
        type WorkerPlan = {
          startDelay: number;
          approachMs: number;
          grabPauseMs: number;
          carryMs: number;
          arcHeight: number;
          bobPhase: number;
          dropped: boolean;
        };

        const plans: WorkerPlan[] = WORKERS.map(() => ({
          startDelay: rand(0, 260),
          approachMs: rand(260, 460),
          grabPauseMs: rand(70, 160),
          carryMs: rand(650, 1220),
          arcHeight: rand(12, 22),
          bobPhase: rand(0, Math.PI * 2),
          dropped: false,
        }));

        const maxEndMs = Math.max(
          ...wave.map((_, i) => plans[i].startDelay + plans[i].approachMs + plans[i].grabPauseMs + plans[i].carryMs),
        );

        await new Promise<void>((resolve) => {
          const t0 = performance.now();
          let ghostsDirty = false;

          const step = (now: number) => {
            if (!alive()) return resolve();
            const elapsed = now - t0;
            ghostsDirty = false;

            const nextWorkers: WorkerLive[] = WORKERS.map((_, i) => {
              const job = wave[i];
              if (!job) {
                return {
                  x: froms[i].x,
                  y: froms[i].y,
                  carrying: false,
                  bubble: '',
                  visible: false,
                  rotation: 0,
                };
              }

              const plan = plans[i];
              const local = elapsed - plan.startDelay;
              const startDocX = job.after.left + job.offsetX + job.after.width * 0.5;
              const startDocY = job.after.top + job.offsetY + 20;
              const startX = clamp(startDocX - window.scrollX, 24, window.innerWidth - 40);
              const startY = clamp(startDocY - window.scrollY, MIN_HANDLE_Y, window.innerHeight - 50);
              const endX = clamp(job.after.left + job.after.width * 0.5 - window.scrollX, 24, window.innerWidth - 40);
              const endY = clamp(job.after.top + 20 - window.scrollY, MIN_HANDLE_Y, window.innerHeight - 50);

              if (local <= 0) {
                return {
                  x: froms[i].x,
                  y: froms[i].y + Math.sin(elapsed * 0.005 + plan.bobPhase) * 2.5,
                  carrying: false,
                  bubble: '',
                  visible: true,
                  rotation: 0,
                };
              }

              if (local < plan.approachMs) {
                const k = carryEase(local / plan.approachMs);
                return {
                  x: froms[i].x + (startX - froms[i].x) * k,
                  y: froms[i].y + (startY - froms[i].y) * k,
                  carrying: false,
                  bubble: '',
                  visible: true,
                  rotation: Math.sin(Math.PI * (local / plan.approachMs)) * 6 * (i % 2 === 0 ? -1 : 1),
                };
              }

              if (local < plan.approachMs + plan.grabPauseMs) {
                job.el.style.zIndex = '16';
                job.el.classList.add('is-moon-carried');
                return {
                  x: startX,
                  y: startY,
                  carrying: true,
                  bubble: '',
                  visible: true,
                  rotation: 0,
                };
              }

              const carryElapsed = local - plan.approachMs - plan.grabPauseMs;
              if (carryElapsed < plan.carryMs) {
                const raw = carryElapsed / plan.carryMs;
                const k = carryEase(raw);
                const lift = -plan.arcHeight * Math.sin(Math.PI * raw);
                const uniformScale = 1 + 0.018 * Math.sin(Math.PI * raw);

                const dx = job.offsetX * (1 - k);
                const dy = job.offsetY * (1 - k) + lift;

                job.el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${uniformScale.toFixed(4)})`;

                const wx = clamp(job.after.left + dx + job.after.width * 0.5 - window.scrollX, 24, window.innerWidth - 40);
                const wy = clamp(job.after.top + dy + 20 - window.scrollY, MIN_HANDLE_Y, window.innerHeight - 50);
                return {
                  x: wx,
                  y: wy,
                  carrying: true,
                  bubble: '',
                  visible: true,
                  rotation: Math.sin(Math.PI * raw * 2) * 5,
                };
              }

              if (!plan.dropped) {
                plan.dropped = true;
                clearCardStyle(job.el);
                if (waveGhosts[i]) {
                  waveGhosts[i] = { ...waveGhosts[i], landed: true };
                  ghostsDirty = true;
                }
              }

              const bob = Math.sin((elapsed - maxEndMs) * 0.006 + plan.bobPhase) * 3.5;
              return {
                x: endX,
                y: endY - 6 + bob,
                carrying: false,
                bubble: '',
                visible: true,
                rotation: Math.sin(elapsed * 0.004 + plan.bobPhase) * 4,
              };
            });

            curWorkerPos = nextWorkers.map((w, i) => (w.visible ? { x: w.x, y: w.y } : froms[i]));
            overlayRef.current.setWorkers(nextWorkers);
            if (ghostsDirty) {
              overlayRef.current.setGhosts([...waveGhosts]);
            }

            if (elapsed < maxEndMs) rafRef.current = requestAnimationFrame(step);
            else resolve();
          };

          rafRef.current = requestAnimationFrame(step);
        });
        if (!alive()) return;

        wave.forEach((j) => clearCardStyle(j.el));
        await waitMs(220);
        if (!alive()) return;
        overlayRef.current.setGhosts([]);
      }

      // 4. Act 4 — Celebrate ("all set!"), glide back to top, and lift off at staggered timings.
      const exitGather = WORKERS.map((_, i) => ({
        x: Math.round(window.innerWidth * (0.28 + i * 0.145)),
        y: Math.round(Math.max(132, Math.min(220, window.innerHeight * 0.25))),
      }));
      await animateWorkersStaggered(
        curWorkerPos,
        exitGather,
        WORKERS.map(() => rand(0, 120)),
        WORKERS.map(() => rand(320, 480)),
        'all set!',
        8,
      );
      if (!alive()) return;

      if (!userTookScrollRef.current) {
        if (returnToPageTop) {
          scrollStageToTop({ slow: false });
        } else {
          scrollStageToElement(container, { offset: -88 });
        }
      }

      await waitMs(440);
      if (!alive()) return;

      const exitOff = exitGather.map((p) => ({ x: p.x, y: -90 }));
      await animateWorkersStaggered(
        exitGather,
        exitOff,
        WORKERS.map(() => rand(0, 180)),
        WORKERS.map(() => rand(340, 520)),
        '',
      );
      if (!alive()) return;

      clearAllCards(container);
      setActive(false);
      setGhosts([]);
      setIsRunning(false);
    },
    [containerRef, onApplyView, returnToPageTop, stopEverything],
  );

  return { isRunning, active, workers, ghosts, startArrange };
}

/**
 * Tactile sharp 2px segmented switcher matching Design Bakery's `.work-tab` styling.
 * Zero `lab-mono` class names so it stays safe inside Journal as well as Lab sections.
 */
export function MoonArrangeBar<T extends string>({
  options,
  value,
  onChange,
  isRunning = false,
  label = 'Arrange view',
}: {
  options: readonly MoonViewOption<T>[];
  value: T;
  onChange: (next: T) => void;
  isRunning?: boolean;
  label?: string;
}) {
  const reduceMotion = useReducedMotion();
  const [spinCount, setSpinCount] = useState(0);

  const handleSelect = (next: T) => {
    if (next === value) return;
    setSpinCount((n) => n + 1);
    onChange(next);
  };

  const handleCycle = () => {
    const idx = options.findIndex((o) => o.id === value);
    const next = options[(idx + 1) % options.length];
    if (next) {
      setSpinCount((n) => n + 1);
      onChange(next.id);
    }
  };

  return (
    <div className={`moon-arrange-bar${isRunning ? ' is-running' : ''}`} role="group" aria-label={label}>
      <motion.button
        type="button"
        className="moon-arrange-cycle"
        onClick={handleCycle}
        aria-label="Send moons to arrange layout"
        title="Arrange cards with moons"
        animate={reduceMotion ? undefined : { rotate: spinCount * 360 }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      >
        <Moon size={14} strokeWidth={1.9} />
      </motion.button>
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            className="moon-arrange-btn"
            aria-pressed={active}
            onClick={() => handleSelect(opt.id)}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

/** Design Bakery's actual warm-cream rosy-cheeked Moon mascot paired with Swarm Studio's pointer nib. */
function MoonWorkerSvg({ id, color, carrying }: { id: string; color: string; carrying: boolean }) {
  const gradId = `db-moon-worker-${id}`;
  return (
    <span className="moon-worker-body">
      <svg className="moon-worker-nib" viewBox="0 0 10 10" width="15" height="15" aria-hidden="true">
        <path d="M.6.6L9.2 4 5 5 4 9.2z" fill={color} stroke="#0b0b0a" strokeWidth="1" strokeLinejoin="round" />
      </svg>
      <svg className="moon-worker-face" viewBox="0 0 48 48" width="38" height="38" aria-hidden="true">
        <defs>
          <radialGradient id={gradId} cx="35%" cy="30%" r="80%">
            <stop offset="0" stopColor="#fffdf3" />
            <stop offset="0.65" stopColor="#efe6c6" />
            <stop offset="1" stopColor="#d6c993" />
          </radialGradient>
        </defs>
        <circle cx="24" cy="24" r="21" fill={`url(#${gradId})`} stroke="rgb(11 11 10 / 0.72)" strokeWidth="1.5" />
        <circle cx="13.5" cy="15.5" r="3.2" fill="#d2c58f" opacity="0.72" />
        <circle cx="34" cy="34.5" r="4" fill="#d2c58f" opacity="0.68" />
        <circle cx="36" cy="14" r="2" fill="#d2c58f" opacity="0.68" />
        <ellipse cx="13.5" cy="29" rx="3.2" ry="2" fill="#ff9fb0" opacity="0.72" />
        <ellipse cx="34.5" cy="29" rx="3.2" ry="2" fill="#ff9fb0" opacity="0.72" />
        {carrying ? (
          <>
            <path d="M16 24.5 Q18.5 21 21 24.5 M27 24.5 Q29.5 21 32 24.5" fill="none" stroke="#2a2418" strokeWidth="2" strokeLinecap="round" />
            <path d="M20.5 30 Q24 34 27.5 30" fill="none" stroke="#2a2418" strokeWidth="1.9" strokeLinecap="round" />
          </>
        ) : (
          <>
            <ellipse cx="18.5" cy="23.5" rx="2.1" ry="2.7" fill="#2a2418" />
            <ellipse cx="29.5" cy="23.5" rx="2.1" ry="2.7" fill="#2a2418" />
            <path d="M20.5 30 Q24 33.5 27.5 30" fill="none" stroke="#2a2418" strokeWidth="1.8" strokeLinecap="round" />
          </>
        )}
      </svg>
    </span>
  );
}

/**
 * Splits destination slot outlines (z-index 18, behind the sticky toolbar & header) from
 * the Moon mascot cursors (z-index 55) so slot borders never draw over navigation bars.
 */
export function MoonCarryOverlay({
  active,
  workers,
  ghosts,
}: {
  active: boolean;
  workers: WorkerLive[];
  ghosts: SlotGhost[];
}) {
  if (!active || typeof document === 'undefined') return null;

  return createPortal(
    <>
      <div className="moon-slots-layer" aria-hidden="true">
        {ghosts.map((g) => (
          <div
            key={g.id}
            className={`moon-slot-ghost${g.landed ? ' is-landed' : ''}`}
            style={{
              left: `${(g.rect.left - window.scrollX).toFixed(1)}px`,
              top: `${(g.rect.top - window.scrollY).toFixed(1)}px`,
              width: `${g.rect.width.toFixed(1)}px`,
              height: `${g.rect.height.toFixed(1)}px`,
              '--slot-color': g.color,
            } as React.CSSProperties}
          />
        ))}
      </div>

      <div className="moon-workers-layer" aria-hidden="true">
        {WORKERS.map((meta, i) => {
          const w = workers[i];
          if (!w || !w.visible) return null;
          return (
            <div
              key={meta.id}
              className={`moon-worker${w.carrying ? ' is-carrying' : ''}`}
              style={{
                transform: `translate3d(${w.x.toFixed(1)}px, ${w.y.toFixed(1)}px, 0) rotate(${w.rotation.toFixed(1)}deg)`,
              }}
            >
              <span className="moon-grab-pad" style={{ '--worker-color': meta.color } as React.CSSProperties} />
              <MoonWorkerSvg id={meta.id} color={meta.color} carrying={w.carrying} />
              <span className="moon-worker-tag" style={{ background: meta.color, color: meta.ink }}>
                {meta.label}
              </span>
              {w.bubble ? <span className="moon-carry-bubble">{w.bubble}</span> : null}
            </div>
          );
        })}
      </div>
    </>,
    document.body,
  );
}
