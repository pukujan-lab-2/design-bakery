import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { firstJournalPhoto } from '@/lib/journalBody';
import type { ProjectPost } from '@/lib/latestFeed';

const JOURNAL_COVER = '/lab/journal-cover.webp';
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;

type MonthBucket = {
  ym: string;
  label: string;
  shortLabel: string;
  count: number;
};

type DayCell = {
  iso: string;
  day: number;
  posts: ProjectPost[];
};

function monthKeyOf(post: ProjectPost): string {
  if (!post.date || post.date.length < 7) return '';
  return post.date.slice(0, 7);
}

function formatMonthLong(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function formatMonthShort(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  const mon = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-US', {
    month: 'short',
    timeZone: 'UTC',
  });
  return `${mon} '${String(y).slice(-2)}`;
}

function formatDayChip(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function buildMonthCells(ym: string, postsByDay: Map<string, ProjectPost[]>): { leadBlanks: number; days: DayCell[] } {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return { leadBlanks: 0, days: [] };
  const firstDow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const totalDays = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const days: DayCell[] = [];
  for (let d = 1; d <= totalDays; d += 1) {
    const iso = `${ym}-${String(d).padStart(2, '0')}`;
    days.push({ iso, day: d, posts: postsByDay.get(iso) ?? [] });
  }
  return { leadBlanks: firstDow, days };
}

function MiniMoonGlyph({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true" className="cal-moon-svg">
      <circle cx="14" cy="14" r="11" fill="#f3efe3" stroke="#0b0b0a" strokeWidth="1.5" />
      <circle cx="9.2" cy="10.2" r="2" fill="#e0dacb" />
      <circle cx="18.6" cy="9.2" r="1.4" fill="#e0dacb" />
      <circle cx="10.6" cy="14.2" r="1.25" fill="#171614" />
      <circle cx="17.4" cy="14.2" r="1.25" fill="#171614" />
      <circle cx="8.2" cy="16.4" r="1.6" fill="#f39ea4" opacity="0.72" />
      <circle cx="19.8" cy="16.4" r="1.6" fill="#f39ea4" opacity="0.72" />
      <path d="M11.6 17.5 Q14 19.6 16.4 17.5" fill="none" stroke="#171614" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Interactive tear-off desk calendar with swipe-to-flip months and a draggable Moon Pin
 * that drops onto any highlighted day or month to filter stories immediately.
 * Intentionally avoids `lab-mono` classes to keep Journal controls clean.
 */
export function JournalCalendarDeck({
  posts,
  selected,
  onChange,
  forceOpen,
}: {
  posts: ProjectPost[];
  selected: string;
  onChange: (next: string) => void;
  forceOpen?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const chipDraggedRef = useRef(false);

  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (forceOpen !== undefined) setOpen(forceOpen);
  }, [forceOpen]);
  const [flipDir, setFlipDir] = useState<number>(1);
  const [hoverTarget, setHoverTarget] = useState<string | null>(null);
  const [pinDrag, setPinDrag] = useState<{ x: number; y: number; dropKey: string | null } | null>(null);

  const dragX = useMotionValue(0);
  const sheetRotate = useTransform(dragX, [-160, 0, 160], [-7, 0, 7]);
  const sheetOpacity = useTransform(dragX, [-220, 0, 220], [0.68, 1, 0.68]);

  const { months, postsByDay, postsByMonth } = useMemo(() => {
    const byMonth = new Map<string, ProjectPost[]>();
    const byDay = new Map<string, ProjectPost[]>();
    const order: string[] = [];

    for (const post of posts) {
      const ym = monthKeyOf(post);
      if (!ym) continue;
      if (!byMonth.has(ym)) {
        byMonth.set(ym, []);
        order.push(ym);
      }
      byMonth.get(ym)!.push(post);

      if (post.date && post.date.length === 10) {
        if (!byDay.has(post.date)) byDay.set(post.date, []);
        byDay.get(post.date)!.push(post);
      }
    }

    const list: MonthBucket[] = order.map((ym) => ({
      ym,
      label: formatMonthLong(ym),
      shortLabel: formatMonthShort(ym),
      count: byMonth.get(ym)?.length ?? 0,
    }));

    return { months: list, postsByDay: byDay, postsByMonth: byMonth };
  }, [posts]);

  const [viewYm, setViewYm] = useState<string>(() => months[0]?.ym ?? '');

  useEffect(() => {
    if (!months.length) return;
    if (selected !== 'all') {
      const targetYm = selected.slice(0, 7);
      if (months.some((m) => m.ym === targetYm)) {
        setViewYm(targetYm);
        return;
      }
    }
    if (!months.some((m) => m.ym === viewYm)) {
      setViewYm(months[0].ym);
    }
  }, [months, selected, viewYm]);

  // Close popover on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (pinDrag) return;
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, pinDrag]);

  if (months.length === 0) return null;

  const activeViewYm = months.some((m) => m.ym === viewYm) ? viewYm : months[0].ym;
  const viewIdx = months.findIndex((m) => m.ym === activeViewYm);
  const currentBucket = months[viewIdx] ?? months[0];
  const nextPeekBucket = months[viewIdx + 1] ?? months[viewIdx - 1] ?? null;

  const { leadBlanks, days } = buildMonthCells(activeViewYm, postsByDay);

  const flipMonth = (delta: -1 | 1, selectAfter = false) => {
    if (months.length <= 1) return;
    const nextIdx = (viewIdx + delta + months.length) % months.length;
    setFlipDir(delta);
    const target = months[nextIdx];
    setViewYm(target.ym);
    if (selectAfter) onChange(target.ym);
  };

  const stepSelected = (delta: -1 | 1) => {
    if (selected === 'all') {
      const target = delta > 0 ? months[0] : months[months.length - 1];
      setFlipDir(delta);
      setViewYm(target.ym);
      onChange(target.ym);
      return;
    }
    const selYm = selected.slice(0, 7);
    const idx = months.findIndex((m) => m.ym === selYm);
    const nextIdx = idx + delta;
    if (idx === -1 || nextIdx < 0 || nextIdx >= months.length) {
      onChange('all');
      return;
    }
    setFlipDir(delta);
    setViewYm(months[nextIdx].ym);
    onChange(months[nextIdx].ym);
  };

  const activeCount =
    selected === 'all'
      ? posts.length
      : selected.length === 10
        ? (postsByDay.get(selected)?.length ?? 0)
        : (postsByMonth.get(selected)?.length ?? 0);

  const chipLabel =
    selected === 'all' ? 'All Dates' : selected.length === 10 ? formatDayChip(selected) : formatMonthShort(selected);

  // Preview target: active dragged pin drop > hovered cell > currently selected day/month
  const previewKey = pinDrag?.dropKey ?? hoverTarget ?? (selected !== 'all' ? selected : activeViewYm);
  const previewPosts =
    previewKey.length === 10 ? (postsByDay.get(previewKey) ?? []) : (postsByMonth.get(previewKey) ?? []);
  const previewPost = previewPosts[0] ?? null;
  const previewImg = previewPost ? previewPost.imageUrl || firstJournalPhoto(previewPost.body)?.url || JOURNAL_COVER : null;
  const previewTitle = previewPost ? previewPost.title.replace(/\*([^*]+)\*/g, '$1') : '';
  const previewLabel = previewKey.length === 10 ? formatDayChip(previewKey) : formatMonthShort(previewKey);

  // Moon Pin pointer drag-and-drop across [data-cal-drop] day cells & month pills
  const detectDropKey = (x: number, y: number): string | null => {
    const stack = document.elementsFromPoint(x, y);
    for (const el of stack) {
      const target = (el as HTMLElement).closest?.('[data-cal-drop]') as HTMLElement | null;
      if (target && target.dataset.calDrop) return target.dataset.calDrop;
    }
    return null;
  };

  const handlePinDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const dropKey = detectDropKey(e.clientX, e.clientY);
    setPinDrag({ x: e.clientX, y: e.clientY, dropKey });

    const onMove = (ev: PointerEvent) => {
      const nextKey = detectDropKey(ev.clientX, ev.clientY);
      setPinDrag({ x: ev.clientX, y: ev.clientY, dropKey: nextKey });
      if (nextKey) setHoverTarget(nextKey);
    };

    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      const finalKey = detectDropKey(ev.clientX, ev.clientY);
      setPinDrag(null);
      if (finalKey) {
        setViewYm(finalKey.slice(0, 7));
        onChange(finalKey);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  return (
    <div ref={rootRef} className="cal-deck-root">
      <div className="cal-bar" role="group" aria-label="Filter by calendar date">
        <button
          type="button"
          className="cal-step-btn"
          aria-label="Newer month"
          onClick={() => stepSelected(-1)}
        >
          <ChevronLeft size={14} strokeWidth={2} aria-hidden="true" />
        </button>

        <motion.button
          type="button"
          className={`cal-chip${open ? ' is-open' : ''}${selected !== 'all' ? ' is-filtered' : ''}`}
          aria-expanded={open}
          aria-haspopup="dialog"
          drag={reduceMotion ? false : 'x'}
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.28}
          onDragStart={() => {
            chipDraggedRef.current = true;
          }}
          onDragEnd={(_e, info) => {
            if (info.offset.x < -36) {
              stepSelected(1);
            } else if (info.offset.x > 36) {
              stepSelected(-1);
            }
            window.setTimeout(() => {
              chipDraggedRef.current = false;
            }, 60);
          }}
          onClick={() => {
            if (chipDraggedRef.current) return;
            setOpen((prev) => !prev);
          }}
          title="Click to open calendar, or swipe sideways to flip months"
        >
          <span className="cal-chip-holes" aria-hidden="true">
            <span />
            <span />
          </span>
          <span className="cal-chip-label">{chipLabel}</span>
          <span className="cal-chip-count">{activeCount}</span>
        </motion.button>

        {selected !== 'all' ? (
          <button
            type="button"
            className="cal-clear-btn"
            aria-label="Show all dates"
            onClick={() => onChange('all')}
          >
            <X size={13} strokeWidth={2.2} aria-hidden="true" />
          </button>
        ) : null}

        <button
          type="button"
          className="cal-step-btn"
          aria-label="Older month"
          onClick={() => stepSelected(1)}
        >
          <ChevronRight size={14} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>

      <AnimatePresence>
        {open ? (
          <motion.div
            role="dialog"
            aria-label="Interactive date calendar"
            className="cal-popover"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            {/* Non-draggable Moon Pin tray */}
            <div className="cal-pin-tray">
              <button
                type="button"
                className={`cal-moon-pin${pinDrag ? ' is-grabbed' : ''}`}
                onPointerDown={handlePinDown}
                aria-label="Drag moon pin onto a day or month to filter"
              >
                <MiniMoonGlyph size={20} />
                <span>Drag pin to filter</span>
              </button>

              <button
                type="button"
                className={`cal-all-btn${selected === 'all' ? ' is-active' : ''}`}
                onClick={() => onChange('all')}
              >
                All dates
              </button>
            </div>

            {/* Compact month strip (clickable AND drop targets for the Moon Pin) */}
            <div className="cal-month-strip" role="tablist" aria-label="Jump to month">
              {months.map((m) => {
                const isViewing = m.ym === activeViewYm;
                const isSelected = selected === m.ym;
                const isDrop = pinDrag?.dropKey === m.ym;
                return (
                  <button
                    key={m.ym}
                    type="button"
                    data-cal-drop={m.ym}
                    className={`cal-month-pill${isViewing ? ' is-viewing' : ''}${isSelected ? ' is-selected' : ''}${isDrop ? ' is-drop-target' : ''}`}
                    onPointerEnter={() => setHoverTarget(m.ym)}
                    onClick={() => {
                      setFlipDir(months.indexOf(m) >= viewIdx ? 1 : -1);
                      setViewYm(m.ym);
                      onChange(m.ym);
                    }}
                  >
                    <span>{m.shortLabel}</span>
                    <span className="cal-pill-count">{m.count}</span>
                  </button>
                );
              })}
            </div>

            {/* Physical stacked tear-off calendar stage */}
            <div className="cal-deck-stage">
              {nextPeekBucket ? (
                <div className="cal-sheet-peek" aria-hidden="true">
                  <div className="cal-peek-holes">
                    <span />
                    <span />
                    <span />
                  </div>
                  <span className="cal-peek-label">{nextPeekBucket.label}</span>
                </div>
              ) : null}

              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div
                  key={activeViewYm}
                  className="cal-sheet"
                  style={reduceMotion ? undefined : { x: dragX, rotate: sheetRotate, opacity: sheetOpacity }}
                  initial={reduceMotion ? { opacity: 0 } : { x: flipDir * 44, opacity: 0, rotate: flipDir * 3 }}
                  animate={{ x: 0, opacity: 1, rotate: 0 }}
                  exit={reduceMotion ? { opacity: 0 } : { x: flipDir * -58, y: 24, opacity: 0, rotate: flipDir * -6 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                  drag={reduceMotion || Boolean(pinDrag) ? false : true}
                  dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
                  dragElastic={0.42}
                  onDragEnd={(_e, info) => {
                    if (info.offset.x < -62 || info.offset.y > 70) {
                      flipMonth(1);
                    } else if (info.offset.x > 62) {
                      flipMonth(-1);
                    }
                  }}
                >
                  <div className="cal-sheet-holes" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </div>

                  <div className="cal-sheet-head">
                    <button
                      type="button"
                      className="cal-nav-arrow"
                      aria-label="Newer month page"
                      onClick={() => flipMonth(-1)}
                    >
                      <ChevronLeft size={15} />
                    </button>

                    <button
                      type="button"
                      className={`cal-month-heading${selected === activeViewYm ? ' is-active' : ''}`}
                      onClick={() => onChange(selected === activeViewYm ? 'all' : activeViewYm)}
                      title="Click to filter to this entire month"
                    >
                      <span>{currentBucket.label}</span>
                      <span className="cal-month-count">{currentBucket.count}</span>
                    </button>

                    <button
                      type="button"
                      className="cal-nav-arrow"
                      aria-label="Older month page"
                      onClick={() => flipMonth(1)}
                    >
                      <ChevronRight size={15} />
                    </button>
                  </div>

                  <div className="cal-weekdays" aria-hidden="true">
                    {WEEKDAYS.map((wd, idx) => (
                      <span key={`${wd}-${idx}`}>{wd}</span>
                    ))}
                  </div>

                  <div className="cal-days-grid">
                    {Array.from({ length: leadBlanks }).map((_, i) => (
                      <span key={`blank-${i}`} className="cal-day-blank" aria-hidden="true" />
                    ))}

                    {days.map((cell) => {
                      const hasPosts = cell.posts.length > 0;
                      const isSelected = selected === cell.iso;
                      const isDrop = pinDrag?.dropKey === cell.iso;
                      if (!hasPosts) {
                        return (
                          <span key={cell.iso} className="cal-day cal-day--empty">
                            {cell.day}
                          </span>
                        );
                      }
                      return (
                        <button
                          key={cell.iso}
                          type="button"
                          data-cal-drop={cell.iso}
                          className={`cal-day cal-day--active${isSelected ? ' is-selected' : ''}${isDrop ? ' is-drop-target' : ''}`}
                          onPointerEnter={() => setHoverTarget(cell.iso)}
                          onFocus={() => setHoverTarget(cell.iso)}
                          onClick={(e) => {
                            e.stopPropagation();
                            onChange(isSelected ? 'all' : cell.iso);
                          }}
                          aria-label={`${formatDayChip(cell.iso)}, ${cell.posts.length} stories`}
                          aria-pressed={isSelected}
                        >
                          <span className="cal-day-num">{cell.day}</span>
                          {cell.posts.length > 1 ? (
                            <span className="cal-day-count">{cell.posts.length}</span>
                          ) : (
                            <span className="cal-day-pip" aria-hidden="true" />
                          )}
                          {isSelected ? (
                            <span className="cal-day-pinned-moon" aria-hidden="true">
                              <MiniMoonGlyph size={14} />
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Live story preview strip */}
            {previewPost ? (
              <div className="cal-preview">
                {previewImg ? (
                  <img className="cal-preview-img" src={previewImg} alt="" decoding="async" />
                ) : null}
                <div className="cal-preview-copy">
                  <div className="cal-preview-meta">
                    <span>{previewLabel}</span>
                    <span>{previewPosts.length === 1 ? '1 story' : `${previewPosts.length} stories`}</span>
                  </div>
                  <p className="cal-preview-title">{previewTitle}</p>
                </div>
              </div>
            ) : null}
          </motion.div>
        ) : null}
      </AnimatePresence>

      {pinDrag
        ? createPortal(
            <div
              className="cal-drag-ghost"
              style={{
                transform: `translate3d(${pinDrag.x}px, ${pinDrag.y}px, 0)`,
              }}
              aria-hidden="true"
            >
              <MiniMoonGlyph size={28} />
              {pinDrag.dropKey ? (
                <span className="cal-drag-tag">
                  {pinDrag.dropKey.length === 10 ? formatDayChip(pinDrag.dropKey) : formatMonthShort(pinDrag.dropKey)}
                </span>
              ) : null}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
