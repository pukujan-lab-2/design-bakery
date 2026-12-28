import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { useBlogCategories, useBlogData } from '@/modules/blog/data/blogData';
import { resolveBlogCategoryId } from '@/modules/blog/lib/blogCategoryNav';
import { usePortfolio } from '@/portfolios/PortfolioContext';
import { firstJournalPhoto } from '../../lib/journalBody';
import { useProjectPosts } from '../../lib/projectPosts';
import { blogToFeedItem, projectPostToFeedItem, sectionOf, type FeedItem } from '../../lib/latestFeed';
import { useCommunities, findCommunityForMention, type CommunityRecord } from '../community/communityData';
import { onUiControl } from '../copilot/uiControl';
import './latest.css';
import '../community/community.css';

type PulseTopicId = 'pulse' | 'events' | 'writing' | 'releases' | 'news';

const WRITING_COVERS = [
  '/lab/writing/writing-01.jpg',
  '/lab/writing/writing-02.jpg',
  '/lab/writing/writing-03.jpg',
  '/lab/writing/writing-04.jpg',
  '/lab/writing/writing-05.jpg',
  '/lab/writing/writing-06.jpg',
  '/lab/writing/writing-07.jpg',
  '/lab/writing/writing-08.jpg',
] as const;

const COLLAGE_LIMIT = 6;

