import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

const apiBase = (process.env.OCTO_API_BASE || 'https://octodb.design-bakery.com').replace(/\/+$/, '');
const workspaceId = process.env.OCTO_WORKSPACE_ID?.trim();
const apiKey = process.env.OCTO_API_KEY?.trim();

if (!workspaceId || !apiKey) {
  console.error('Missing OCTO_WORKSPACE_ID or OCTO_API_KEY in environment.');
  process.exit(1);
}

async function queryOcto(sql, params = []) {
  const res = await fetch(`${apiBase}/api/workspaces/${workspaceId}/query`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ sql, params }),
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`Non-JSON response (${res.status}): ${text.slice(0, 300)}`);
  }
  if (!res.ok || json.error) {
    throw new Error(`Octo SQL error (${res.status}): ${json.message || json.error || text.slice(0, 300)}`);
  }
  return json;
}

async function readJson(relPath) {
  const raw = await fs.readFile(path.join(repoRoot, relPath), 'utf8');
  return JSON.parse(raw);
}

async function upsertDoc(portfolioId, collectionName, payload) {
  await queryOcto(
    `insert into public.cms_documents (portfolio_id, collection_name, document_id, payload, updated_at)
     values ($1, $2, 'data', $3::jsonb, $4)
     on conflict (portfolio_id, collection_name, document_id)
     do update set payload = excluded.payload, updated_at = excluded.updated_at`,
    [portfolioId, collectionName, JSON.stringify(payload), new Date().toISOString()],
  );
  console.log(`  ✓ ${portfolioId} / ${collectionName}`);
}

async function loadResearchFromSource() {
  const researchDir = path.join(repoRoot, 'frontend/src/app/modules/research');
  const sourceTs = await fs.readFile(path.join(researchDir, 'data/researchPapers.ts'), 'utf8');

  const mdVars = {};
  for (let i = 1; i <= 11; i += 1) {
    const pad = String(i).padStart(3, '0');
    mdVars[`PAPER_${pad}_MD`] = await fs.readFile(path.join(researchDir, `content/db-r-2026-${pad}.md`), 'utf8');
  }
  mdVars.SOURCE_EMOTION_MD = await fs.readFile(
    path.join(researchDir, 'content/sources/ai-emotional-development-landscape.md'),
    'utf8',
  );
  mdVars.SOURCE_SELFLEARN_MD = await fs.readFile(
    path.join(researchDir, 'content/sources/self-learning-ai-survey.md'),
    'utf8',
  );

  // Strip TS-only imports, type exports, and type annotations so Node can evaluate the object literals directly.
  const jsBody = sourceTs
    .replace(/^import\s+[\s\S]*?;$/gm, '')
    .replace(/export\s+type\s+ResearchStatus\s*=[\s\S]*?;/g, '')
    .replace(/export\s+interface\s+ResearchPaper\s*\{[\s\S]*?\}/g, '')
    .replace(/export\s+interface\s+ResearchSource\s*\{[\s\S]*?\}/g, '')
    .replace(/const\s+(PAPER_\d+):\s*ResearchPaper\s*=/g, 'const $1 =')
    .replace(/export\s+const\s+RESEARCH_PAPERS:\s*ResearchPaper\[\]\s*=/g, 'globalThis.__RESEARCH_PAPERS =')
    .replace(/export\s+const\s+RESEARCH_SOURCES:\s*ResearchSource\[\]\s*=/g, 'globalThis.__RESEARCH_SOURCES =')
    .replace(/export\s+function\s+getResearchPaper[\s\S]*?\n\}/g, '')
    .replace(/export\s+function\s+getResearchSource[\s\S]*?\n\}/g, '');

  const sandbox = { ...mdVars, globalThis: {} };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(jsBody, sandbox, { filename: 'researchPapers.ts' });

  const papers = sandbox.__RESEARCH_PAPERS;
  const sources = sandbox.__RESEARCH_SOURCES;
  if (!Array.isArray(papers) || papers.length !== 11) {
    throw new Error(`Expected 11 research papers, got ${papers?.length}`);
  }
  if (!Array.isArray(sources) || sources.length !== 2) {
    throw new Error(`Expected 2 research sources, got ${sources?.length}`);
  }
  return { papers, sources };
}

async function main() {
  console.log('1) Archiving legacy sample blog posts (numeric_id 1..6) as drafts...');
  const archived = await queryOcto(
    `update public.blog_posts
     set published_at = null, updated_at = $1
     where numeric_id in (1, 2, 3, 4, 5, 6)
     returning numeric_id, title`,
    [new Date().toISOString()],
  );
  console.log(`  ✓ Archived ${archived.rowCount ?? archived.rows?.length ?? 0} sample blog posts.`);

  const pubCount = await queryOcto(
    `select count(*)::int as cnt from public.blog_posts where published_at is not null`,
  );
  console.log(`  ✓ Remaining published blog posts: ${pubCount.rows?.[0]?.cnt}`);

  console.log('2) Syncing studio collections into public.cms_documents...');
  const eteBase = 'frontend/src/app/portfolios/endtoend-engineer/engineering';

  await upsertDoc('endtoend-engineer', 'engineering_projects', { items: await readJson(`${eteBase}/projects.json`) });
  await upsertDoc('endtoend-engineer', 'opensource_contributions', { items: await readJson(`${eteBase}/opensource-contributions.json`) });
  await upsertDoc('endtoend-engineer', 'communities', { items: await readJson(`${eteBase}/communities.json`) });
  await upsertDoc('endtoend-engineer', 'people', { items: await readJson('frontend/src/app/modules/people/people.json') });
  await upsertDoc('endtoend-engineer', 'engineering_hero_content', { item: await readJson(`${eteBase}/hero.json`) });
  await upsertDoc('endtoend-engineer', 'engineering_about_content', { item: await readJson(`${eteBase}/about.json`) });
  await upsertDoc('endtoend-engineer', 'engineering_skills', { items: await readJson(`${eteBase}/skill-categories.json`) });
  await upsertDoc('endtoend-engineer', 'engineering_skills_meta', { item: await readJson(`${eteBase}/skills-meta.json`) });
  await upsertDoc('endtoend-engineer', 'relevant_experience_content', { item: await readJson(`${eteBase}/relevant-experience.json`) });
  await upsertDoc('endtoend-engineer', 'relevant_experience_rendered', { item: await readJson(`${eteBase}/relevant-experience-rendered-list.json`) });

  console.log('3) Syncing research papers & supporting sources...');
  const { papers, sources } = await loadResearchFromSource();

  await upsertDoc('default', 'research_papers', {
    items: papers.map(({ content: _content, ...meta }) => meta),
  });
  for (const paper of papers) {
    await upsertDoc('default', `research_paper__${paper.id}`, { item: paper });
  }

  await upsertDoc('default', 'research_sources', {
    items: sources.map(({ content: _content, ...meta }) => meta),
  });
  for (const src of sources) {
    await upsertDoc('default', `research_source__${src.id}`, { item: src });
  }

  console.log('Done! All site collections synced to Design Bakery Octo workspace.');
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
