import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useOctoArray, useProjectRecords, type ProjectRecord } from '../../lib/portfolioDocs';
import {
  ARCHIVE_LAB_TITLES,
  CLIENT_PRODUCTS_ORDER,
  DEV_TOOLS_ORDER,
  FEATURED_BY_LANE,
  SHOWCASE_LANES,
  SHOWCASE_LANE_META,
  type ShowcaseLane,
} from '../../lib/projectOrder';
import { onUiControl } from '../copilot/uiControl';
import { MoonArrangeBar, MoonCarryOverlay, useMoonCarry } from './MoonArrange';

type Project = ProjectRecord;
type OssContribution = {
  id: string;
  title: string;
  tagline: string;
  description: string;
  upstream: string;
  status: string;
  color: string;
  accentColor: string;
  featured?: boolean;
  highlights: string[];
  links: { label: string; url: string }[];
};
type WorkViewMode = 'gallery' | 'shelf';

const EASE = [0.2, 0.7, 0.1, 1] as const;

const WORK_VIEW_OPTIONS = [
  { id: 'gallery' as const, label: 'Gallery' },
  { id: 'shelf' as const, label: 'Shelf' },
] as const;

const PROJECT_MEDIA: Record<number, string> = {
  16: 'website-copilot',
  7: 'study-os',
  1: 'cortex',
  6: 'fossil',
  2: 'oni-architecture',
  3: 'ekagajpatra',
  5: 'legal-workflow-research',
  8: 'fluffy-v4',
  9: 'eval-lab',
  10: 'project-continuity',
  11: 'inference-recommendation',
  12: 'agent-custom-setup',
  13: 'orbitgraph',
  14: 'voidfeed',
  15: 'precedent',
  17: 'nyc-map-agent',
  18: 'octo',
  19: 'maybe-home',
  20: 'riley',
  21: 'swarm-studio',
  22: 'global-risk-guide',
  23: 'nextto-you',
  24: 'kresilo',
  25: 'pointdesk',
  26: 'agent-stack-train',
  27: 'owlswift-ui',
};

const mediaSrc = (slug: string) => `/lab/projects/${slug}.webp`;

function isExternalUrl(url: string) {
  return /^https?:\/\//.test(url);
}

function getLiveWebLink(project: Project) {
  return (project.links ?? []).find((l) => {
    const u = l.url ?? '';
    return isExternalUrl(u) && !u.includes('github.com') && !u.includes('npmjs.com') && !u.includes('lnkd.in');
  });
}

function getRepoLink(project: Project) {
  return (project.links ?? []).find((l) => (l.url ?? '').includes('github.com'));
}

function getFallbackActionLink(project: Project) {
  return (project.links ?? []).find((l) => l.url && l.url !== '#');
}

function stripTrailingArrow(label: string): string {
  return label.replace(/\s*[\u2197\u2192]\s*$/u, '').trim();
}

function orderByList(items: Project[], titles: readonly string[]): Project[] {
  const rank = (title: string) => {
    const idx = titles.indexOf(title);
    return idx === -1 ? titles.length : idx;
  };
  return [...items]
    .filter((item) => titles.includes(item.title))
    .sort((a, b) => rank(a.title) - rank(b.title));
}

