# Learnora

**A calm, Notion-inspired workspace for working through a technical AI curriculum — topics, projects, notes, resources and study time in one place.**

Learnora turns the *Track B technical AI curriculum* workbook (12 theory topics, 4 optional bridges, 5 progressive projects) into a personal learning system. Every checklist item, acceptance criterion and study session is tracked, and progress is computed from the curriculum's own completion rules rather than a manual "mark as done".

Free to run: Next.js on Vercel and Supabase on the free tier. No paid services and no API keys beyond your Supabase project.

## Features

| Area | What you get |
| --- | --- |
| **Home** | Continue learning, today's focus, recent pages, overall progress, study activity, upcoming milestones, and an **Explore AI & ML** feed. |
| **Curriculum** | One database with Table, List, Board and Progress views. Filter by status, category and difficulty. |
| **Topic pages** | Original concepts and tools, a checklist per concept, personal notes, resources, supplementary explanations, code examples and self-rating. |
| **Projects** | P01–P05 workspaces. Each acceptance criterion is verified individually, with evidence (links, files, screenshots). |
| **Roadmap** | Target dates and milestones across topics and projects. |
| **Notes** | Nested notes with tags and links, Markdown editor with live preview, syntax highlighting, callouts and images. Autosaves. |
| **Resources** | Links, PDFs, DOCX, images and Markdown. Private uploads with in-app preview. |
| **Study sessions** | Start/pause/resume timer (paused time is never counted), calendar, streaks and statistics. |
| **Source Workbook** | The original spreadsheet shown as authored, with a check that every cell matches the database. Download the `.xlsx`. |
| **Explore AI & ML** | Tip of the day, concept of the day, new papers, articles and discussions from free public feeds. Save any item to Resources. |
| **Also** | Cmd/Ctrl+K search, bookmarks, learning history, light/dark theme, JSON/CSV export, mobile layout. |

### Completion rules

- A **topic** is complete when every *required* checklist item is done. Items you add yourself are always optional.
- A **project** is complete when every *required* acceptance criterion is verified.
- **Overall progress** counts theory checklist items and project acceptance criteria. **Optional bridges are reported separately** and never counted.
- Completion timestamps are set by database triggers, so the client cannot forge them.

### Original vs. supplementary content

Text from the workbook (concepts, tools, sample builds, acceptance evidence, references) is stored **verbatim** and labelled *original*. Clause-level checklist items, explanations, hour estimates, difficulty, categories, tips and topic↔project links are supplementary and labelled as such. Only dependencies written in the workbook are shown as dependencies (for example, P02 extends P01).

## Tech stack

Next.js 15 (App Router) · TypeScript · Tailwind CSS · Radix UI primitives (shadcn-style) · Lucide · Supabase (Postgres, Auth, Storage, Row Level Security) · React Hook Form + Zod · Recharts · react-markdown, remark-gfm, highlight.js · Deployed on Vercel.

## Getting started

Requires Node.js 20+ and a free [Supabase](https://supabase.com) project.

```bash
git clone <your-repo-url> learnora
cd learnora
npm install
cp .env.local.example .env.local   # then fill in your Supabase values
npm run dev                        # http://localhost:3000
```

### Environment variables

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL, e.g. `https://xxxx.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key (`sb_publishable_…`). The legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` also works. |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` locally, your Vercel URL in production |

No service-role or secret key is used or needed. `.env*.local` is git-ignored.

### Supabase setup

Run these three scripts **in order** in the Supabase **SQL Editor**. Each is safe to re-run.

1. `supabase/migrations/0001_schema.sql` — tables, Row Level Security, triggers, the private `learnora-files` storage bucket and its policies.
2. `supabase/migrations/0002_grants.sql` — grants table access to the API roles. Newer Supabase projects don't do this automatically, and without it the app shows *permission denied*. Row Level Security still decides which rows each person can see.
3. `supabase/seed.sql` — the curriculum (idempotent; re-running updates in place without duplicates).

Then, under **Authentication → URL Configuration**, set the Site URL to your app URL and add `<site>/auth/callback` to Redirect URLs. For quick personal use you can turn off **Confirm email** under Authentication → Providers → Email. Register in the app; your profile and preferences are created automatically.

### Deploy to Vercel

1. Push the repository to GitHub and import it in Vercel (the framework is detected automatically).
2. Add the three environment variables above, using your Vercel URL for `NEXT_PUBLIC_SITE_URL`.
3. Deploy, then add the Vercel URL and `<url>/auth/callback` to the Supabase redirect URLs.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Production build and server |
| `npm run lint` | Type-check (`tsc --noEmit`) |
| `npm run db:test` | Run schema, seed, RLS and trigger checks in-process with PGlite (no Supabase needed) |
| `npm run seed:gen` | Regenerate `supabase/seed.sql` from `data/curriculum.mjs` |
| `npm run source:gen` | Regenerate the Source Workbook page data from the `.xlsx` |

## Project layout

```
data/curriculum.mjs         Source of truth for curriculum seed data
data/source/*.xlsx          The original workbook
scripts/                    Seed generator, workbook extractor, database tests
supabase/migrations/        Schema, RLS, triggers, storage policies, grants
supabase/seed.sql           Generated, idempotent seed
src/app/(app)/              Signed-in pages (home, curriculum, topics, projects, notes, …)
src/app/(auth)/             Login, register, password reset
src/app/api/explore/        Server-side proxy and cache for the Explore feeds
src/components/             UI, data provider, editor, markdown, charts
src/lib/                    Progress logic, sessions, storage, export, Supabase clients
```

## Security and privacy

- Row Level Security is enabled on every table. Users can only read and write their own rows, and the curriculum is read-only.
- Uploads live under `<user-id>/…` in a private bucket and are served through short-lived signed URLs.
- The browser only holds the publishable key.
- The Explore feeds (Hugging Face Papers, arXiv, DEV Community, Hacker News, Wikipedia) are fetched by your server, cached for an hour, and receive nothing about you.
- **Account → Erase my learning data** removes all your rows and files. Deleting the auth user itself is done in the Supabase dashboard.

## Troubleshooting

| Symptom | Cause and fix |
| --- | --- |
| "Connect Supabase to continue" screen | Environment variables are missing or misnamed. Check `.env.local`, then restart `npm run dev`. |
| `Could not find the table 'public.curriculum_topics'` | The schema hasn't been applied. Run `0001_schema.sql`, then `seed.sql`. |
| `permission denied for table …` | Run `0002_grants.sql`. |
| Schema applied but errors persist | Run `NOTIFY pgrst, 'reload schema';` in the SQL Editor. |
| `__webpack_modules__[moduleId] is not a function` or `ChunkLoadError` | Stale build cache. Stop the server, run `rm -rf .next`, start again. Avoid running `next build` while `next dev` is running. |
| Hydration warning mentioning `data-gr-…` | A browser extension (Grammarly) modifies the page. It's harmless and suppressed on `<body>`. |
| Can't sign in after registering | Email confirmation is on. Confirm via the email, or disable it for personal use. |

## Keyboard shortcuts

Ctrl/⌘+K search · Ctrl/⌘+\ toggle sidebar · On checklists: ↑↓ move, Space toggle, Enter details, Alt+↑↓ reorder · In the editor: Ctrl/⌘ B/I/E, Tab to indent, Enter continues lists.

## Credits

Curriculum content comes from the *Track B technical AI curriculum* workbook. Reference links: FastAPI, pgvector, LangGraph, OpenTelemetry and OWASP Gen AI documentation.
