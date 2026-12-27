import { useOctoArray } from '../../lib/portfolioDocs';
import { firstJournalPhoto } from '../../lib/journalBody';
import type { ProjectPost } from '../../lib/projectPosts';

export type CommunityRelationship = 'partner' | 'hackathon' | 'community';
export type LogoTreatment = 'mono' | 'invert' | 'badge';

export type CommunityRecord = {
  slug: string;
  name: string;
  relationship: CommunityRelationship;
  relationshipLabel: string;
  shortLine: string;
  summary: string;
  location: string;
  website: string;
  linkedProjects: string[];
  matchSlugs: string[];
  matchKeywords?: string[];
  monogram: string;
  logoSrc?: string;
  logoTreatment?: LogoTreatment;
  logoIsWordmark?: boolean;
};

export const RELATIONSHIP_META: Record<'all' | CommunityRelationship, { label: string }> = {
  all: { label: 'All' },
  partner: { label: 'Partners' },
  hackathon: { label: 'Collaborations & Builds' },
  community: { label: 'Communities' },
};

/** Live organizations & communities stored in Design Bakery's Octo workspace (`ete__communities`). */
export function useCommunities(): { communities: CommunityRecord[]; isLoading: boolean } {
  const { items, isLoading } = useOctoArray<CommunityRecord>('ete__communities');
  return { communities: items, isLoading };
}

export function findCommunityBySlug(
  communities: CommunityRecord[],
  slug: string | undefined,
): CommunityRecord | undefined {
  if (!slug) return undefined;
  const key = slug.toLowerCase();
  return communities.find(
    (record) =>
      record.slug.toLowerCase() === key ||
      record.name.toLowerCase() === key ||
      record.matchSlugs.some((alias) => alias.toLowerCase() === key),
  );
}

export function findCommunityForMention(
  communities: CommunityRecord[],
  mention: { slug?: string; name?: string; kind?: string },
): CommunityRecord | undefined {
  if (mention.kind && mention.kind !== 'partner') return undefined;
  const mSlug = mention.slug?.toLowerCase();
  const mName = mention.name?.toLowerCase();
  return communities.find((record) => {
    const rSlug = record.slug.toLowerCase();
    const rName = record.name.toLowerCase();
    if (mSlug && (rSlug === mSlug || record.matchSlugs.some((a) => a.toLowerCase() === mSlug))) {
      return true;
    }
    if (mName && (rName === mName || record.matchSlugs.some((a) => a.toLowerCase() === mName))) {
      return true;
    }
    return false;
  });
}

export function postsForCommunity(
  posts: ProjectPost[],
  community: Pick<CommunityRecord, 'matchSlugs' | 'matchKeywords'>,
): ProjectPost[] {
  const slugSet = new Set(community.matchSlugs.map((s) => s.toLowerCase()));
  const keywords = (community.matchKeywords ?? []).map((k) => k.toLowerCase());

  return posts
    .filter((post) => {
      const mentioned = (post.mentions ?? []).some(
        (m) =>
          m.kind === 'partner' &&
          ((m.slug && slugSet.has(m.slug.toLowerCase())) || slugSet.has(m.name.toLowerCase())),
      );
      if (mentioned) return true;
      if (keywords.length > 0) {
        const hay = `${post.title} ${post.summary}`.toLowerCase();
        return keywords.some((kw) => hay.includes(kw));
      }
      return false;
    })
    .sort((a, b) => (Date.parse(b.date ?? '') || 0) - (Date.parse(a.date ?? '') || 0));
}

export function heroPhotoForCommunity(posts: ProjectPost[], community: CommunityRecord): string | null {
  const matched = postsForCommunity(posts, community);
  for (const post of matched) {
    const img = post.imageUrl || firstJournalPhoto(post.body)?.url;
    if (img) return img;
  }
  if (community.linkedProjects.length > 0) {
    return `/lab/projects/${community.linkedProjects[0]}.webp`;
  }
  return null;
}
