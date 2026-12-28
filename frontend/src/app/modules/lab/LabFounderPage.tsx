import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { PageSeo } from '@/seo/PageSeo';
import { FOUNDER_PAGE_SEO, PEOPLE_PAGE_SEO } from '@/seo/pageSeoConfig';
import { SITE_NAME } from '@/seo/siteSeoDefaults';
import { useEngineeringAboutSection } from '../../lib/contentHooks';
import { NotFoundPage } from '../../components/NotFoundPage';
import {
  usePeople,
  getPrimaryPerson,
  findPersonBySlug,
  type PersonGroup,
  type PersonRecord,
} from '../people/peopleData';
import { LabCapabilities, LabExperience } from './LabStory';
import { LabFooter } from './LabFooter';
import './lab.css';
import './story.css';

type PeopleFilter = 'all' | PersonGroup;

const PEOPLE_FILTERS: { id: PeopleFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'studio', label: 'Studio' },
  { id: 'mentor', label: 'Mentors' },
  { id: 'collaborator', label: 'Collaborators' },
];

function PersonMonogramArt({ person }: { person: PersonRecord }) {
  const accent = person.accent ?? '#c6f432';
  const initials = (person.monogram ?? person.name.slice(0, 2)).toUpperCase();
  return (
    <div
      className="people-monogram-art"
      style={{ '--person-accent': accent } as React.CSSProperties}
      aria-hidden="true"
    >
      <span className="people-monogram-ring" />
      <span className="people-monogram-ring people-monogram-ring--outer" />
      <span className="people-monogram-letters">{initials}</span>
    </div>
  );
}

