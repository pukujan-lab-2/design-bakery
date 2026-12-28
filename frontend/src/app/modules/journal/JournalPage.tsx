import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PageSeo } from '@/seo/PageSeo';
import { JOURNAL_PAGE_SEO } from '@/seo/pageSeoConfig';
import { useProjectPosts } from '@/lib/projectPosts';
import { projectPostHref, sectionOf, type PostSection, type ProjectPost } from '@/lib/latestFeed';
import { firstJournalPhoto } from '@/lib/journalBody';
import { onUiControl } from '@/modules/copilot/uiControl';
import { MoonArrangeBar, MoonCarryOverlay, useMoonCarry } from '@/modules/lab/MoonArrange';
import { ScrollMoodBackdrop, useScrollMood, type PageMood } from '@/modules/lab/useScrollMood';
import { PostLink } from './JournalRow';
import { JournalCalendarDeck } from './JournalCalendarDeck';
import '@/modules/lab/lab.css';
import './journal.css';

const JOURNAL_TABS: { id: PostSection; label: string }[] = [
  { id: 'events', label: 'Events' },
  { id: 'news', label: 'News' },
  { id: 'releases', label: 'Releases' },
];

type JournalViewMode = 'collage' | 'shelf' | 'ledger';

const JOURNAL_VIEW_OPTIONS = [
  { id: 'collage' as const, label: 'Collage' },
  { id: 'shelf' as const, label: 'Shelf' },
  { id: 'ledger' as const, label: 'Ledger' },
] as const;

const DEFAULT_VIEW_BY_TAB: Record<PostSection, JournalViewMode> = {
  events: 'collage',
  releases: 'shelf',
  news: 'ledger',
};

const MOOD_BY_TAB: Record<PostSection, PageMood> = {
  events: 'slate',
  releases: 'midnight',
  news: 'ember',
};

const INITIAL_LIMIT = 9;
const LOAD_STEP = 12;

const parseTab = (value: string | null): PostSection | null => {
  if (value === 'articles') return 'releases';
  return JOURNAL_TABS.find((tab) => tab.id === value)?.id ?? null;
};

const JOURNAL_COVER = '/lab/journal-cover.webp';
const TILES = ['journal-tile-a', 'journal-tile-b', 'journal-tile-c', 'journal-tile-d'];