function FeaturedProjectCard({
  project,
  laneLabel,
  compact = false,
  moonCardId,
}: {
  project: Project;
  laneLabel: string;
  compact?: boolean;
  moonCardId?: string;
}) {
  const reduceMotion = useReducedMotion();
  const media = PROJECT_MEDIA[project.id];
  const liveLink = getLiveWebLink(project);
  const repoLink = getRepoLink(project);
  const secondaryLink = !liveLink ? getFallbackActionLink(project) : null;

  return (
    <motion.article
      data-moon-card={moonCardId}
      className="work-featured"
      style={{ '--tile-bg': project.color, '--tile-accent': project.accentColor } as React.CSSProperties}
      initial={reduceMotion ? false : { opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, ease: EASE }}
    >
      <Link to={`/work/${project.slug}`} className="work-featured-media" aria-label={`Explore ${project.title}`}>
        {media ? (
          <img src={mediaSrc(media)} alt={`${project.title} artwork`} loading="eager" decoding="async" />
        ) : (
          <div className="work-featured-poster" aria-hidden="true">
            <span>{project.title.split(' ')[0]}</span>
          </div>
        )}
        <span className="work-featured-badge lab-mono">
          Featured · {laneLabel}
        </span>
      </Link>

      <div className="work-featured-body">
        <h3 className="work-featured-title">
          <Link to={`/work/${project.slug}`}>{project.title}</Link>
        </h3>
        <p className="work-featured-tagline">{project.tagline}</p>
        {!compact ? (
          <p className="work-featured-desc work-featured-desc--tight">{project.description}</p>
        ) : null}

        {!compact && project.stats?.length ? (
          <ul className="work-featured-stats" role="list">
            {project.stats.slice(0, 3).map((stat) => (
              <li key={stat.label} className="lab-mono">
                {stat.label}
              </li>
            ))}
          </ul>
        ) : null}

        <div className="work-featured-actions">
          {liveLink ? (
            <a
              href={liveLink.url}
              target="_blank"
              rel="noopener noreferrer"
              className="work-btn work-btn--primary lab-mono"
            >
              Open Live Site
              <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          ) : secondaryLink && isExternalUrl(secondaryLink.url) ? (
            <a
              href={secondaryLink.url}
              target="_blank"
              rel="noopener noreferrer"
              className="work-btn work-btn--primary lab-mono"
            >
              {stripTrailingArrow(secondaryLink.label)}
              <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          ) : null}
          {repoLink && !compact ? (
            <a
              href={repoLink.url}
              target="_blank"
              rel="noopener noreferrer"
              className="work-btn lab-mono"
            >
              GitHub
              <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          ) : null}
          <Link to={`/work/${project.slug}`} className="work-btn lab-mono">
            Details
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </motion.article>
  );
}

function ProjectCard({
  project,
  index,
  tall = false,
  moonCardId,
}: {
  project: Project;
  index: number;
  tall?: boolean;
  moonCardId?: string;
}) {
  const media = PROJECT_MEDIA[project.id];
  const liveLink = getLiveWebLink(project);
  const repoLink = getRepoLink(project);
  const fallbackExternal = !liveLink && !repoLink
    ? (project.links ?? []).find((l) => isExternalUrl(l.url))
    : null;

  return (
    <article
      data-moon-card={moonCardId}
      className={`work-card${tall ? ' work-card--tall' : ''}`}
      style={{ '--tile-bg': project.color, '--tile-accent': project.accentColor } as React.CSSProperties}
    >
      <Link to={`/work/${project.slug}`} className="work-card-media" aria-label={`View ${project.title}`}>
        {media ? (
          <img src={mediaSrc(media)} alt="" loading="lazy" decoding="async" />
        ) : (
          <div className="work-card-poster" aria-hidden="true">
            <span>{project.title.split(' ')[0]}</span>
          </div>
        )}
        <span className="work-card-index lab-mono">{String(index + 1).padStart(2, '0')}</span>
        {liveLink ? <span className="work-card-pill lab-mono">Live</span> : repoLink ? <span className="work-card-pill work-card-pill--repo lab-mono">Open Source</span> : null}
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
          {repoLink ? (
            <a href={repoLink.url} target="_blank" rel="noopener noreferrer" className="work-card-link">
              GitHub
              <ArrowUpRight size={13} aria-hidden="true" />
            </a>
          ) : null}
          {fallbackExternal ? (
            <a href={fallbackExternal.url} target="_blank" rel="noopener noreferrer" className="work-card-link">
              {stripTrailingArrow(fallbackExternal.label)}
              <ArrowUpRight size={13} aria-hidden="true" />
            </a>
          ) : null}
          <Link to={`/work/${project.slug}`} className="work-card-details">
            Details
            <ArrowRight size={13} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}

function FeaturedOssCard({ item }: { item: OssContribution }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.article
      className="work-featured work-featured--oss"
      style={{ '--tile-bg': item.color, '--tile-accent': item.accentColor } as React.CSSProperties}
      initial={reduceMotion ? false : { opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, ease: EASE }}
    >
      <div className="work-oss-visual" aria-hidden="true">
        <div className="work-oss-ring" />
        <div className="work-oss-ring work-oss-ring--outer" />
        <span className="work-oss-status lab-mono">{item.status}</span>
        <p className="work-oss-repo lab-mono">{item.upstream}</p>
      </div>

      <div className="work-featured-body">
        <h3 className="work-featured-title">{item.title}</h3>
        <p className="work-featured-tagline">{item.tagline}</p>
        <p className="work-featured-desc work-featured-desc--tight">{item.description}</p>

        <ul className="work-featured-stats" role="list">
          {item.highlights.map((point) => (
            <li key={point} className="lab-mono">
              {point}
            </li>
          ))}
        </ul>

        <div className="work-featured-actions">
          {item.links.map((link, idx) => (
            <a
              key={link.url}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className={`work-btn lab-mono${idx === 0 ? ' work-btn--primary' : ''}`}
            >
              {stripTrailingArrow(link.label)}
              <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          ))}
        </div>
      </div>
    </motion.article>
  );
}