function PersonActionLinks({ person, showContactLink }: { person: PersonRecord; showContactLink?: boolean }) {
  return (
    <div className="founder-links lab-mono">
      {person.email ? (
        <a href={`mailto:${person.email}`} className="work-btn work-btn--primary">
          {person.email}
        </a>
      ) : null}
      {person.links.map((link) => (
        <a
          key={link.url}
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          className="work-btn"
        >
          {link.label}
          <ArrowUpRight size={14} aria-hidden="true" />
        </a>
      ))}
      {showContactLink ? (
        <Link to="/contact" className="work-btn">
          Book a call
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  );
}

/**
 * /people: Obvious-inspired staggered 3-column portrait gallery (with sample collaborator/mentor cards ready to swap).
 * /people/:slug (aliases: /founder, /pujan, /people#experience): dedicated profile view.
 */
export function PeoplePage() {
  const { slug } = useParams();
  const { pathname, hash } = useLocation();
  const about = useEngineeringAboutSection();
  const { people, isLoading } = usePeople();
  const [filter, setFilter] = useState<PeopleFilter>('all');

  useEffect(() => {
    if (!hash) return;
    const target = document.getElementById(hash.slice(1));
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [hash]);

  const counts = useMemo(() => {
    const map: Record<PeopleFilter, number> = {
      all: people.length,
      studio: 0,
      mentor: 0,
      collaborator: 0,
    };
    for (const p of people) map[p.group] += 1;
    return map;
  }, [people]);

  const visiblePeople = useMemo(
    () => (filter === 'all' ? people : people.filter((p) => p.group === filter)),
    [filter, people],
  );

  const isLegacyFounderRoute = pathname === '/founder' || pathname === '/pujan';
  const showProfileView = Boolean(slug) || isLegacyFounderRoute || hash === '#experience' || (!isLoading && people.length === 1);

  if (showProfileView) {
    const person = slug ? findPersonBySlug(people, slug) : getPrimaryPerson(people);
    if (!person) {
      return isLoading ? (
        <div className="lab-root about-page founder-page">
          <main>
            <section className="story">
              <p className="lab-mono" style={{ opacity: 0.7 }}>Loading…</p>
            </section>
          </main>
        </div>
      ) : (
        <NotFoundPage />
      );
    }

    const portraitSrc = person.portraitUrl || (person.isPrimaryFounder ? about.portraitUrl : '');
    const isPrimary = Boolean(person.isPrimaryFounder);

    return (
      <div className="lab-root about-page founder-page">
        <PageSeo
          {...(isPrimary
            ? FOUNDER_PAGE_SEO
            : {
                title: `${person.name} — People | ${SITE_NAME}`,
                description: `${person.name}, ${person.role} at ${SITE_NAME}. ${person.bio}`,
                canonicalPath: `/people/${person.slug}`,
              })}
        />
        <main>
          <section className="story" aria-labelledby="person-title">
            {people.length > 1 ? (
              <Link to="/people" className="people-back lab-mono">
                <ArrowLeft size={14} aria-hidden="true" />
                All people
              </Link>
            ) : null}

            <div className="founder-hero">
              <div className="founder-hero-copy">
                <h1 id="person-title" className="story-headline">
                  {person.name}
                </h1>
                <p className="story-lede">
                  {person.role}
                  {isPrimary ? ' at Design Bakery — from first question to live production.' : ''}
                </p>
                <div className="founder-paragraphs">
                  <p>{person.bio}</p>
                </div>
                {person.location ? <p className="people-location lab-mono">{person.location}</p> : null}
                <PersonActionLinks person={person} showContactLink={isPrimary} />
              </div>

              {portraitSrc ? (
                <figure className="founder-portrait">
                  <img src={portraitSrc} alt={`${person.name}, ${person.role}`} />
                </figure>
              ) : (
                <div className="founder-portrait founder-portrait--monogram">
                  <PersonMonogramArt person={person} />
                  {person.isSample ? <span className="people-sample-tag lab-mono">Sample</span> : null}
                </div>
              )}
            </div>

            {isPrimary && about.impact?.length ? (
              <ul className="story-impact" role="list" aria-label="Selected impact">
                {about.impact.map((item) => (
                  <li key={item.label}>
                    <span className="story-impact-value">{item.value}</span>
                    <span className="story-impact-label">{item.label}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          {isPrimary ? (
            <>
              <LabCapabilities showImpact={false} showFootLink={false} />
              <LabExperience />
            </>
          ) : null}
        </main>
        <LabFooter />
      </div>
    );
  }

  return (
    <div className="lab-root about-page founder-page">
      <PageSeo {...PEOPLE_PAGE_SEO} />
      <main>
        <section className="story people-index-section" aria-labelledby="people-title">
          <h1 id="people-title" className="story-headline work-headline people-page-title">
            People behind <em>Design Bakery</em>.
          </h1>

          {(() => {
            const visibleFilters = PEOPLE_FILTERS.filter((item) => item.id === 'all' || counts[item.id] > 0);
            if (visibleFilters.length <= 2) return null;
            return (
              <div className="people-tabs" role="tablist" aria-label="Filter people">
                {visibleFilters.map((item) => {
                  const active = filter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className="work-tab lab-mono"
                      onClick={() => setFilter(item.id)}
                    >
                      <span>{item.label}</span>
                      <span className="work-tab-count">{counts[item.id]}</span>
                    </button>
                  );
                })}
              </div>
            );
          })()}

          <div className="people-stagger-grid" role="tabpanel" aria-label={filter}>
            {visiblePeople.map((member) => {
              const portraitSrc = member.portraitUrl || (member.isPrimaryFounder ? about.portraitUrl : '');
              return (
                <Link
                  key={member.slug}
                  to={`/people/${member.slug}`}
                  className="people-stagger-card"
                >
                  <div className="people-stagger-media">
                    {portraitSrc ? (
                      <img src={portraitSrc} alt={`${member.name}, ${member.role}`} loading="eager" decoding="async" />
                    ) : (
                      <PersonMonogramArt person={member} />
                    )}
                    {member.isSample ? <span className="people-sample-tag lab-mono">Sample</span> : null}
                  </div>
                  <div className="people-stagger-foot">
                    <h2 className="people-stagger-name">{member.name}</h2>
                    <p className="people-stagger-role lab-mono">{member.role}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      </main>
      <LabFooter />
    </div>
  );
}

export const LabFounderPage = PeoplePage;
