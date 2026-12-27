import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { PageSeo } from '@/seo/PageSeo';
import { HOME_PAGE_SEO } from '@/seo/pageSeoConfig';
import { LabHero } from './LabHero';
import { OrgLogoRibbon } from '../community/OrgLogoRibbon';
import { LabWork } from './LabWork';
import { LabLatest } from './LabLatest';
import { LabFooter } from './LabFooter';
import { ScrollMoodBackdrop, useScrollMood } from './useScrollMood';
import './lab.css';

/** The homepage (TASK-DB-0098), served at / and /lab. Each chapter carries its own scroll-driven color mood. */
export function LabHome() {
  const { hash } = useLocation();
  const navigate = useNavigate();
  useScrollMood('obsidian');

  // Keep existing /#experience deep links working after Roles moved to /people.
  useEffect(() => {
    if (hash === '#experience') navigate('/people#experience', { replace: true });
  }, [hash, navigate]);

  return (
    <div className="lab-root">
      <PageSeo {...HOME_PAGE_SEO} />
      <ScrollMoodBackdrop />

      <main>
        <div data-mood-section="obsidian">
          <LabHero />
          <OrgLogoRibbon />
        </div>
        <div data-mood-section="midnight">
          <LabWork />
        </div>
        <div data-mood-section="ember">
          <LabLatest />
        </div>
      </main>

      <div data-mood-section="obsidian">
        <LabFooter />
      </div>
    </div>
  );
}