function OssCard({ item }: { item: OssContribution }) {
  return (
    <article
      className="work-card work-card--oss"
      style={{ '--tile-bg': item.color, '--tile-accent': item.accentColor } as React.CSSProperties}
    >
      <div className="work-oss-card-top">
        <span className="work-card-pill work-card-pill--oss lab-mono">Upstream · {item.status}</span>
        <span className="work-oss-upstream lab-mono">{item.upstream}</span>
      </div>
      <div className="work-card-body">
        <h3 className="work-card-title">{item.title}</h3>
        <p className="work-card-tagline">{item.tagline}</p>

        <div className="work-card-actions lab-mono">
          {item.links.map((link) => (
            <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer" className="work-card-link work-card-link--live">
              {stripTrailingArrow(link.label)}
              <ArrowUpRight size={13} aria-hidden="true" />
            </a>
          ))}
        </div>
      </div>
    </article>
  );
}

export function LabWork({ mode = 'home' }: { mode?: 'home' | 'page' } = {}) {
  const allProjects = useProjectRecords();
  const { items: openSourceEntries } = useOctoArray<OssContribution>('ete__opensource_contributions');
  const sectionRef = useRef<HTMLElement>(null);
  const [lane, setLane] = useState<ShowcaseLane>('products');
  const [workView, setWorkView] = useState<WorkViewMode>('gallery');
  const [showArchive, setShowArchive] = useState(false);
  const carry = useMoonCarry<WorkViewMode>({
    onApplyView: setWorkView,
    containerRef: sectionRef,
    returnToPageTop: false,
  });

  const isPage = mode === 'page';
  const clientProducts = useMemo(() => orderByList(allProjects, CLIENT_PRODUCTS_ORDER), [allProjects]);
  const devTools = useMemo(() => orderByList(allProjects, DEV_TOOLS_ORDER), [allProjects]);
  const archiveItems = useMemo(() => orderByList(allProjects, ARCHIVE_LAB_TITLES), [allProjects]);

  const counts: Record<ShowcaseLane, number> = {
    products: clientProducts.length,
    devtools: devTools.length,
    opensource: openSourceEntries.length,
  };

  const activeProducts = lane === 'products' ? clientProducts : devTools;
  const featuredTitle = FEATURED_BY_LANE[lane];
  const featuredProject = activeProducts.find((p) => p.title === featuredTitle) ?? activeProducts[0];
  const allRestProjects = activeProducts.filter((p) => p.id !== featuredProject?.id);
  const visibleRestProjects = isPage ? allRestProjects : allRestProjects.slice(0, 3);
  const hiddenCount = allRestProjects.length - visibleRestProjects.length + (lane === 'devtools' ? archiveItems.length : 0);

  const featuredOss = openSourceEntries.find((item) => item.featured) ?? openSourceEntries[0];
  const restOss = openSourceEntries.filter((item) => item.id !== featuredOss?.id);

  const Heading = isPage ? 'h1' : 'h2';

  const handleLaneChange = (next: ShowcaseLane) => {
    setLane(next);
  };

  // Let Moon (voice & chat) switch project categories, toggle archive, or run the moon-swarm arrange view.
  useEffect(() => {
    return onUiControl('work', (action) => {
      if (action.lane) setLane(action.lane);
      if (action.showArchive !== undefined) setShowArchive(action.showArchive);
      if (!isPage && (action.view === 'gallery' || action.view === 'shelf')) {
        window.setTimeout(() => carry.startArrange(action.view as WorkViewMode), action.lane ? 140 : 0);
      }
    });
  }, [isPage, carry]);

  return (
    <section ref={sectionRef} className={`lab-work${isPage ? ' lab-work--page' : ''}`} id="work" aria-labelledby="lab-work-title">
      {!isPage ? (
        <MoonCarryOverlay active={carry.active} workers={carry.workers} ghosts={carry.ghosts} />
      ) : null}
      <div className="work-header">
        <Heading id="lab-work-title" className="story-headline work-headline">
          Real products <em>first</em>. Tools behind them.
        </Heading>
      </div>

      <div className="work-tabs-row">
        <div className="work-tabs" role="tablist" aria-label="Project categories">
          {SHOWCASE_LANES.map((id) => {
            const meta = SHOWCASE_LANE_META[id];
            const active = lane === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                className="work-tab lab-mono"
                onClick={() => handleLaneChange(id)}
              >
                <span>{meta.label}</span>
                <span className="work-tab-count">{counts[id]}</span>
              </button>
            );
          })}
        </div>

        {!isPage && lane !== 'opensource' ? (
          <MoonArrangeBar
            options={WORK_VIEW_OPTIONS}
            value={workView}
            onChange={carry.startArrange}
            isRunning={carry.isRunning}
            label="Arrange featured work"
          />
        ) : null}
      </div>

      {lane !== 'opensource' ? (
        <div className="work-panel" role="tabpanel" aria-label={SHOWCASE_LANE_META[lane].label}>
          {!isPage ? (
            <div className="work-stage-wrap">
              {workView === 'shelf' ? (
                <div className="work-shelf-grid">
                  {featuredProject ? (
                    <FeaturedProjectCard
                      project={featuredProject}
                      laneLabel={SHOWCASE_LANE_META[lane].shortLabel}
                      compact
                      moonCardId={`work-${featuredProject.id}`}
                    />
                  ) : null}
                  {visibleRestProjects.map((project, index) => (
                    <ProjectCard
                      key={project.id}
                      project={project}
                      index={index + 2}
                      moonCardId={`work-${project.id}`}
                    />
                  ))}
                </div>
              ) : (
                <>
                  {featuredProject ? (
                    <FeaturedProjectCard
                      project={featuredProject}
                      laneLabel={SHOWCASE_LANE_META[lane].shortLabel}
                      compact
                      moonCardId={`work-${featuredProject.id}`}
                    />
                  ) : null}
                  <div className="work-aesthetic-trio">
                    {visibleRestProjects.map((project, index) => (
                      <ProjectCard
                        key={project.id}
                        project={project}
                        index={index + 2}
                        tall={index === 0}
                        moonCardId={`work-${project.id}`}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
          ) : (
            <>
              {featuredProject ? (
                <FeaturedProjectCard
                  key={featuredProject.id}
                  project={featuredProject}
                  laneLabel={SHOWCASE_LANE_META[lane].shortLabel}
                />
              ) : null}
              <div className="work-curated-grid">
                {visibleRestProjects.map((project, index) => (
                  <ProjectCard key={project.id} project={project} index={index + 2} />
                ))}
              </div>
            </>
          )}

          {!isPage ? (
            <div className="work-view-all-wrap">
              <Link to="/work" className="work-view-all lab-mono">
                <span>
                  Explore all projects &amp; tools{hiddenCount > 0 ? ` (+${hiddenCount} more)` : ''}
                </span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          ) : null}

          {isPage && lane === 'devtools' && archiveItems.length > 0 ? (
            <div className="work-archive">
              <button
                type="button"
                className="work-archive-toggle lab-mono"
                aria-expanded={showArchive}
                onClick={() => setShowArchive((prev) => !prev)}
              >
                <span>
                  {showArchive ? 'Hide' : 'More'} research &amp; experiments ({archiveItems.length})
                </span>
                <span aria-hidden="true">{showArchive ? '↑' : '↓'}</span>
              </button>
              {showArchive ? (
                <div className="work-curated-grid work-archive-grid">
                  {archiveItems.map((project, index) => (
                    <ProjectCard key={project.id} project={project} index={index + 1} />
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : (
        <div className="work-panel" role="tabpanel" aria-label="Open-Source Contributions">
          {featuredOss ? <FeaturedOssCard item={featuredOss} /> : null}
          <div className="work-curated-grid work-oss-grid">
            {restOss.map((item) => (
              <OssCard key={item.id} item={item} />
            ))}
          </div>
          {!isPage ? (
            <div className="work-view-all-wrap">
              <Link to="/work" className="work-view-all lab-mono">
                <span>Explore all projects &amp; tools</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          ) : null}
          <p className="work-oss-footnote lab-mono">
            Upstream forks are always credited to their original authors and never presented as Design Bakery products.
          </p>
        </div>
      )}
    </section>
  );
}
