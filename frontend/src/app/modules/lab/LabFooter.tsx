import type { ReactNode } from 'react';
import { SITE_NAME } from '@/seo/siteSeoDefaults';

const STUDIO_PRODUCTS = [
  { label: 'Octo', href: 'https://octodb.design-bakery.com' },
  { label: 'NYC Map Agent', href: 'https://nyc.design-bakery.com' },
  { label: 'Owlswift', href: 'https://owlswift.com' },
  { label: 'Global Risk Guide', href: 'https://grc.design-bakery.com' },
  { label: 'Swarm Studio', href: 'https://swarm.design-bakery.com' },
] as const;

/** Shared dark editorial footer with studio email and cross-links to Design Bakery's live products. */
export function LabFooter({ extraLink }: { extraLink?: ReactNode }) {
  return (
    <footer className="lab-footer lab-mono">
      <span>
        {SITE_NAME} · {new Date().getFullYear()} ·{' '}
        <a href="mailto:contact@design-bakery.com">contact@design-bakery.com</a>
      </span>
      <nav className="lab-footer-links" aria-label="Studio products">
        {STUDIO_PRODUCTS.map((item) => (
          <a key={item.href} href={item.href} target="_blank" rel="noopener noreferrer">
            {item.label} ↗
          </a>
        ))}
        {extraLink}
      </nav>
    </footer>
  );
}
