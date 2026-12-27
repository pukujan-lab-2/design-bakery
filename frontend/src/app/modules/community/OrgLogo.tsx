import type { LogoTreatment } from './communityData';

type OrgLogoProps = {
  slug: string;
  name: string;
  monogram?: string;
  logoSrc?: string;
  logoTreatment?: LogoTreatment;
  logoIsWordmark?: boolean;
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  eager?: boolean;
};

/**
 * Renders each organization's real official logo saved locally under /lab/orgs/,
 * harmonized to Design Bakery's monochrome dark-hairline palette.
 */
export function OrgLogo({
  name,
  monogram,
  logoSrc,
  logoTreatment = 'mono',
  logoIsWordmark = false,
  size = 'md',
  showWordmark = true,
  eager = false,
}: OrgLogoProps) {
  const isFullWordmark = Boolean(logoIsWordmark && showWordmark && logoSrc);

  return (
    <span className={`org-logo org-logo--${size}${isFullWordmark ? ' org-logo--wordmark' : ''}`}>
      {logoSrc ? (
        <span className={`org-logo-img-wrap org-logo-treat--${logoTreatment}`}>
          <img
            src={logoSrc}
            alt={isFullWordmark ? name : ''}
            className="org-logo-img"
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
          />
        </span>
      ) : (
        <span className="org-logo-mono">{(monogram || name.slice(0, 2)).toUpperCase()}</span>
      )}
      {showWordmark && !isFullWordmark ? <span className="org-logo-name">{name}</span> : null}
    </span>
  );
}