function formatItemDate(at: number): string {
  if (!at) return '';
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

function PulseCardLink({ item, className, children }: { item: FeedItem; className: string; children: React.ReactNode }) {
  if (!item.href) return <div className={className}>{children}</div>;
  if (item.external) {
    return (
      <a className={className} href={item.href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    );
  }
  return (
    <Link className={className} to={item.href}>
      {children}
    </Link>
  );
}

function MentionPills({
  mentions,
  communities,
  limit = 2,
}: {
  mentions?: FeedItem['mentions'];
  communities: CommunityRecord[];
  limit?: number;
}) {
  // Show only organizations and business entities on the homepage (never individual people).
  const list = (mentions ?? [])
    .filter((m) => m?.name && m.kind === 'partner')
    .slice(0, limit);
  if (!list.length) return null;
  return (
    <div className="ember-mentions">
      {list.map((org) => {
        const curated = findCommunityForMention(communities, org);
        if (curated) {
          return (
            <Link key={`${org.name}-${curated.slug}`} to={`/community/${curated.slug}`} className="ember-mention">
              {org.name}
            </Link>
          );
        }
        return org.url ? (
          <a
            key={`${org.name}-${org.url}`}
            href={org.url}
            target="_blank"
            rel="noopener noreferrer"
            className="ember-mention"
          >
            {org.name}
          </a>
        ) : (
          <span key={org.name} className="ember-mention">
            {org.name}
          </span>
        );
      })}
    </div>
  );
}

function EmberPhotoCard({
  item,
  communities,
  variant = 'standard',
  mentionLimit = 2,
}: {
  item: FeedItem;
  communities: CommunityRecord[];
  variant?: 'lead' | 'tall' | 'offset' | 'standard';
  mentionLimit?: number;
}) {
  const dateLabel = formatItemDate(item.at);
  const cls = [
    'ember-card',
    variant === 'lead' ? 'ember-card--lead' : '',
    variant === 'tall' ? 'ember-card--tall' : '',
    variant === 'offset' ? 'ember-card--offset' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <article className={cls}>
      <PulseCardLink item={item} className="ember-card-hit">
        {item.imageUrl ? (
          <img className="ember-card-img" src={item.imageUrl} alt="" loading="lazy" decoding="async" />
        ) : (
          <div className="ember-card-poster" aria-hidden="true">
            <span>{item.tag}</span>
          </div>
        )}
        <span className="ember-card-scrim" aria-hidden="true" />
      </PulseCardLink>

      <div className="ember-card-top">
        <span className="ember-tag">{item.type}</span>
        {dateLabel ? <span className="ember-date">{dateLabel}</span> : null}
      </div>

      <div className="ember-card-overlay">
        <h3 className={`ember-card-title${variant === 'lead' ? ' ember-card-title--lead' : ''}`}>
          <PulseCardLink item={item} className="ember-title-link">
            {item.title}
          </PulseCardLink>
        </h3>
        <MentionPills mentions={item.mentions} communities={communities} limit={mentionLimit} />
      </div>
    </article>
  );
}

/**
 * Warm dark ember chapter on the homepage: sticky editorial intro + hairline filters on the left,
 * staggered full-bleed dark photo frames on the right, keeping events and community stories moody
 * and cohesive with Design Bakery's dark identity.
 */
export function LabLatest() {
  const { blogs } = useBlogData();
  const categories = useBlogCategories();
  const { posts } = useProjectPosts();
  const { communities } = useCommunities();
  const { pathTo } = usePortfolio();
  const [topic, setTopic] = useState<PulseTopicId>('pulse');

  useEffect(() => {
    return onUiControl('home_pulse', (action) => {
      if (action.topic) setTopic(action.topic);
    });
  }, []);

  const buckets = useMemo(() => {
    const label = (category: string | undefined) => {
      const id = resolveBlogCategoryId(category ?? '', categories);
      return categories.find((c) => c.id === id)?.label ?? 'Writing';
    };
    const byNewest = (a: FeedItem, b: FeedItem) => b.at - a.at;

    const writingAll = blogs
      .map((blog) => blogToFeedItem(blog, label, (id) => pathTo(`/blogs/${id}`)))
      .sort(byNewest)
      .map((item, index) => ({
        ...item,
        imageUrl: item.imageUrl || WRITING_COVERS[index % WRITING_COVERS.length],
      }));

    const journalItems = (target: 'events' | 'releases' | 'news') =>
      posts
        .filter((post) => sectionOf(post.kind) === target)
        .map((post) => {
          const item = projectPostToFeedItem(post);
          return {
            ...item,
            imageUrl: item.imageUrl || firstJournalPhoto(post.body)?.url || null,
          };
        })
        .sort(byNewest);

    const eventsAll = journalItems('events');
    const releasesAll = journalItems('releases');
    const newsAll = journalItems('news');

    const pulseMix: FeedItem[] = [];
    const pushUnique = (item: FeedItem | undefined) => {
      if (item && !pulseMix.some((x) => x.key === item.key)) pulseMix.push(item);
    };
    pushUnique(eventsAll[0]);
    pushUnique(eventsAll[1]);
    pushUnique(writingAll[0]);
    pushUnique(eventsAll[2]);
    pushUnique(releasesAll[0]);
    pushUnique(newsAll[0]);
    for (const extra of [...eventsAll, ...writingAll, ...releasesAll, ...newsAll]) {
      if (pulseMix.length >= COLLAGE_LIMIT) break;
      pushUnique(extra);
    }

    const totalPulse = eventsAll.length + writingAll.length + releasesAll.length + newsAll.length;
    return [
      { id: 'pulse' as PulseTopicId, label: 'All', total: totalPulse, items: pulseMix.slice(0, COLLAGE_LIMIT) },
      { id: 'events' as PulseTopicId, label: 'Events', total: eventsAll.length, items: eventsAll.slice(0, COLLAGE_LIMIT) },
      { id: 'writing' as PulseTopicId, label: 'Writing', total: writingAll.length, items: writingAll.slice(0, COLLAGE_LIMIT) },
      { id: 'releases' as PulseTopicId, label: 'Releases', total: releasesAll.length, items: releasesAll.slice(0, COLLAGE_LIMIT) },
      { id: 'news' as PulseTopicId, label: 'News', total: newsAll.length, items: newsAll.slice(0, COLLAGE_LIMIT) },
    ].filter((b) => b.id === 'pulse' || b.items.length > 0);
  }, [blogs, categories, posts, pathTo]);

  const activeBucket = buckets.find((b) => b.id === topic) ?? buckets[0];
  if (!activeBucket || !activeBucket.items.length) return null;

  const [leadItem, ...collageItems] = activeBucket.items;

  return (
    <section className="latest pulse-section pulse-section--ember" id="latest" aria-labelledby="latest-title">
      <div className="pulse-spread">
        <aside className="pulse-sticky">
          <h2 id="latest-title" className="ember-headline">
            Events, writing, and the <em>rooms</em> we&apos;re in.
          </h2>
          <p className="ember-subcopy">
            Builder rooms, live demos, essays, and partner moments around New York and online.
          </p>

          <div className="ember-topics" role="tablist" aria-label="Studio pulse categories">
            {buckets.map((b) => {
              const selected = b.id === activeBucket.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  className="ember-topic-btn"
                  onClick={() => setTopic(b.id)}
                >
                  <span>{b.label}</span>
                  <span className="ember-topic-count">{b.total}</span>
                </button>
              );
            })}
          </div>

          <nav className="ember-links" aria-label="Explore more">
            <Link to="/journal" className="ember-link-primary">
              Full Journal
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <Link to="/blogs" className="ember-link-text">
              All Writing
              <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
            <Link to="/community" className="ember-link-text">
              Organizations
              <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </nav>
        </aside>

        <div className="pulse-collage" role="tabpanel" aria-label={activeBucket.label}>
          {leadItem ? <EmberPhotoCard item={leadItem} communities={communities} variant="lead" mentionLimit={3} /> : null}

          <div className="ember-masonry">
            {collageItems.map((item, idx) => (
              <EmberPhotoCard
                key={item.key}
                item={item}
                communities={communities}
                variant={idx === 0 ? 'tall' : idx % 2 === 1 ? 'offset' : 'standard'}
                mentionLimit={2}
              />
            ))}
          </div>
        </div>
      </div>

      <footer className="pulse-connect">
        <div>
          <p className="pulse-connect-copy">
            Want to collaborate on a product, host an event, or say hi?
          </p>
        </div>
        <div className="pulse-connect-actions lab-mono">
          <a href="mailto:contact@design-bakery.com" className="pulse-connect-btn pulse-connect-btn--primary">
            contact@design-bakery.com
          </a>
          <Link to="/contact" className="pulse-connect-btn">
            Start a conversation
          </Link>
        </div>
      </footer>
    </section>
  );
}
