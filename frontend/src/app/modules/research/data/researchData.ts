import { useOctoArray, useOctoObject } from '@/lib/portfolioDocs';

export type ResearchStatus = 'approved' | 'pending';

export interface ResearchPaperSummary {
  id: string;
  title: string;
  authors: string[];
  submitted: string;
  status: ResearchStatus;
  tags: string[];
  abstract: string;
  result?: string;
  bibtex?: string;
}

export interface ResearchPaper extends ResearchPaperSummary {
  content: string;
}

export interface ResearchSourceSummary {
  id: string;
  title: string;
  kind: 'landscape-note' | 'survey';
  compiled: string;
  summary: string;
}

export interface ResearchSource extends ResearchSourceSummary {
  content: string;
}

/** Live research papers index from Design Bakery's Octo workspace (`research_papers`). */
export function useResearchPapers(): { papers: ResearchPaperSummary[]; isLoading: boolean } {
  const { items, isLoading } = useOctoArray<ResearchPaperSummary>('research_papers');
  return { papers: items, isLoading };
}

/** One research paper (with full markdown body) from Octo (`research_paper__<id>`). */
export function useResearchPaper(id: string | undefined): { paper: ResearchPaper | null; isLoading: boolean } {
  const { item, isLoading } = useOctoObject<ResearchPaper>(id ? `research_paper__${id}` : null);
  return { paper: item, isLoading };
}

/** Live supporting sources index from Octo (`research_sources`). */
export function useResearchSources(): { sources: ResearchSourceSummary[]; isLoading: boolean } {
  const { items, isLoading } = useOctoArray<ResearchSourceSummary>('research_sources');
  return { sources: items, isLoading };
}

/** One supporting source (with full markdown body) from Octo (`research_source__<id>`). */
export function useResearchSource(id: string | undefined): { source: ResearchSource | null; isLoading: boolean } {
  const { item, isLoading } = useOctoObject<ResearchSource>(id ? `research_source__${id}` : null);
  return { source: item, isLoading };
}
