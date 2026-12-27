# Octo Content & Studio Redesign

All public studio content is stored in Design Bakery's Octo workspace database (`public.cms_documents` and `public.blog_posts`) and loaded live at runtime:

- **Projects (`ete__engineering_projects`)**: 27 curated entries across Client & Live Products (including Enme at `https://asl.design-bakery.com`), Developer Tools, and research/experiments (including OnlyHermes at `https://only-hermes.design-bakery.com`).
- **Open-source contributions (`ete__opensource_contributions`)**: upstream PRs credited to original authors.
- **Organizations & communities (`ete__communities`)**: 14 organizations powering the homepage ribbon, `/community`, and `/community/:slug`.
- **People (`ete__people`)**: team/mentor/collaborator gallery for `/people` and `/people/:slug`.
- **Research (`research_papers`, `research_paper__<id>`, `research_sources`, `research_source__<id>`)**: live index and markdown bodies without bundling them into the frontend JS chunk.
- **Blog posts (`public.blog_posts`)**: 27 published articles (legacy sample posts `numeric_id` 1–6 are archived with `published_at = NULL`).
- **Journal (Command Center)**: live Events, News, and Releases at `/journal` with a swipeable tear-off calendar deck and Moon Pin drag-and-drop filtering.

Run `scripts/sync-octo-content.mjs` with `OCTO_API_BASE`, `OCTO_WORKSPACE_ID`, and `OCTO_API_KEY` to sync local JSON/research changes into Octo.

## Moon Voice & Chat Controls

Both voice calls and text chat share `control_page` (`backend/src/copilot/tools.ts` + `frontend/src/app/modules/copilot/uiControl.ts`) to switch work lanes, run the moon-swarm layout arrange animations, switch Journal tabs, open/filter the tear-off calendar, and navigate across `/work`, `/community`, `/people`, `/journal`, `/blogs`, and `/research`.
