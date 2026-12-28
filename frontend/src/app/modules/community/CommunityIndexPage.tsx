import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageSeo } from '@/seo/PageSeo';
import { COMMUNITY_PAGE_SEO } from '@/seo/pageSeoConfig';
import { useProjectPosts } from '../../lib/projectPosts';
import { firstJournalPhoto } from '../../lib/journalBody';
import { isExternalHref, projectPostHref, sectionOf, type PostSection } from '../../lib/latestFeed';
import { LabFooter } from '../lab/LabFooter';
import { OrgLogo } from './OrgLogo';
import { useCommunities, findCommunityForMention } from './communityData';
import '../lab/lab.css';
import '../lab/story.css';
import '../lab/latest.css';
import './community.css';

type FeedFilter = 'all' | PostSection;

const FEED_TABS: { id: FeedFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'events', label: 'Events' },
  { id: 'releases', label: 'Releases' },
  { id: 'news', label: 'News' },
];

const INITIAL_FEED_LIMIT = 9;
const FEED_STEP = 9;

function formatPostDate(date: string | null): string {
  if (!date) return '';
  const parsed = Date.parse(date);
  if (Number.isNaN(parsed)) return '';
  return new Date(parsed).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

/** /community: official clickable organization logos up top, real events and community stories below. */
export function CommunityIndexPage() {
  const { posts, isLoading } = useProjectPosts();
  const { communities } = useCommunities();
  const [filter, setFilter] = useState<FeedFilter>('all');
  const [limit, setLimit] = useState(INITIAL_FEED_LIMIT);

  const counts = useMemo(() => {
    const map: Record<FeedFilter, number> = { all: posts.length, events: 0, releases: 0, news: 0 };
    for (const p of posts) {
      map[sectionOf(p.kind)] += 1;
    }
    return map;
  }, [posts]);

  const filteredPosts = useMemo(
    () => (filter === 'all' ? posts : posts.filter((p) => sectionOf(p.kind) === filter)),
    [posts, filter],
  );

  const shownPosts = filteredPosts.slice(0, limit);
  const remaining = Math.max(0, filteredPosts.length - shownPosts.length);

  const handleFilterChange = (next: FeedFilter) => {
    setFilter(next);
    setLimit(INITIAL_FEED_LIMIT);
  };

  return (
    <div className="lab-root community-page">
      <PageSeo {...COMMUNITY_PAGE_SEO} />
      <main className="community-shell">
        <header className="community-head">
          <h1 className="story-headline community-headline">
            Organizations &amp; <em>community</em>.
          </h1>
        </header>

        <section aria-label="Organization logos">
          <div className="logo-wall logo-wall--hub">
            {communities.map((org) => (
              <Link
                key={org.slug}
                to={`/community/${org.slug}`}
                className="logo-wall-tile"
                title={`View work and events with ${org.name}`}
              >
                <OrgLogo
                  slug={org.slug}
                  name={org.name}
                  monogram={org.monogram}
                  logoSrc={org.logoSrc}
                  logoTreatment={org.logoTreatment}
                  logoIsWordmark={org.logoIsWordmark}
                  size="sm"
                  eager
                />
              </Link>
            ))}
          </div>
        </section>

        <section className="community-feed-section" aria-labelledby="community-feed-heading">
          <div className="community-feed-head">
            <h2 id="community-feed-heading" className="community-feed-title">
              Recent rooms &amp; events
            </h2>
            <div className="community-feed-tabs" role="tablist" aria-label="Filter community stories">
              {FEED_TABS.map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className="work-tab lab-mono"
                    onClick={() => handleFilterChange(tab.id)}
                  >
                    <span>{tab.label}</span>
                    <span className="work-tab-count">{counts[tab.id]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {isLoading ? (
            <p className="community-empty lab-mono">Loading…</p>
          ) : shownPosts.length === 0 ? (
            <p className="community-empty">No stories match this filter yet.</p>
          ) : (
            <div className="pulse-grid">
              {shownPosts.map((post) => {
                const href = projectPostHref(post);
                const photo = post.imageUrl || firstJournalPhoto(post.body)?.url || null;
                const external = Boolean(href && isExternalHref(href));
                const dateText = formatPostDate(post.date);
                const partnerMentions = (post.mentions ?? [])
                  .filter((m) => m?.name && m.kind === 'partner')
                  .slice(0, 2);

                const MediaWrapper = ({ children }: { children: React.ReactNode }) =>
                  !href ? (
                    <div className="pulse-card-media">{children}</div>
                  ) : external ? (
                    <a href={href} target="_blank" rel="noopener noreferrer" className="pulse-card-media">
                      {children}
                    </a>
                  ) : (
                    <Link to={href} className="pulse-card-media">
                      {children}
                    </Link>
                  );

                return (
                  <article key={`${post.project}-${post.id}`} className="pulse-card">
                    <MediaWrapper>
                      {photo ? (
                        <img src={photo} alt="" loading="lazy" decoding="async" />
                      ) : (
                        <div className="pulse-poster" aria-hidden="true">
                          <span>{post.type}</span>
                        </div>
                      )}
                      <span className="pulse-badge lab-mono">{post.type}</span>
                    </MediaWrapper>
                    <div className="pulse-card-body">
                      {dateText ? <p className="pulse-meta lab-mono">{dateText}</p> : null}
                      <h3 className="pulse-card-title">
                        {!href ? (
                          post.title
                        ) : external ? (
                          <a href={href} target="_blank" rel="noopener noreferrer" className="pulse-title-link">
                            {post.title}
                          </a>
                        ) : (
                          <Link to={href} className="pulse-title-link">
                            {post.title}
                          </Link>
                        )}
                      </h3>
                      {partnerMentions.length > 0 ? (
                        <div className="community-post-orgs">
                          {partnerMentions.map((org) => {
                            const curated = findCommunityForMention(communities, org);
                            if (curated) {
                              return (
                                <Link
                                  key={`${post.id}-${curated.slug}`}
                                  to={`/community/${curated.slug}`}
                                  className="community-post-org lab-mono"
                                >
                                  {org.name}
                                </Link>
                              );
                            }
                            return (
                              <span key={`${post.id}-${org.name}`} className="community-post-org lab-mono">
                                {org.name}
                              </span>
                            );
                          })}
                        </div>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {remaining > 0 ? (
            <div className="community-load-wrap">
              <button
                type="button"
                className="community-load-btn lab-mono"
                onClick={() => setLimit((prev) => prev + FEED_STEP)}
              >
                Load older events (+{remaining})
              </button>
            </div>
          ) : null}
        </section>
      </main>
      <LabFooter />
    </div>
  );
}
