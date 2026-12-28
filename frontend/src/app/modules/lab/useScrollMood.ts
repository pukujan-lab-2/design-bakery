import { createElement, useEffect } from 'react';

export type PageMood = 'obsidian' | 'midnight' | 'ember' | 'slate';

/**
 * Observes sections annotated with `data-mood-section` and smoothly updates
 * `html[data-mood]` as the visitor scrolls, creating distinct atmospheric chapters.
 */
export function useScrollMood(defaultMood: PageMood = 'obsidian') {
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.mood = defaultMood;

    const sections = Array.from(document.querySelectorAll<HTMLElement>('[data-mood-section]'));
    if (!sections.length) {
      return () => {
        delete root.dataset.mood;
      };
    }

    const ratios = new Map<HTMLElement, number>();
    const pickActive = () => {
      let bestEl: HTMLElement | null = null;
      let bestScore = -1;
      for (const el of sections) {
        const score = ratios.get(el) ?? 0;
        if (score > bestScore) {
          bestScore = score;
          bestEl = el;
        }
      }
      if (bestEl && bestScore > 0) {
        const nextMood = bestEl.dataset.moodSection as PageMood | undefined;
        if (nextMood) root.dataset.mood = nextMood;
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          ratios.set(entry.target as HTMLElement, entry.isIntersecting ? entry.intersectionRatio : 0);
        }
        pickActive();
      },
      {
        rootMargin: '-28% 0px -28% 0px',
        threshold: [0, 0.05, 0.15, 0.35, 0.6],
      },
    );

    for (const el of sections) observer.observe(el);

    return () => {
      observer.disconnect();
      delete root.dataset.mood;
    };
  }, [defaultMood]);
}

/** Fixed ambient color wash that cross-fades cleanly behind page chapters. */
export function ScrollMoodBackdrop() {
  return createElement('div', { className: 'scroll-mood-backdrop', 'aria-hidden': 'true' });
}
