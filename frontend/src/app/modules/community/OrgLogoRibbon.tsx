import { Link } from 'react-router-dom';
import { useCommunities, type CommunityRecord } from './communityData';
import { OrgLogo } from './OrgLogo';
import './community.css';

function RibbonRow({
  orgs,
  direction,
}: {
  orgs: CommunityRecord[];
  direction: 'left' | 'right';
}) {
  return (
    <div className="org-ribbon-row">
      <div className={`org-ribbon-track org-ribbon-track--${direction}`}>
        {[0, 1].map((copy) => {
          const isClone = copy === 1;
          return (
            <div key={copy} className="org-ribbon-group" aria-hidden={isClone || undefined}>
              {orgs.map((org) => (
                <Link
                  key={`${copy}-${org.slug}`}
                  to={`/community/${org.slug}`}
                  className="org-ribbon-item"
                  title={`See how Design Bakery worked with ${org.name}`}
                  tabIndex={isClone ? -1 : undefined}
                >
                  <OrgLogo
                    slug={org.slug}
                    name={org.name}
                    monogram={org.monogram}
                    logoSrc={org.logoSrc}
                    logoTreatment={org.logoTreatment}
                    logoIsWordmark={org.logoIsWordmark}
                    size="md"
                    eager
                  />
                </Link>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Two-line horizontal monochrome logo ribbon displayed right below the homepage hero. */
export function OrgLogoRibbon() {
  const { communities } = useCommunities();
  if (!communities.length) return null;

  const midpoint = Math.ceil(communities.length / 2);
  const rowTop = communities.slice(0, midpoint);
  const rowBottom = communities.slice(midpoint);

  return (
    <section className="org-ribbon" aria-label="Organizations and communities we build with">
      <div className="org-ribbon-inner">
        <Link to="/community" className="org-ribbon-lead">
          <span className="org-ribbon-lead-muted">Organizations &amp;</span>
          <span className="org-ribbon-lead-strong">communities we build with</span>
        </Link>

        <div className="org-ribbon-rows">
          <RibbonRow orgs={rowTop} direction="left" />
          <RibbonRow orgs={rowBottom} direction="right" />
        </div>
      </div>
    </section>
  );
}
