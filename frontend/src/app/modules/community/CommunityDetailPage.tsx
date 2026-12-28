import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { PageSeo } from '@/seo/PageSeo';
import { SITE_NAME } from '@/seo/siteSeoDefaults';
import { useProjectPosts } from '../../lib/projectPosts';
import { useProjectRecords } from '../../lib/portfolioDocs';
import { firstJournalPhoto } from '../../lib/journalBody';
import { projectPostHref, isExternalHref } from '../../lib/latestFeed';
import { NotFoundPage } from '../../components/NotFoundPage';
import { LabFooter } from '../lab/LabFooter';
import { OrgLogo } from './OrgLogo';
import { useCommunities, findCommunityBySlug, heroPhotoForCommunity, postsForCommunity, type CommunityRecord } from './communityData';
import '../lab/lab.css';
import '../lab/story.css';
import '../lab/latest.css';
import './community.css';

function formatPostDate(date: string | null): string {
  if (!date) return '';
  const parsed = Date.parse(date);
  if (Number.isNaN(parsed)) return '';
  return new Date(parsed).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

/** /community/:slug: dedicated story page for one organization, with official logo, linked projects, and real event photos. */
export function CommunityDetailPage() {
  const { slug } = useParams();
  const { posts, isLoading } = useProjectPosts();
  const { communities, isLoading: communitiesLoading } = useCommunities();
  const allProjects = useProjectRecords();

  const community = useMemo<CommunityRecord | undefined>(() => {
    const curated = findCommunityBySlug(communities, slug);
    if (curated) return curated;
    if (!slug) return undefined;

    for (const post of posts) {
      const match = (post.mentions ?? []).find((m) => m.kind === 'partner' && m.slug?.toLowerCase() === slug.toLowerCase());
      if (match) {
        return {
          slug: slug.toLowerCase(),
          name: match.name,
          relationship: 'community',
          relationshipLabel: 'Community & Events',
          shortLine: 'Events, demos & stories',
          summary: `Rooms, workshops, and stories connected with ${match.name}.`,
          location: 'New York, NY',
          website: match.url || '',
          linkedProjects: [],
          matchSlugs: [slug.toLowerCase()],
          monogram: match.name.slice(0, 2).toUpperCase(),
        };
      }
    }
    return undefined;
  }, [slug, posts, communities]);

  if (!community) {
    return isLoading || communitiesLoading ? (
      <div className="lab-root community-page">
        <main className="community-shell">
          <p className="community-empty lab-mono">Loading…</p>
        </main>
      </div>
    ) : (
      <NotFoundPage />
    );
  }

  const matchedPosts = postsForCommunity(posts, community);
  const linkedProjects = allProjects.filter((p) => p.slug && community.linkedProjects.includes(p.slug));
  const leadPhoto = heroPhotoForCommunity(posts, community);

  return (
    <div className="lab-root community-page">
      <PageSeo
        title={`${community.name} · Community | ${SITE_NAME}`}
        description={community.summary}
        canonicalPath={`/community/${community.slug}`}
      />
      <main className="community-shell">
        <Link to="/community" className="community-back lab-mono">
          <ArrowLeft size={14} aria-hidden="true" />
          All organizations
        </Link>

        <header className={`community-detail-hero${leadPhoto ? '' : ' community-detail-hero--single'}`}>
          <div>
            {community.website ? (
              <a
                href={community.website}
                target="_blank"
                rel="noopener noreferrer"
                className="community-detail-title-link"
                aria-label={`Visit ${community.name}`}
              >
                <OrgLogo
                  slug={community.slug}
                  name={community.name}
                  monogram={community.monogram}
                  logoSrc={community.logoSrc}
                  logoTreatment={community.logoTreatment}
                  size="lg"
                  showWordmark={false}
                />
                <h1 className="community-detail-title">{community.name}</h1>
                <ArrowUpRight className="community-detail-title-arrow" size={26} aria-hidden="true" />
              </a>
            ) : (
              <div className="community-detail-title-row">
                <OrgLogo
                  slug={community.slug}
                  name={community.name}
                  monogram={community.monogram}
                  logoSrc={community.logoSrc}
                  logoTreatment={community.logoTreatment}
                  size="lg"
                  showWordmark={false}
                />
                <h1 className="community-detail-title">{community.name}</h1>
              </div>
            )}
            <p className="community-detail-summary">{community.summary}</p>
            {community.location ? (
              <div className="community-detail-inline lab-mono">
                <span>{community.location}</span>
              </div>
            ) : null}
          </div>

          {leadPhoto ? (
            <figure className="community-detail-photo">
              <img src={leadPhoto} alt={`${community.name} event`} loading="eager" decoding="async" />
            </figure>
          ) : null}
        </header>

        {linkedProjects.length > 0 ? (
          <section className="community-detail-section" aria-labelledby="linked-projects-heading">
            <h2 id="linked-projects-heading">Projects built or inspired together</h2>
            <div className="community-projects-grid">
              {linkedProjects.map((project) => {
                const liveLink = (project.links ?? []).find(
                  (l) => /^https?:\/\//.test(l.url) && !l.url.includes('github.com'),
                );
                return (
                  <article
                    key={project.id}
                    className="work-card"
                    style={{ '--tile-bg': project.color, '--tile-accent': project.accentColor } as React.CSSProperties}
                  >
                    <Link to={`/work/${project.slug}`} className="work-card-media">
                      <img src={`/lab/projects/${project.slug}.webp`} alt="" loading="lazy" decoding="async" />
                      {liveLink ? <span className="work-card-pill lab-mono">Live</span> : null}
                    </Link>
                    <div className="work-card-body">
                      <h3 className="work-card-title">
                        <Link to={`/work/${project.slug}`}>{project.title}</Link>
                      </h3>
                      <p className="work-card-tagline">{project.tagline}</p>
                      <div className="work-card-actions lab-mono">
                        {liveLink ? (
                          <a href={liveLink.url} target="_blank" rel="noopener noreferrer" className="work-card-link work-card-link--live">
                            Live
                            <ArrowUpRight size={13} aria-hidden="true" />
                          </a>
                        ) : null}
                        <Link to={`/work/${project.slug}`} className="work-card-details">
                          View project
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ) : null}

        <section className="community-detail-section" aria-labelledby="org-stories-heading">
          <h2 id="org-stories-heading">Events, demos &amp; stories</h2>

          {matchedPosts.length > 0 ? (
            <div className="pulse-grid">
              {matchedPosts.map((post) => {
                const href = projectPostHref(post);
                const photo = post.imageUrl || firstJournalPhoto(post.body)?.url || null;
                const external = Boolean(href && isExternalHref(href));
                const dateText = formatPostDate(post.date);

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
                          <span>{community.name}</span>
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
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="community-empty">
              {isLoading ? 'Loading…' : `No archived stories match ${community.name} yet.`}
            </p>
          )}
        </section>

        <footer className="pulse-community">
          <div className="pulse-connect">
            <div>
              <p className="pulse-connect-copy">Building with {community.name} or another organization?</p>
            </div>
            <div className="pulse-connect-actions lab-mono">
              <a href="mailto:contact@design-bakery.com" className="pulse-connect-btn pulse-connect-btn--primary">
                contact@design-bakery.com
              </a>
              <Link to="/community" className="pulse-connect-btn">
                All organizations
              </Link>
            </div>
          </div>
        </footer>
      </main>
      <LabFooter />
    </div>
  );
}
