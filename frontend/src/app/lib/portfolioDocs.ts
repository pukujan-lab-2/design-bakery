import { useEffect, useState } from 'react';
import { getAuthApiBaseUrl } from './adminToken';

/**
 * Shared live reader for Design Bakery's Octo workspace database.
 * Uses the configured API base in production and the same-origin Vite `/api/public` proxy in dev.
 * Resolved values are cached in memory for instant repeat route renders without hardcoded UI data.
 */
function resolvePublicBase(): string | null {
  return getAuthApiBaseUrl() ?? (import.meta.env.DEV ? '' : null);
}

const portfolioPending = new Map<string, Promise<unknown | null>>();
const portfolioResolved = new Map<string, unknown>();

export function loadPortfolioDoc(collection: string): Promise<unknown | null> {
  const cached = portfolioPending.get(collection);
  if (cached) return cached;
  const base = resolvePublicBase();
  const pending: Promise<unknown | null> =
    base !== null
      ? fetch(`${base}/api/public/portfolio/${encodeURIComponent(collection)}`)
          .then((res) => (res.ok ? (res.json() as Promise<{ ok?: boolean; value?: unknown }>) : null))
          .then((body) => {
            if (body?.ok && body.value !== undefined && body.value !== null) {
              portfolioResolved.set(collection, body.value);
              return body.value;
            }
            return null;
          })
          .catch(() => null)
      : Promise.resolve(null);
  portfolioPending.set(collection, pending);
  return pending;
}

/** The Octo copy of a portfolio document once it is read; until then, and if it cannot be read, the fallback. */
export function usePortfolioDoc<T>(collection: string | null, fallback: T): T {
  const [value, setValue] = useState<T>(() =>
    collection && portfolioResolved.has(collection) ? (portfolioResolved.get(collection) as T) : fallback,
  );
  useEffect(() => {
    if (!collection) return;
    if (portfolioResolved.has(collection)) {
      setValue(portfolioResolved.get(collection) as T);
      return;
    }
    let live = true;
    void loadPortfolioDoc(collection).then((doc) => {
      if (live && doc) setValue(doc as T);
    });
    return () => {
      live = false;
    };
  }, [collection]);
  return value;
}

const arrayPending = new Map<string, Promise<unknown[]>>();
const arrayResolved = new Map<string, unknown[]>();

export function loadOctoArray<T>(collectionKey: string): Promise<T[]> {
  const cached = arrayPending.get(collectionKey);
  if (cached) return cached as Promise<T[]>;
  const base = resolvePublicBase();
  const pending: Promise<T[]> =
    base !== null
      ? fetch(`${base}/api/public/doc/${encodeURIComponent(collectionKey)}/array`)
          .then((res) => (res.ok ? (res.json() as Promise<{ ok?: boolean; items?: unknown }>) : null))
          .then((body) => {
            const items = body?.ok && Array.isArray(body.items) ? (body.items as T[]) : [];
            arrayResolved.set(collectionKey, items);
            return items;
          })
          .catch(() => {
            arrayResolved.set(collectionKey, []);
            return [];
          })
      : Promise.resolve([]);
  arrayPending.set(collectionKey, pending);
  return pending;
}

export function useOctoArray<T>(collectionKey: string): { items: T[]; isLoading: boolean } {
  const [state, setState] = useState<{ items: T[]; isLoading: boolean }>(() =>
    arrayResolved.has(collectionKey)
      ? { items: arrayResolved.get(collectionKey) as T[], isLoading: false }
      : { items: [], isLoading: true },
  );

  useEffect(() => {
    if (arrayResolved.has(collectionKey)) {
      setState({ items: arrayResolved.get(collectionKey) as T[], isLoading: false });
      return;
    }
    let live = true;
    setState({ items: [], isLoading: true });
    void loadOctoArray<T>(collectionKey).then((items) => {
      if (live) setState({ items, isLoading: false });
    });
    return () => {
      live = false;
    };
  }, [collectionKey]);

  return state;
}

const objectPending = new Map<string, Promise<unknown | null>>();
const objectResolved = new Map<string, unknown | null>();

export function loadOctoObject<T>(collectionKey: string): Promise<T | null> {
  const cached = objectPending.get(collectionKey);
  if (cached) return cached as Promise<T | null>;
  const base = resolvePublicBase();
  const pending: Promise<T | null> =
    base !== null
      ? fetch(`${base}/api/public/doc/${encodeURIComponent(collectionKey)}/object`)
          .then((res) => (res.ok ? (res.json() as Promise<{ ok?: boolean; item?: unknown }>) : null))
          .then((body) => {
            const raw = body?.ok ? body.item : null;
            const item =
              raw && typeof raw === 'object' && Object.keys(raw as Record<string, unknown>).length > 0
                ? (raw as T)
                : null;
            objectResolved.set(collectionKey, item);
            return item;
          })
          .catch(() => {
            objectResolved.set(collectionKey, null);
            return null;
          })
      : Promise.resolve(null);
  objectPending.set(collectionKey, pending);
  return pending;
}

export function useOctoObject<T>(collectionKey: string | null): { item: T | null; isLoading: boolean } {
  const [state, setState] = useState<{ item: T | null; isLoading: boolean }>(() => {
    if (!collectionKey) return { item: null, isLoading: false };
    return objectResolved.has(collectionKey)
      ? { item: objectResolved.get(collectionKey) as T | null, isLoading: false }
      : { item: null, isLoading: true };
  });

  useEffect(() => {
    if (!collectionKey) {
      setState({ item: null, isLoading: false });
      return;
    }
    if (objectResolved.has(collectionKey)) {
      setState({ item: objectResolved.get(collectionKey) as T | null, isLoading: false });
      return;
    }
    let live = true;
    setState({ item: null, isLoading: true });
    void loadOctoObject<T>(collectionKey).then((item) => {
      if (live) setState({ item, isLoading: false });
    });
    return () => {
      live = false;
    };
  }, [collectionKey]);

  return state;
}

/** A project record stored in Octo (`ete__engineering_projects`). */
export type ProjectRecord = {
  id: number;
  slug?: string;
  title: string;
  tagline: string;
  description: string;
  outcome?: string;
  category?: string;
  status?: string;
  startedAt?: string;
  startedAtSource?: string;
  stats: { label: string; value?: string; color?: string }[];
  tags?: string[];
  tech: string[];
  color: string;
  accentColor: string;
  highlights?: string[];
  links?: { label: string; url: string; color?: string }[];
  [key: string]: unknown;
};

/** The live project list for lab & community pages, read directly from Octo. */
export function useProjectRecords(): ProjectRecord[] {
  return useOctoArray<ProjectRecord>('ete__engineering_projects').items;
}
