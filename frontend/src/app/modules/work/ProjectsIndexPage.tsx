import { PageSeo } from '@/seo/PageSeo';
import { PROJECTS_PAGE_SEO } from '@/seo/pageSeoConfig';
import { LabWork } from '../lab/LabWork';
import { LabFooter } from '../lab/LabFooter';
import '../lab/lab.css';
import '../lab/story.css';

/** /work: dedicated full catalog page for Client & Live Products, Developer Tools, and Open-Source Contributions. */
export function ProjectsIndexPage() {
  return (
    <div className="lab-root">
      <PageSeo {...PROJECTS_PAGE_SEO} />
      <main>
        <LabWork mode="page" />
      </main>
      <LabFooter />
    </div>
  );
}