function cardDate(post: ProjectPost): string {
  if (!post.date) return '';
  const at = new Date(`${post.date}T00:00:00Z`);
  if (Number.isNaN(at.getTime())) return '';
  if (post.datePrecision === 'year') return String(at.getUTCFullYear());
  if (post.datePrecision === 'month') return at.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return at.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

function monthKeyOf(post: ProjectPost): string {
  if (!post.date || post.date.length < 7) return '';
  return post.date.slice(0, 7);
}

function JournalLeadSpread({ post }: { post: ProjectPost }) {
  const href = projectPostHref(post);
  const image = post.imageUrl || firstJournalPhoto(post.body)?.url || JOURNAL_COVER;
  const title = post.title.replace(/\*([^*]+)\*/g, '$1');
  const dateText = cardDate(post);

  const media = (
    <span className="journal-lead-media">
      <img
        src={image}
        alt=""
        loading="eager"
        decoding="async"
        onError={(event) => {
          if (event.currentTarget.getAttribute('src') !== JOURNAL_COVER) {
            event.currentTarget.src = JOURNAL_COVER;
          }
        }}
      />
    </span>
  );

  return (
    <article
      data-moon-card={`journal-${post.project}-${post.id}`}
      className="journal-m-item journal-lead-spread"
    >
      {href ? <PostLink href={href} className="journal-lead-media-link">{media}</PostLink> : media}
      <div className="journal-lead-body">
        <p className="journal-lead-meta">
          {post.type}
          {dateText ? ` · ${dateText}` : ''}
        </p>
        <h2 className="journal-lead-title">
          {href ? <PostLink href={href}>{title}</PostLink> : title}
        </h2>
        {post.summary ? <p className="journal-lead-summary">{post.summary}</p> : null}
        {href ? (
          <PostLink href={href} className="journal-lead-read">
            Read story
            <ArrowRight size={14} aria-hidden="true" />
          </PostLink>
        ) : null}
      </div>
    </article>
  );
}

function JournalPostCard({
  post,
  index,
  viewMode,
}: {
  post: ProjectPost;
  index: number;
  viewMode: JournalViewMode;
}) {
  const href = projectPostHref(post);
  const image = post.imageUrl || firstJournalPhoto(post.body)?.url || JOURNAL_COVER;
  const title = post.title.replace(/\*([^*]+)\*/g, '$1');
  const dateText = cardDate(post);

  const imgEl = (
    <img
      src={image}
      alt=""
      loading={index < 3 ? 'eager' : 'lazy'}
      decoding="async"
      onError={(event) => {
        if (event.currentTarget.getAttribute('src') !== JOURNAL_COVER) {
          event.currentTarget.src = JOURNAL_COVER;
        }
      }}
    />
  );

  const inner =
    viewMode === 'ledger' ? (
      <>
        <span className="journal-ledger-thumb">{imgEl}</span>
        <span className="journal-ledger-date">{dateText}</span>
        <span className="journal-ledger-title">{title}</span>
      </>
    ) : (
      <>
        <span className="journal-card-photo">{imgEl}</span>
        <span className="journal-card-title">{title}</span>
        <span className="journal-card-date">{dateText}</span>
      </>
    );

  const itemClass =
    viewMode === 'collage'
      ? `journal-m-item journal-tile ${TILES[index % TILES.length]}`
      : viewMode === 'shelf'
        ? 'journal-m-item journal-shelf-card'
        : 'journal-m-item journal-ledger-item';

  const cardClass = viewMode === 'ledger' ? 'journal-ledger-link' : 'journal-card';

  return (
    <div data-moon-card={`journal-${post.project}-${post.id}`} className={itemClass}>
      {href ? (
        <PostLink href={href} className={cardClass}>
          {inner}
        </PostLink>
      ) : (
        <div className={cardClass}>{inner}</div>
      )}
    </div>
  );
}

/** Calm, magazine-grade Journal with muted backdrop, sticky toolbar, compact month filter, lead spread, and Moon Swarm view switcher. */
export function JournalPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { posts, isLoading } = useProjectPosts();
  useScrollMood('obsidian');

  useEffect(() => {
    document.documentElement.dataset.page = 'journal';
    return () => {
      delete document.documentElement.dataset.page;
    };
  }, []);

  const byTab = (id: PostSection) => posts.filter((post) => sectionOf(post.kind) === id);
  const asked = parseTab(searchParams.get('tab'));
  const topicSlug = searchParams.get('topic')?.trim() || '';
  const topicLabel = topicSlug
    ? posts.flatMap((post) => post.topics).find((topic) => topic.slug === topicSlug)?.label ?? topicSlug
    : '';
  const tab: PostSection = asked ?? JOURNAL_TABS.find((t) => byTab(t.id).length)?.id ?? 'events';

  const streamRef = useRef<HTMLDivElement>(null);
  const [viewMode, setViewMode] = useState<JournalViewMode>(DEFAULT_VIEW_BY_TAB[tab]);
  const [selectedDate, setSelectedDate] = useState<string>('all');
  const [calendarOpenReq, setCalendarOpenReq] = useState<boolean | undefined>(undefined);
  const [visibleLimit, setVisibleLimit] = useState<number>(INITIAL_LIMIT);
  const carry = useMoonCarry<JournalViewMode>({
    onApplyView: setViewMode,
    containerRef: streamRef,
    returnToPageTop: true,
  });

  // Let Moon (voice & chat) switch Journal tabs, open/filter the tear-off calendar, or run moon-swarm arrange.
  useEffect(() => {
    return onUiControl('journal', (action) => {
      if (action.tab && action.tab !== tab) {
        navigate(`/journal?tab=${action.tab}`, { replace: true });
      }
      if (action.date !== undefined) {
        setSelectedDate(action.date || 'all');
        setVisibleLimit(INITIAL_LIMIT);
      }
      if (action.openCalendar !== undefined) {
        setCalendarOpenReq(action.openCalendar);
      }
      if (action.view === 'collage' || action.view === 'shelf' || action.view === 'ledger') {
        window.setTimeout(() => carry.startArrange(action.view as JournalViewMode), action.tab ? 180 : 0);
      }
    });
  }, [tab, navigate, carry]);

  useEffect(() => {
    setViewMode(DEFAULT_VIEW_BY_TAB[tab]);
    setSelectedDate('all');
    setVisibleLimit(INITIAL_LIMIT);
  }, [tab, topicSlug]);

  const basePosts = useMemo(
    () =>
      topicSlug
        ? posts.filter((post) => post.topics.some((topic) => topic.slug === topicSlug))
        : posts.filter((post) => sectionOf(post.kind) === tab),
    [posts, tab, topicSlug],
  );

  const filteredPosts = useMemo(
    () =>
      selectedDate === 'all'
        ? basePosts
        : selectedDate.length === 10
          ? basePosts.filter((p) => p.date === selectedDate)
          : basePosts.filter((p) => monthKeyOf(p) === selectedDate),
    [basePosts, selectedDate],
  );

  const shown = filteredPosts.slice(0, visibleLimit);
  const remaining = Math.max(0, filteredPosts.length - shown.length);

  const handleDateChange = (next: string) => {
    setSelectedDate(next);
    setVisibleLimit(INITIAL_LIMIT);
  };

  const streamMood: PageMood = topicSlug ? 'slate' : MOOD_BY_TAB[tab];
  const containerClass =
    viewMode === 'collage'
      ? 'journal-grid'
      : viewMode === 'shelf'
        ? 'journal-shelf'
        : 'journal-ledger';

  const useLeadSpread = viewMode !== 'ledger' && shown.length > 0;
  const leadPost = useLeadSpread ? shown[0] : null;
  const restPosts = useLeadSpread ? shown.slice(1) : shown;

  return (
    <div className="journal">
      <PageSeo {...JOURNAL_PAGE_SEO} />
      <ScrollMoodBackdrop />
      <MoonCarryOverlay active={carry.active} workers={carry.workers} ghosts={carry.ghosts} />

      <header className="journal-head" data-mood-section={streamMood}>
        <h1 className="journal-title">
          Jour<em>nal</em>
        </h1>
      </header>

      <div className="journal-controls-row">
        {topicSlug ? (
          <div className="journal-topic-bar" aria-label="Filtered by topic">
            <span>
              Topic: <strong>{topicLabel}</strong>
            </span>
            <Link to="/journal" className="journal-topic-clear">
              Show all
            </Link>
          </div>
        ) : (
          <nav className="journal-tabs" aria-label="Journal">
            {JOURNAL_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                className="journal-tab"
                aria-pressed={tab === t.id}
                onClick={() => navigate(`/journal?tab=${t.id}`, { replace: true })}
              >
                {t.label}
              </button>
            ))}
          </nav>
        )}

        <JournalCalendarDeck
          posts={basePosts}
          selected={selectedDate}
          onChange={handleDateChange}
          forceOpen={calendarOpenReq}
        />

        <MoonArrangeBar
          options={JOURNAL_VIEW_OPTIONS}
          value={viewMode}
          onChange={carry.startArrange}
          isRunning={carry.isRunning}
          label="Arrange journal view"
        />
      </div>

      <div ref={streamRef} data-mood-section={streamMood} className="journal-stream-wrap">
        {isLoading ? (
          <p className="journal-empty">Loading</p>
        ) : shown.length === 0 ? (
          <p className="journal-empty">Nothing yet.</p>
        ) : (
          <>
            {leadPost ? <JournalLeadSpread post={leadPost} /> : null}
            <section
              className={containerClass}
              aria-label={topicSlug ? topicLabel : JOURNAL_TABS.find((t) => t.id === tab)?.label}
            >
              {restPosts.map((post, index) => (
                <JournalPostCard key={`${post.project}-${post.id}`} post={post} index={index} viewMode={viewMode} />
              ))}
            </section>
          </>
        )}

        {remaining > 0 ? (
          <div className="journal-load-wrap">
            <button
              type="button"
              className="journal-load-btn"
              onClick={() => setVisibleLimit((prev) => prev + LOAD_STEP)}
            >
              Load older stories (+{remaining})
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
