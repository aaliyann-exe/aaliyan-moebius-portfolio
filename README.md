# Aaliyan Amjad's portfolio

Source for [aaliyan.vercel.app](https://aaliyan.vercel.app/): seven sections over a WebGL particle field, in a dark and a light theme. The text is ordinary HTML, so it can be selected, searched and translated.

Built with Vue 3, TypeScript, Vite, Tailwind CSS 4 and Three.js. Lenis handles scrolling, and Reka UI handles dialogs and the command palette. It runs on Vercel, with a Neon Postgres database behind the functions in `api/`.

## Run it

Needs Node 24.

```sh
npm install
npm run dev
```

`npm run dev` serves the site without the `api/` functions, so the live panels show their offline state. To run the functions too, use `vercel dev`.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Type-check, then build to `dist/` |
| `npm run preview` | Serve `dist/` |
| `npm run lint` | oxlint |
| `npm run typecheck` | Check the app and the Node code |
| `npm test` | Unit tests |
| `npm run test:e2e` | Browser and accessibility tests against `dist/`, so build first |
| `npm run resume` | Print `public/resume.html` to `public/resume.pdf` |
| `npm run insights` | Print visit statistics from the database |

The browser tests need Chromium once: `npx playwright install chromium`.

## Environment variables

Used by `api/`. The site works without them, minus the live panels. Keep them in `.env.local`, which git ignores.

| Name | Used for |
|---|---|
| `DATABASE_URL` | Neon connection string |
| `GITHUB_TOKEN` | GitHub history |
| `VISITOR_KEY` | Hashing visitor ids |
| `OWNER_IPS` | Leaving the owner's visits out of the statistics |
| `ADMIN_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH` | Signing in to the statistics view |

## Where things are

| Path | Contents |
|---|---|
| `src/data/portfolio.ts` | Every fact and most of the copy on the site |
| `src/components/` | One folder per area: `hero`, `work`, `craft`, `chrome`, `webgl`, `admin` |
| `src/composables/useMasterTicker.ts` | The single animation loop, scroll state and pointer state |
| `src/styles/tokens.css` | Colours and type for both themes |
| `scripts/static-pages.ts` | Builds `/work/<slug>` pages, the no-JavaScript home page and the sitemap |
| `api/` | Vercel functions |
| `tests/` | `unit` (Vitest) and `e2e` (Playwright) |

To change a project or the bio, edit `src/data/portfolio.ts`. The project pages follow on the next build. `public/resume.html` and `content.md` are separate and need the same edit.

`DESIGN.md` holds the design rules, and `content.md` is the plain-text record of the facts.
