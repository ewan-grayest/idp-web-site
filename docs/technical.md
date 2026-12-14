# Technical specification

Describes the system as built. Last checked against the code on 2026-11-03. For running the site see the [README](../README.md); for backups see [BACKUP.md](../BACKUP.md).

## Stack

| Layer | Choice |
|---|---|
| App | Next.js 16.4.6 (App Router, standalone output), React 19, TypeScript 7 |
| CMS | Payload 3.92, in the same app; Lexical rich text |
| Database | PostgreSQL 16 through `@payloadcms/db-postgres` |
| Images | `sharp`, `next/image` (AVIF, WebP); Payload sizes `thumb` 640, `wide` 1920, `panorama` 2880 |
| Styling | CSS Modules plus global tokens; no CSS framework |
| Motion | GSAP (lazy-loaded), CSS |
| Tests | Vitest, Playwright |
| Runtime | Node 22 on Alpine in Docker; Node ≥ 20.9 for development |

Declared but unused anywhere in `src`, `scripts` or `tests`: `embla-carousel-react`, `photoswipe`. Check before relying on them.

Next 16 differs from older versions; `AGENTS.md` requires reading `node_modules/next/dist/docs/` first. Relevant here: `src/proxy.ts` is the old middleware, and `next/root-params` provides the locale.

## Repository layout

```
src/
  app/(frontend)/[locale]/   site pages; [locale]/layout.tsx is a root layout
  app/(payload)/             admin, REST and GraphQL; has its own root layout
  collections/ globals/      Payload schema; labels.ts, localized.ts, preview.ts are helpers
  components/                admin collection home person project promo shared shell studio pages
  endpoints/                 /api/v1/backups, /api/v1/diagnostics, /api/v1/translate
  instrumentation.ts         keeps recent log lines for the diagnostics page
  i18n/                      locales, dictionaries, Link, server and client helpers
  lib/                       data access and pure logic
  migrations/                committed Payload migrations
  styles/                    tokens.css, globals.css
  payload.config.ts          generated types: payload-types.ts
  proxy.ts                   language routing
scripts/                     content import, seed, backup and restore
tests/unit, tests/e2e
deploy/                      production compose, Caddy
```

Path aliases: `@/*` → `src/*`, `@payload-config` → `src/payload.config.ts`.

## Routing

`src/proxy.ts` runs on everything except `admin`, `api`, `_next` and paths with a file extension.

| Request | Result |
|---|---|
| `/ru/...` | 308 to the unprefixed address |
| `/en/...`, `/zh/...` | Passes through, sets `x-idp-path` |
| `/...`, visitor wants another language | GET only: 307 to `/en/...` or `/zh/...` |
| `/...` otherwise | Rewrite to `/ru/...`, address unchanged, sets `x-idp-path` |

"Wants" means the `idp-locale` cookie if set, otherwise `browserLocale(Accept-Language)`: the visitor's most preferred of ru, en, zh; English if none is listed, and English if there is no header, as with search engines and scripts (Ewan, 2026-11-12). Unprefixed responses send `Vary: Accept-Language, Cookie`.

Page routes are under `src/app/(frontend)/[locale]/`:

| Route | File |
|---|---|
| Home, Promo | `page.tsx`, `promo/` |
| Studio | `studio/` (`?project=<slug>` and `?tag=<slug>` narrow the team strip) |
| Person | `team/[slug]/` |
| Projects list, detail | `projects/[kind]/`, `projects/[kind]/[slug]/`: residential and public; `/projects/archive` (and `/projects/product`) redirect permanently to ID Lab |
| ID Lab: product design list, detail | `id-lab/`, `id-lab/[slug]/`, the same views (`components/collection/CollectionPage`, `components/project/ProjectPage`) |
| Short link | `p/[code]/`: permanent redirect to the project, keeps the language |
| Partners, Press, Payment, Media | `partners/`, `press/`, `payment/`, `media/` |
| Lifestyle, Careers, Legal | `journal/`, `careers/`, `legal/` |
| Stand-in | `[...slug]/`: any address under a known page path with no route of its own (bare `/team`, also `/press/x`) shows "in progress"; anything else is a 404 |

`src/lib/routes.ts` is the single source for page numbers and paths. Project kinds: `residential`, `public`, `product` (product design at `/id-lab`; it replaced `archive`, 2026-11-05). Use `projectPath()` and `personPath()` instead of building strings.

Rendering: content pages use `force-dynamic`. There is no CDN or data cache layer. `React.cache` deduplicates within a request (`getContacts`).

## Data model

Collections, in admin menu order (`payload.config.ts`):

| Slug | Purpose | Key fields | Read access |
|---|---|---|---|
| `projects` | Pages 5/8/16 | `title`, `slug`, `kind`, `publishOnSite`, `cover`, `onHome`, `homeOrder`, `homeShowName`, `tags`, `gallery[]` with hotspots, `leadAuthor`, `leadRole`, `summary`, `quote`, `authors`, `concept`/`preview`/`process`, `achievements[]`, `nextStage`, `shortCode` | Public where `publishOnSite` is not false; signed-in staff read all |
| `people` | Team strip 3.2, page 4 | `name`, `slug`, `role`, `portrait`, `photo`, `quote`, `interests`, `tags`, `achievements[]`, `onTeam`, `order` | Public |
| `tags` | Shared by projects, people, partners | `title`, `slug` | Public |
| `partners` | Page 6, hotspots | `name`, `slug`, `logo`, `text`, `link`, `photo`, `discount`, `projects`, `tags`, `order` | Public |
| `issues` | Journal 3.4 | `title`, `number`, `date`, `cover`, `link` | Public |
| `press` | Page 10 | `title`, `source`, `date`, `url`, `photo`, `project` | Public |
| `lifestyle`, `careers`, `legal` | Pages 11, 13, 14; one factory in `entries.ts` | `title`, `slug` (`a-z0-9-`), `date`, `images`, `text` | Public |
| `leads` | Enquiries | `email`, `consent`, `originUrl`, `context`, `entity{type,ref}`, `locale`, `status` | Signed-in; **public create** |
| `media` | Uploads: images, MP4, WebM | `alt`, `tags`, `showTags`, `focalX`/`focalY` (Payload's focal point), sizes | Public |
| `users` | Admin accounts | `email`, `name` | Payload auth default |

Globals, all publicly readable:

- `studio`: `promoVideos[]`, shown one per showing in turn (`nextPromo` in `src/lib/promo.ts`), each with `video` and `videoVertical` (both per language: a language without its own `video` plays the Russian pair, `filesFor`), `show`, and what shows until it starts, `background` (`frame` or `image`) and `backgroundImage`; the switches for all of them, `introOnFirstVisit`, `promoAutoplay`, `promoSound`; `mission`, `vision`; `history[]`; `address`, `lat`, `lng`, `zoom`; `phone`, `email`, `partnersPhone`, `partnersEmail`, `social`; `company`, `inn`, `kpp`, `ogrn`, `legalAddress`, `bank`.
- `page-texts`: `gt`, `payment`, `media`, all rich text.
- `site-settings` (staff update): `homeSlideNames` (`project`, `show` or `hide`: overrides each project's `homeShowName` on the Home slides, `src/lib/slideNames.ts`); `headerLogo`, `headerLogoDark`, `homeLogo` (uploads to `media`, images only; read by `getLogos` in `src/lib/settings.ts` and shaped by `src/lib/logo.ts`, empty keeps the «ID» mark; the slate header always shows `headerLogoDark`, the light version, when there is one); `feedsEnabled`, `studioHashtag`, `partnerHashtag`; `reviewsEnabled`, `defaultNetwork`, `vkEnabled`, `vkAppId`; `limits{…}` (`src/lib/limits.ts`). The admin tabs are layout only. `mapProvider` and `facebookAppId` are hidden and kept for older backups.

Behaviour to preserve:

- `Project.shortCode` is set once in `beforeChange` and must never change: shared links depend on it.
- Hotspots have no required fields, so an unfinished one never blocks saving. One shows once it has coordinates and a name or partner (`toPhotos`).
- `leads.consent` must be true on the server. Visitors cannot set `status`.
- Slugs on `lifestyle`, `careers` and `legal` are validated; the others are only `required` and `unique`.
- Empty contacts fall back to `src/lib/site.ts` (`getContacts`). The phone and the promo video are set in the admin only: an empty phone shows the constant, a missing video the placeholder clip.
- Home slides fall back to numbered placeholders if no projects are ticked or the query fails (`getHomeSlides`).
- Every photo box with `object-fit: cover` also sets `object-position` from the photo's focal point (`mediaFocus` in `lib/projects.ts`, `objectPosition` in `lib/crops.ts`); helpers return it beside the image URL (`focus`, `photoFocus`…). The admin's cropping grid computes the same crops from `cropFormats` in `lib/crops.ts`, which lists the site's boxes: change both when a box changes shape.
- Photo tags (`lib/photoTags.ts`): all of a photo's tags go into the project page's JSON-LD as its keywords; visitors see them in the viewer only with `showTags`. `getCollection` counts the tags a project's photos show as the project's own, so the viewer's tag links find it.

## Data access

Server components call helpers in `src/lib/` (`projects`, `pages`, `person`, `studio`, `homeSlides`), which use `getPayload({ config })` and the page's locale. Relations are read at `depth: 1` or more and narrowed with type guards, since Payload returns `number | Doc`.

Every read for the public site spreads `asVisitor` (`src/lib/published.ts`, `overrideAccess: false`), so it gets what the public API gets: an unpublished project is left out of lists, and a relation to one comes back as a bare id, which the type guards skip. `getProject` alone retries as the signed-in user, so staff can preview an unpublished project. Header search also asks for published projects only.

On the public site, client code reaches the API in only two places: header search and `sendLead`.

## Languages

`locales = ['ru', 'en', 'zh']`, default `ru` (`src/i18n/locales.ts`).

- **Interface text**: `src/i18n/dictionaries/`. `ru.ts` defines the `Dictionary` type, so missing keys fail `npm run lint`, and `tests/unit/locales.test.ts` checks them too. All dictionaries are bundled together. `zh` is a draft needing native review.
- **Content**: Payload `localized` fields with `fallback: true`, so untranslated text shows in Russian.
- **AI translation**: «Перевести» on every entry with a localized text, text area or rich text fills the other languages from the one being edited (README, "AI translation"). `collections/translate.ts` adds the button wherever `hasTranslatableFields` finds such a field; `lib/translateFields.ts` (pure) lists the texts, rich text one paragraph at a time with `<x1>…</x1>` around formatted words, and builds the data to save; `lib/translatePrompt.ts` (pure) batches them at about 3000 characters with their place on the site and reads the JSON answer; `lib/translateService.ts` calls GigaChat or an OpenAI-compatible API; `lib/translateJobs.ts` runs one task at a time in the background. Each language is read with `fallbackLocale: false` and saved through the local API as the signed-in user, with only the top-level fields that got a translation. Rows of non-localized arrays (photos, hotspots, achievements) are matched by id. A localized array, group, tab or blocks field and any upload are left alone; none of the first kind exists yet.
- **Admin interface**: ru, en, zh, independent of the content language.
- **Metadata**: `layout.tsx` emits canonical and `hreflang` alternates per locale from `x-idp-path`.

To add a language: its code in `locales.ts`, a dictionary, the admin language and name in `payload.config.ts`, then `npx payload migrate:create`. Arabic would also need a right-to-left layout pass.

## Client state

| Name | Kind | Purpose |
|---|---|---|
| `idp-theme` | localStorage | Chosen theme |
| `idp.consent` | localStorage | Consent box remembered |
| `idp-locale` | Cookie, 1 year | Language the visitor picked |
| `idp-intro-session` | Session cookie | The visit has begun (set on its first page, whichever it is): Home plays the promo video only without it |
| `idp-promo` | Cookie, 1 year | The promo video this browser showed last, by its row in `studio.promoVideos`: the next showing plays the next one |

Window events: `idp:theme` (theme changed), `idp:enquire` (open the enquiry form). Query flags: `?ids=1` (spec badges), `/?intro` (replay video), `?tags=a,b` (project filter).

## API

Base `/api/v1`, chosen so a client area can be added later without breaking URLs. Payload provides REST and `/api/v1/graphql` for every collection and global.

- **`POST /api/v1/leads`**: the public enquiry endpoint. Body: `email`, `consent`, `originUrl`, optional `context`, `entity`, `locale`. No rate limiting or captcha.
- **`/api/v1/backups`**: signed-in admins only (`guarded` in `src/endpoints/backups.ts`). Long tasks run in the background; the page follows their steps at `GET /backups/job/:id`, which needs no sign-in, only the task's random id: a restore replaces the accounts the sign-in is checked against, and the restarted site answers 404 for a task it doesn't know. `POST /backups/job/:id/cancel` (signed in) stops a task, a restore only until it switches the database. `POST /backups/:name/restore` takes `{ confirm: <name>, safety?: true }`; only `safety: true` saves the «До восстановления» backup first. Tasks report `detail` (how the current step is getting on) and `cancellable`, and answers carry the server's `now` for the elapsed time. Every PostgreSQL tool runs with connection time limits (`toolUrl`) and is stopped after 10 minutes without output (`QUIET_LIMIT_MS`), so no task waits forever.
- **`GET /api/v1/diagnostics`**: signed-in admins only. Settings with secrets blanked out, live checks and the kept log lines (`src/endpoints/diagnostics.ts`).
- **`/api/v1/translate`**: signed-in staff only (`src/endpoints/translate.ts`). `GET` says whether translation is set up (`enabled`, `provider`, `model`, or the `problem` key), never the key. `POST` takes `{ collection, id }` or `{ global }`, `from`, `to[]`, `mode` (`empty` or `all`) and an optional `hint`, and answers 202 with the task; `GET /translate/job/:id` follows it, language by language (`waiting`, `running` with `part`/`parts`, `done` with `written`/`missed`, `nothing`, `failed` with an error key). Tasks live in memory for an hour.

Search (`Header.tsx`) queries `projects.title` and `people.name` through REST with `like`, in the visitor's language and Russian. It does not cover partners, articles or entries.

## Admin

`/admin` is Payload with custom components, registered by path in `payload.config.ts` and in `src/app/(payload)/admin/importMap.js`, which `npm run generate:importmap` regenerates:

- `AdminActions`: "Open site" and "Log out" in the top bar.
- `LanguageSwitch`, `AdminGuide`: login page and dashboard language help.
- `HotspotPicker`: click and drag products on a photo.
- `media/*`, for «Фото и видео»: `ThumbModeSwitch` above the list (`beforeListTable`; square or as the file, kept in `localStorage`), `MediaCell` in place of Payload's file name cell (thumbnail, full screen button; links to the file, or picks it in a file picker through `useListDrawerContext`), `MediaLightbox` (full screen), `CropGrid` (the `cropGrid` UI field: focal point and the site's crops, writing `focalX`/`focalY`, so saving stores the point without remaking the image sizes; Payload's `uploadEdits` too, once its own focal point editor has set one, since that would win on save).
- `MaintenanceNav`: the «Обслуживание» menu group with «Резервные копии» and «Диагностика».
- `backups/*`: the `/admin/backups` view.
- `translate/*`: «Перевести» in each entry's document controls (`beforeDocumentControls`) and its drawer: target languages from `config.localization`, mode, note, progress, and a link to each language's version of the entry.
- `diagnostics/*`: the `/admin/diagnostics` view: server facts, live checks (database and its version, pending migrations, upload and backup folders writable with free space, `pg_dump`, age of the latest backup), every setting the site reads with what is missing or wrong (`lib/diagnostics.ts`, pure), and the latest log lines. «Скопировать отчёт» puts it all in one text, secrets hidden, for the developer.

**Log lines** are kept in memory, up to 500 since the last start (`lib/logBuffer.ts`): `instrumentation.ts` copies `console` into it, and Payload's logger is configured with a Pino `logMethod` hook that does the same while still writing Payload's usual readable output. `PAYLOAD_SECRET`, the database password and any password in an address are replaced by `***` before a line is kept. Older lines, and anything printed before Node starts (`entrypoint.sh`), are only in the host's log.

Admin tabs, field labels and hints carry plain names, with no spec numbers (Ewan, 2026-11-05); the IDs stay in code comments and `data-spec`. `tests/unit/adminLabels.test.ts` constrains them. «Предпросмотр» opens the live page in the content language being edited (`collections/preview.ts`).

## Backups

Full database and media backups, as one `.tar` format shared by the admin page and `scripts/`, with checksums, a verifying test restore, and rotation (`KEEP_LAST` 14, `KEEP_MONTHLY` 6). A lock file `.lock` in the backup folder serialises them. Details in [BACKUP.md](../BACKUP.md).

## Environment

| Variable | Used by | Notes |
|---|---|---|
| `DATABASE_URI` | App | Required: the database is always another container or the host's. `entrypoint.sh` also accepts `DATABASE_URL`, which many hosts set |
| `PAYLOAD_SECRET` | App | Required |
| `NEXT_PUBLIC_SITE_URL` | App | Absolute links, metadata base. Read at run time through `lib/hosting.ts` |
| `MEDIA_DIR` | App | Upload folder. `/data/media` in every container; empty in dev, so `media/` (`lib/dataDirs.ts`) |
| `BACKUPS_DIR`, `BACKUP_MODE`, `KEEP_LAST`, `KEEP_MONTHLY`, `PG_BIN_DIR`, `BACKUPS_HOST_LABEL` | Backups | See `lib/backups.ts` |
| `SITE_DOMAIN`, `POSTGRES_PASSWORD`, `APP_BIND` | `deploy/` | Production only |
| `TRANSLATE_API_KEY`, `TRANSLATE_PROVIDER`, `TRANSLATE_API_URL`, `TRANSLATE_MODEL`, `TRANSLATE_SCOPE` | AI translation | Optional; see `lib/translateSettings.ts` and README "AI translation". The key is hidden in kept log lines |
| `CONTENT_DIR` | Import scripts | Path to `content-source` |
| `BASE_URL`, `PW_CHROMIUM`, `E2E_ADMIN_EMAIL`, `E2E_ADMIN_PASSWORD` | Playwright | Optional |

No setting is baked into the image: `src/lib/hosting.ts` looks up the `NEXT_PUBLIC_*` names through a variable, which `next build` does not inline. Write `process.env.NEXT_PUBLIC_X` literally and it freezes at build time.

## Deployment

**Data locations**: one layout everywhere. Inside the containers: `/data/media` and `/data/backup` (app), `/data/db` (db, as `PGDATA`). Each is a persistent named volume (`media`, `backup`, `db`) in every compose file; the scripts reach `backup` through a throwaway container (`bk` in `scripts/backup-common.sh`). `npm run dev` uses `media/` and `backups/` in the site folder. The app and PostgreSQL are always separate containers. `scripts/move-data.sh` copies data from the pre-2026-11-08 places (volume `pgdata`, `MEDIA_DIR`/`PGDATA_DIR` folders, `backups/`).

**Local**: `./start.sh` runs `docker-compose.yml`, with `app` and `db`. Postgres binds to `127.0.0.1`; the app binds to `0.0.0.0:3000`.

**Image**: three stages in the `Dockerfile`: build with Node, copy the PostgreSQL 16 client tools for backups (with their libraries, into `/opt/pg`), run standalone. No database server is in it. `entrypoint.sh` stops early if `PAYLOAD_SECRET` or `DATABASE_URI` is empty, forces `HOSTNAME=0.0.0.0`, starts as root only to hand `/data/media`, `/data/backup` and the image cache to the `app` user, then drops privileges. It runs the site and starts it again whenever it ends, which a restore does on purpose. It also runs as an arbitrary non-root user. `GET /api/health` backs the image's `HEALTHCHECK`. `scripts/check-image.sh` builds the image and the database's image, and runs them side by side on the `/data` layout: uploads a photo, makes, checks and restores a backup through the API, and replaces both containers on the same storage. A new host then takes that backup as an upload and restores it with no uploads of its own, run as an arbitrary user on disks with a root-only `lost+found`. It also tests the database's image without a disk and on a disk with `lost+found`, `postgres:16` as compose runs it as a managed-style database with TLS, and a host that forbids root.

**Database image**: `deploy/db/Dockerfile`, for hosts that build every container from a Dockerfile (Dockhost). `postgres:16` with `PGDATA=/data/db`, `POSTGRES_USER=idp` and `POSTGRES_DB=idp`, so the host sets only `POSTGRES_PASSWORD`. A wrapper written by `RUN printf` (no `COPY`, so any build context works; no BuildKit) runs before the official entrypoint: it refuses to start when `PGDATA` is not on a mounted disk and removes an empty `lost+found` before the first `initdb`. Compose keeps using `postgres:16` directly. The site reaches it at `db:5432` when the container is named `db`.

**Production**: `deploy/docker-compose.prod.yml` is one VM with app, Postgres and Caddy for HTTPS. `deploy/docker-compose.behind-proxy.yml` is the same without Caddy, for hosts with their own proxy; keep the two in step. Required settings and troubleshooting: "Server hosting" in the README. `deploy/Caddyfile` sends `X-Robots-Tag: noindex`; delete that line to go public.

## Schema changes

1. Edit the collection or global.
2. `npm run generate:types`.
3. `npx payload migrate:create <name>`, then restart `npm run dev` (or `npx payload migrate`) to apply it.
4. Commit the `.ts`, `.json` and updated `src/migrations/index.ts` with `payload-types.ts`.

Development never pushes the schema (`push: false`): `npm run dev` and `./start.sh` share one local database, and the pushes used to leave a mark (`payload_migrations`, batch -1) that stopped the next production start at a terminal prompt, so the site hung. Committed migrations are the only way the schema changes. `onInit` applies them on every start, in development and production (`src/lib/startupMigrations.ts`, in place of Payload's `prodMigrations`). It removes such a mark if it finds one. A migration that stops because development already made part of it runs again one statement at a time, skipping what is already there and logging it; any other error stops the start. The backup restore also checks that the code is new enough for the backup.

## Testing

**Unit** (`tests/unit`, node environment): routes, locales, leads, short codes, admin labels, hosting settings, the diagnostics settings check and log buffer, startup migrations, crops, photo tags, and AI translation (fields, prompt, settings, and both services against a local stand-in).

**End to end** (`tests/e2e`): runs against its own site on port 3100, started by `scripts/e2e-server.sh` unless `BASE_URL` is set: a dev server with its own database (`idp_e2e` on the local PostgreSQL, created when missing, or `E2E_DATABASE_URI`), uploads and backups (`.e2e/`), filled by `scripts/seed.ts`, and pointed at a stand-in translation service on port 3199 (`tests/e2e/mock-translator.mjs`, which marks each text `[EN]` or `[ZH]`), never a real one. Never port 3000 or the `idp` database: the tests sign in, change site-wide settings, add and delete projects and make backups, and they used to do it to the site `./start.sh` runs. Next.js allows one dev server per folder, so stop `npm run dev` first. The browser locale is `ru-RU`, otherwise the proxy would redirect to `/en`. `global-setup.ts` creates one admin per Playwright project, because Payload keeps sessions on the user row and concurrent logins as one user would drop each other.

| Project | Runs |
|---|---|
| `desktop` (1440×900), `phone` (Pixel 7) | All specs except below |
| `intro-options`, `home-name`, `logos` | Only their own spec, after the two above, because they change site-wide settings |

**Before finishing a change**: `npm run lint`, `npm test`, the related e2e spec, and `npm run build` if it touches routes, config or schema.

## Scripts

Run TypeScript ones with `npx payload run <file>`. All import scripts are additive and safe to re-run.

| Script | Does |
|---|---|
| `scripts/seed.ts` | Sample content marked `[Пример]`, with grey photos |
| `scripts/fill-pages.ts` | Legal drafts (`legal-drafts.ts`) and press articles |
| `scripts/import-studio.ts` | Real studio content from `../content-source` |
| `scripts/import-archive.ts`, `run-archive-import.sh` | Archived id-proekt.com and get-together.ru content |
| `scripts/backup.sh`, `restore.sh`, `verify-backup.sh`, `schedule-backup.sh` | See BACKUP.md |
| `scripts/check-image.sh` | Builds the site's and database's images and checks they start the way hosts run them. Needs Docker |

## Known gaps

- `POST /leads` has no rate limiting or spam protection, and leads send no notification; staff read them in the admin.
- AI translation is checked against a stand-in only: a real GigaChat key has to be tried on the host. Translation tasks live in memory, so a restart loses their progress (saved languages stay saved).
- Placeholders in `lib/site.ts`: Facebook URL. The map point and legal drafts need checking.
