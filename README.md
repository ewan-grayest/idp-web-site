# ID project website

Next.js 16 + Payload CMS 3 + PostgreSQL, one app and one Docker image.
Source: https://github.com/ewan-grayest/idp-web-site. Requirements and component coverage: [SPEC-COMPLIANCE.md](SPEC-COMPLIANCE.md).
Personal data law (152-ФЗ) and what is left to do outside the code: [PERSONAL-DATA.md](PERSONAL-DATA.md).
Architecture overview: [docs/architecture.svg](docs/architecture.svg).

![Architecture](docs/architecture.svg)

## Specification implementation (v0.2.0)

| Spec | Where |
|---|---|
| Design tokens (slide 0, design system v0.1) | `src/styles/tokens.css` |
| 17 page roles and permalinks | `src/lib/routes.ts` |
| 0.1 Header: logo (the round «ID» mark, or a file uploaded in site settings, with an optional light version for the slate header), section title, phone, enquiry + consent, search | `src/components/shell/Header.tsx`, `src/components/shell/LogoImage.tsx`, `src/lib/logo.ts` |
| 0.3 Footer | `src/components/shell/Footer.tsx`, links in `src/lib/site.ts` |
| 1 Home: opposing sliders 1.2/1.3 of the projects ticked for Home (name unless switched off per project or for every slide in site settings, «Смотреть проект», ‹ ›, one progress segment per project, «Пауза» on hover, swipe on phones), floating logo 1.1 (opens Studio; the round «ID» mark, or a file uploaded in site settings); the promo video opens the site: it plays over Home when a visit begins there, and never when Home is reached from another page (`/?intro` replays it) | `src/components/home/HomeSliders.tsx`, `src/app/(frontend)/[locale]/page.tsx` |
| 2 Promo video: a list uploaded in the admin (Студия → Промо-видео), one video per showing, in turn; each with an optional vertical version for phones and a file per language; a wordless placeholder clip until then; its first frame or a chosen image until it starts; its end, Close, Escape or a click on it go Home; `/promo` is not in the menu | `src/components/promo/PromoVideo.tsx`, `src/lib/promo.ts`, `public/promo-placeholder.*` |
| 3 Studio and team: mission, team strip with an open card (photo, quote, link to Person), history timeline, online journal, map and address, company enquiry, partner tiles | `src/app/(frontend)/[locale]/studio`, `src/components/studio/`, `src/globals/Studio.ts`, `src/collections/Issues.ts` |
| 4 Person: wide photo, role, name (header title), quote, interests, achievements timeline, their projects and tags, "ask me" enquiry | `src/app/(frontend)/[locale]/team/[slug]`, `src/components/person/`, `src/lib/person.ts` |
| 5 / 8 / 16 Project page: strip + viewer with shop hotspots, author, tags, concept/preview/process, sharing + short links, achievements timeline, enquiry CTAs, recommendations | `src/app/(frontend)/[locale]/projects/[kind]/[slug]`, `src/components/project/` |
| 7 / 9 / 17 All projects of a kind: tag filter (up to 5 tags, «Выбрать» applies, `?tags=a,b` in the address), grid with an orange hover veil and the project name, «Узнать ещё больше о проектах» enquiry | `src/app/(frontend)/[locale]/projects/[kind]/page.tsx`, `src/components/collection/`, `getCollection` in `src/lib/projects.ts` |
| 6 Partners and Get-Together: scheme text, logo buttons that pick a partner (its text, «Как получить», photo, discount, projects and tags; `/partners#slug`), map and partnership contacts, enquiry | `src/app/(frontend)/[locale]/partners`, `src/components/pages/PartnersView.tsx`, `src/collections/Partners.ts` |
| 10 Press «О нас пишут»: sideways slider of wide photos (own or the project's), source and date, opens the article | `src/app/(frontend)/[locale]/press`, `src/collections/Press.ts` |
| 11 / 13 / 14 Lifestyle, Careers, Legal: vertical timeline (newest on top) beside the picked entry's title, photos and text; `#slug` opens an entry; 11 adds sharing; 14 starts with the company details (Студия → Реквизиты) | `src/components/pages/EntriesPage.tsx`, `src/collections/entries.ts` |
| 12 / 15 Payment, Media and PR: one admin text each (Тексты страниц) and «Вернуться» | `src/components/pages/TextPage.tsx`, `src/globals/PageTexts.ts` |
| Reusable timeline (3.3, 4.2, 5.8), section rise motion, header title per section | `src/components/shared/` |
| Leads (enquiries) stored in Postgres | `src/collections/Leads.ts`, `POST /api/v1/leads` |
| 152-ФЗ: consent boxes never pre-ticked or remembered, separate publication consent for reviews, «Журнал согласий» (time, IP, browser, wording, document versions; read-only, kept at least a year), cookie notice, Yandex map only after consent, no Google Maps or Facebook widget, policy linked on every page | `src/collections/Consents.ts`, `src/lib/consentLog.ts`, `src/lib/privacy.ts`, `src/components/shell/CookieNotice.tsx`, [PERSONAL-DATA.md](PERSONAL-DATA.md) |
| Dark/light switch (design tokens v1.0): follows the system setting, remembers the visitor's choice; Home, Promo and the photo viewer stay dark | `src/styles/tokens.css`, `src/lib/theme.ts` |
| Languages: Russian (default, `/studio`), English (`/en/studio`), Chinese (`/zh/studio`); switch in the header, footer and on Home; translatable content with Russian fallback | `src/i18n/`, `src/proxy.ts`, `localization` in `src/payload.config.ts` |
| Site menu (not in the spec; added 2026-10-25 when Ewan found no navigation): the last button at the right of the header opens every section, contacts, languages and the theme switch, while the ID logo leads Home; Home has none (Ewan, 2026-10-25; its own button again, Ewan, 2026-11-29) | `src/components/shell/SiteMenu.tsx`, `menuMain` / `menuMore` in `src/lib/site.ts` |
| «Фото и видео» in the admin: thumbnails square or in each file's proportions (switch above the list), any file full screen, tags on files, and «Кадрирование на сайте»: the focal point the site crops around, with what every place on the site shows of the photo | `src/components/admin/media/`, `src/lib/crops.ts`, `src/lib/photoTags.ts` |
| CMS admin, in Russian, English or Chinese; "Open site" and "Log out" always in its top bar, and the account button (top right) opens a menu with the signed-in email, "Account" and "Log out"; side menu grouped as projects and team / site pages / enquiries, files, access; contacts, social links and company details in Студия | `/admin`, `src/components/admin/`, `groups` in `src/collections/labels.ts` |

All 17 page roles use the shared templates. `/team` permanently redirects to `/studio#team`; individual people remain at `/team/[slug]`. Unknown nested URLs return 404. The generated `/sitemap.xml` includes the public routes and entity pages in all three languages.
Legal drafts and the press articles found online load with `npx payload run scripts/fill-pages.ts` (safe to re-run). `REFRESH_DRAFTS=1` also replaces legal documents still marked «[Черновик» with the current drafts.
Components carry their spec IDs in `data-spec` attributes. Shared project and collection templates use the reference IDs from pages 5 and 7; the outer `data-spec` identifies the actual page role (5/8/16 or 7/9/17). Add `?ids=1` for existing inline badges, and inspect `data-spec` for the full traceability surface.

## Run the site in the local environment (Docker)

1. Install and open **Docker Desktop** (free for personal use and small businesses) and wait until it says it's running.
2. In Terminal, in this folder: `./start.sh`

The first start builds the site, which takes a few minutes. It then answers at http://localhost:3000; run `./start.sh --open-browser` to have it opened for you.
The admin panel is at http://localhost:3000/admin, and the first visit asks you to create an account.
Your data (database, uploaded photos, backups) is kept between restarts in persistent Docker volumes (see "Where the data is kept").

- Stop: `docker compose stop`. Start again: `./start.sh`, which also rebuilds after code changes and then removes the old image versions and build cache this leaves behind, to keep disk space free. Volumes are never touched.
- Logs: `docker compose logs -f app`
- Settings live in `.env` (created on first start). After changing the site address there, run `./start.sh` again.
- The site answers at localhost and on the local network. To keep it to localhost, change the port in `docker-compose.yml` to `'127.0.0.1:3000:3000'`.

## Where the data is kept

Every setup, local or on a server, keeps its data in three persistent Docker volumes, mounted at the same paths in the containers:

| Volume | Holds | Inside the containers |
| --- | --- | --- |
| `media` | Uploaded photos and videos | `/data/media` (site) |
| `backup` | Backups, from the admin and from `scripts/` | `/data/backup` (site) |
| `db` | Database files (PostgreSQL 16) | `/data/db` (database) |

Docker names them after the compose file's folder: `site_media`, `site_backup`, `site_db` in the local environment,
`deploy_media`, `deploy_backup`, `deploy_db` on the server (`docker volume ls` lists them). They survive stopping, rebuilding
and `docker compose down`, and are never deleted unless you delete them. They need no folder shared with Docker Desktop.

- Backups: make, download and restore them in the admin («Резервные копии»), or with the scripts in [BACKUP.md](BACKUP.md).
  `scripts/get-backup.sh --latest` copies the newest one out of the volume into the current folder.
- `npm run dev` runs outside Docker and can't open the volumes: it keeps uploads in `media/` and backups in `backups/` in
  the site folder, and uses the database container through `DATABASE_URI`.

**Data from before 2026-11-08** sits in the volume `pgdata` (or the folders once set as `MEDIA_DIR` and `PGDATA_DIR`), the volume `backups` (`BACKUPS_MOUNT`) and in
`backups/`. `./start.sh` notices and stops. Copy it into the volumes, then start again; the old copies stay until you delete them:

```bash
scripts/move-data.sh
```

On the server: `scripts/move-data.sh --prod`.

## Backups

Full backup (database and uploaded media) and restore, for the local dev site and production: see [BACKUP.md](BACKUP.md).
In the admin: «Резервные копии» (`/admin/backups`) makes, checks, downloads, uploads, restores and deletes backups.
In Terminal: `scripts/backup.sh`, `scripts/restore.sh <backup name>.tar`; nightly: `scripts/schedule-backup.sh on` (add `--prod` on the server).


## Develop with live reload

Needs Node 20.9+ and Docker (for the database only).

```bash
cp .env.example .env          # then set PAYLOAD_SECRET to a long random string
docker compose up -d db       # only the database (stop the full stack first: docker compose stop app)
npm install
npm run dev                   # http://localhost:3000, admin at /admin
```

The first visit to `/admin` asks you to create the first editor account.
For sample content (clearly marked [Пример], grey placeholder photos): `npx payload run scripts/seed.ts`,
then open `/projects/residential/sample-loft` and `/projects/public/sample-cafe` (and `/en/…`, `/zh/…` for the sample translations).
Tick «Показывать в слайдере на главной» on projects (Проекты in the admin) to replace the numbered placeholder slides: public projects go left, residential right, ordered by «Порядок на главной». Untick «Показывать название на слайде главной» to leave a project's name off its slide (on by default), or switch every slide at once in «Настройки сайта и интеграции» → «Главная»; the title stays required, since the project page and lists use it.

## Checks

```bash
npm run lint        # TypeScript
npm test            # unit tests (Vitest)
npx playwright install chromium && npm run test:e2e   # browser tests, desktop + phone; the intro video settings tests run last, on their own
npm run build
```

The browser tests start their own site on port 3100, with their own database (`idp_e2e`, created on the local PostgreSQL when missing), uploads and backups (`.e2e/`), and sample content. They never touch the site `./start.sh` runs on port 3000. Stop `npm run dev` before running them: Next.js allows one dev server per folder.

## Schema changes

The database schema changes only through migrations, in development too: run `npx payload migrate:create <name>` after changing a collection or global, then restart `npm run dev`.
Every start, local or on a host, applies the migrations not yet in the database.

## Languages

- Interface texts (buttons, menus, forms, page titles) live in `src/i18n/dictionaries/` — one file per language,
  with the same keys as `ru.ts` (a unit test checks nothing is missing). The Chinese file is a draft: have a native speaker review it.
- Content (projects, people, studio texts, tags, journal issues, photo descriptions) is translated in the admin:
  pick the language in the top bar ("Локаль") and fill in the fields. Russian is required; anything not yet translated
  shows in Russian on the other-language pages.
- Pages in `src/app/(frontend)/[locale]/` get the language from the address. Use `Link` from `@/i18n/Link` for internal links,
  `useI18n()` in client components and `getT()` / `getLocale()` in server code.
- Adding a language: its code in `src/i18n/locales.ts`, a dictionary file, its admin language in `payload.config.ts`, then `npx payload migrate:create`.
  «Перевести» (below) offers it at once.

### AI translation

«Перевести», beside «Сохранить» on every entry with translatable texts (projects, people, tags, partners, journal, press,
lifestyle, careers, legal documents, social posts, photo descriptions, «Наша команда» and «Тексты страниц»), fills the
other content languages from the one being edited:

1. Fill in and save the entry in one language (usually Russian), with «Язык контента» on that language.
2. «Перевести» → tick the languages to fill (all the others are ticked; a language added later appears by itself) →
   «Только пустые поля» (keeps finished translations) or «Все поля» (replaces them, also ones made by hand) → optionally
   a note for the translator («обращение на «вы»», «Солянка не переводить») → «Перевести».
3. The drawer shows each language's progress. When it is done, open each language with its button and read it through:
   it is a machine translation. Legal documents need a lawyer's check in every language anyway.

What changes: text, textarea and rich text fields, also inside photos (product names), achievements and the history,
with bold words and links kept on their words. What does not: photos and videos (a language without its own file keeps
showing the Russian one), links to other entries, slugs, dates, numbers, and texts with no letters, such as «10%».
The saved text is translated, so the button asks to save first; Russian is never changed unless it is a ticked target.
The model gets the site's context (an interior design studio), the page and the place of each text («Project › Main ›
Title»), and keeps names such as ID project and ID Lab.

**Setting it up: GigaChat (default, free).** GigaChat is Sber's model: Russian, so the host in Russia reaches it, and free
for individuals within the yearly Freemium tokens, which are ample for a site this size. Foreign free services are no
option from a Russian server: Gemini refuses Russia and OpenRouter left it in June 2026.

1. Sign in with Sber ID at [developers.sber.ru/studio](https://developers.sber.ru/studio), create a GigaChat API
   project and open its settings.
2. Copy its «Authorization key» (Ключ авторизации: a long Base64 string, not the Client Secret).
3. Set `TRANSLATE_API_KEY` to it on the host (the panel's variables, or `deploy/.env`) and in `.env` for `npm run dev`,
   then recreate the container. «Обслуживание» → «Диагностика» shows the settings it uses.

GigaChat's servers use the Russian Trusted Root CA, which the site trusts for GigaChat's requests only
(`src/lib/russianRootCa.ts`, valid until 2032), so nothing needs installing. A business key uses `TRANSLATE_SCOPE`.

| Setting | Value |
| --- | --- |
| `TRANSLATE_API_KEY` | GigaChat's Authorization key, or another service's API key. Empty: translation is off and the button says so |
| `TRANSLATE_PROVIDER` | `gigachat` (default) or `openai`: any service with an OpenAI-compatible `/chat/completions` |
| `TRANSLATE_API_URL` | Where `/chat/completions` is. Default for GigaChat `https://gigachat.devices.sberbank.ru/api/v1`; required for `openai` |
| `TRANSLATE_MODEL` | Default for GigaChat `GigaChat-2-Max`; required for `openai` |
| `TRANSLATE_SCOPE` | GigaChat only: `GIGACHAT_API_PERS` (individuals, default), `GIGACHAT_API_B2B` or `GIGACHAT_API_CORP` (businesses) |

**Another service** (`TRANSLATE_PROVIDER=openai`), for example YandexGPT (`TRANSLATE_API_URL=https://llm.api.cloud.yandex.net/v1`,
`TRANSLATE_MODEL=gpt://<folder id>/yandexgpt/latest`, paid after a trial grant), Cloud.ru Foundation Models, DeepSeek,
or Ollama on a computer of your own (`http://<host>:11434/v1`, no key needed). Mind where it is: from a Russian host,
foreign services may be unreachable, and the texts sent include team members' names.

One translation runs at a time (GigaChat's free tier answers one request at a time); a long legal document takes a few
minutes per language. A task's progress lives in the site's memory, so a restart loses the drawer's view of it (the
languages it already saved stay saved).

## Server hosting

Development runs in the local environment (`./start.sh`). Production is a Docker host; the release steps are in [deploy/README.md](deploy/README.md).

One image runs on any Docker host. Everything specific to a host (address, secrets, database, folders) comes in as settings when the container starts, so moving hosts or changing address needs no rebuild. The site and its database always run in separate containers: the image holds no database. Pick the setup that fits:

| The host gives you | Use | Database | HTTPS |
| --- | --- | --- | --- |
| A server with Docker, and ports 80 and 443 free | `deploy/docker-compose.prod.yml`, steps in [deploy/README.md](deploy/README.md) | `postgres:16` container | Caddy, included |
| Docker with its own proxy and HTTPS: a hosting panel, or nginx on a shared server | `deploy/docker-compose.behind-proxy.yml` | `postgres:16` container | The host |
| Containers built from Dockerfiles in a panel, and persistent storage (Dockhost, for one) | "Containers on a hosting platform" below | A container built from `deploy/db/Dockerfile` (`postgres:16`), or the host's PostgreSQL 16 | The host |

**Not supported:** hosts that keep no files between deploys, such as serverless containers. Uploads and the database live on disk, so they would disappear.

### Containers on a hosting platform

Two containers, both built from the GitHub repository `ewan-grayest/idp-web-site`, so this works on hosts that only build Dockerfiles and can't run a ready image such as `postgres:16`. Create the database first.

1. **Database:** a container named `db`, built with the Dockerfile path `deploy/db/Dockerfile`. It copies nothing from the repository, so any build context works (`.` or `deploy/db`). It is `postgres:16` with `PGDATA=/data/db`, `POSTGRES_USER=idp` and `POSTGRES_DB=idp` already set, so its one setting is `POSTGRES_PASSWORD` (`openssl rand -hex 32`, which needs no escaping in the address). Mount a persistent disk at `/data` (an SSD if the host offers a choice); without one the container stops and says so. Port 5432, inside the project only: give it no domain or public port. Turn off building it on every push: it needs building again only when `deploy/db/Dockerfile` changes. The disk must keep file owners and permissions and support file locks, as the host's own PostgreSQL recipe does on Dockhost; a shared network folder often doesn't, and PostgreSQL then refuses to start.
   A host that runs images can use `postgres:16` instead, with `PGDATA=/data/db`, `POSTGRES_USER=idp` and `POSTGRES_DB=idp` set. The host's managed PostgreSQL 16 works too (see "What the host must provide").
2. **Site source:** the same repository, Dockerfile path `Dockerfile`, build context `.`, no build arguments.
3. **Site storage:** one persistent disk at `/data`, which holds `/data/media` (uploads) and `/data/backup` (backups). Two disks at those two paths work too.
4. **Site settings:** `DATABASE_URI=postgres://idp:<POSTGRES_PASSWORD>@db:5432/idp`, where `db` is the database container's name, which hosts such as Dockhost use as its address inside the project. Then `PAYLOAD_SECRET` and `NEXT_PUBLIC_SITE_URL`; see "Required settings".
5. **Port and health check:** the site listens on 3000, or on `PORT` if the host sets one. Give it the domain and HTTPS. The health check path is `/api/health`. Allow 2 minutes for the first start.
6. **Deploys:** one copy of the site; it applies migrations on start. Open `/admin` and create the first editor account straight away. Releases redeploy the site only.

**The panel's other fields:** leave them empty in both containers. Both images start as root, give their disk to their own user, then drop to that user.

| Field | Site | Database |
| --- | --- | --- |
| Entrypoint («Точка входа»), command («Команда выполнения») | Empty. A replaced entrypoint skips the settings check, handing the disk to the site's user, and starting the site again after a restore from the admin | Empty. A replaced entrypoint skips the disk check |
| Init commands («Команды инициализации») | Empty. The site applies migrations itself when it starts, and the image has no Payload command line to run them | Empty |
| UID and GID | Empty | Empty |
| Only if the host insists on a UID and GID | An init command run as root («Выполнить команды от пользователя root»): `chown -R <UID>:<GID> /data` | An init command run as root: `mkdir -p /data/db && chown -R <UID>:<GID> /data/db && chmod 700 /data/db` |
| Network disks («Сетевые диски») | One at `/data` | One at `/data`, of its own |
| Replicas | 1 | 1 |

**Moving existing content in:** in the local environment's admin, make a backup in «Резервные копии» and download it. Upload it in the host's admin and restore it. The site restarts by itself; sign in with an account from the backup.

`.env.hosting.example` lists both containers' settings ready to copy into a hosting panel.

**To build elsewhere** and push the image, add `--platform linux/amd64` when the host's processor differs from the one building:

```bash
docker build -t <registry>/idp-site .
```

```bash
docker push <registry>/idp-site
```

### Behind your own proxy

Fill in `deploy/.env`, or enter the same settings in the panel and point it at the file:

```bash
docker compose -f deploy/docker-compose.behind-proxy.yml --env-file deploy/.env up -d --build
```

The site is then on `127.0.0.1:3000`. Set `APP_BIND` to change that, for example `8080` for all interfaces. Use backups from the admin («Резервные копии») in this setup, because `scripts/restore.sh` expects `docker-compose.prod.yml` and would also start Caddy.

### Checking the image before a new host

This builds the image with no build arguments, and the database's image from `deploy/db/Dockerfile` with either build context. It runs them as a hosting platform does: the site and the database side by side, with storage at `/data/media`, `/data/backup` and `/data/db`, and the database given only its password and one disk at `/data`. There it works the site like an editor: it uploads a photo, and makes, checks and restores a backup through the admin's API. Then it replaces both containers on the same storage and checks nothing was lost, and restores that backup on a new, empty site, as when moving to a new host. It also checks that the database refuses to start without a disk and starts on a disk mounted straight at `/data/db`, and tries `postgres:16` as the compose files run it, there as a managed-style database with TLS and its own certificate, and a host that forbids root. It uses throwaway containers and volumes and touches no real data. Add `--platform linux/amd64` when the host's processor differs from the local environment's:

```bash
./scripts/check-image.sh
```

### Required settings

All are read when the container starts: change one and recreate the container (`up -d`), with no rebuild. The `NEXT_PUBLIC_` prefix is a leftover in the names and has no effect on when they are read.

| Setting | Value | If it is wrong |
| --- | --- | --- |
| `PAYLOAD_SECRET` | Long random string (`openssl rand -hex 32`). Keep it unchanged | Empty: the container stops and says so. Changed: everyone must sign in again |
| `DATABASE_URI` (or `DATABASE_URL`) | `postgres://user:password@host:5432/idp`, with special characters in the password URL-encoded. The compose files build it from `POSTGRES_PASSWORD` | Empty: the container stops and says so. Wrong: every page fails |
| `POSTGRES_PASSWORD` | The database container, and the compose files in `deploy/`. `openssl rand -hex 32`. PostgreSQL reads it only when it creates the database, so changing it later also needs `ALTER USER` in the database | Every page fails with `password authentication failed` |
| `NEXT_PUBLIC_SITE_URL` | Site address: `https://example.ru` | Empty: links and share addresses point to `localhost`, with a warning in the log |
| `SITE_DOMAIN` | `docker-compose.prod.yml` only. Domain without the scheme: `example.ru` | Caddy can't get a certificate |
| `APP_BIND` | `docker-compose.behind-proxy.yml` only. Where the proxy reaches the site, default `127.0.0.1:3000` | |

The image already sets the rest, so leave these alone unless the host needs otherwise:

| Setting | Value | Why |
| --- | --- | --- |
| `NODE_ENV` | `production` | Any other value skips migrations and lets the app change the database schema by itself |
| `PORT` | `3000` | A host may set its own, and the site follows it |
| `HOSTNAME` | Always `0.0.0.0`, whatever the host sets | Otherwise Next.js listens on the container's name only, so health checks to `localhost` fail |
| `MEDIA_DIR`, `BACKUPS_DIR` | `/data/media`, `/data/backup` | Where every setup mounts the site's storage. The database container's is `/data/db` (`PGDATA`) |
| `BACKUP_MODE` | `prod` | Names of backups made from the admin |

Run every Compose command from the site folder with `-f` and the compose file, and with `--env-file deploy/.env`. Without `--env-file`, the database password comes through empty.

### What the host must provide

- **Storage that survives redeploys:** persistent volumes at `/data/media` and `/data/backup` for the site, `/data/db` for the database. `/app/.next/cache` is optional and only holds resized images. A host set up before 2026-11-08 has them at `/app/media` and `/app/backups`: before deploying, move those mounts to the new paths, or keep them and set `MEDIA_DIR=/app/media` and `BACKUPS_DIR=/app/backups`.
- **PostgreSQL 16,** in its own container (built from `deploy/db/Dockerfile` where the host only builds Dockerfiles) or the host's. The backup tools in the image are version 16 and refuse a newer server. With a managed database, the role must be able to create tables. Restoring from the admin also needs `CREATEDB` and access to the `postgres` database. If its certificate is the provider's own, add `?sslmode=no-verify` to the address, or `self-signed certificate` appears in the log. Traffic stays encrypted, but the certificate isn't checked.
- **Automatic restart:** not needed for a restore from the admin, which ends the site's process on purpose: the container starts it again by itself. Still worth turning on in case the whole container fails.
- **One running copy:** uploads are on one disk and migrations run at start, so don't scale the site to several copies.
- **Health check, if the host asks for one:** `/api/health` answers 200 once the database is readable and 503 otherwise. The first answer also applies migrations, so allow it up to 2 minutes. The image declares this as its Docker health check too.
- **Starting as root:** the image starts as root to give the storage to its own user (uid 100, gid 101), then drops to that user. If the host forbids root, the image runs as the user it is given, and that user must be able to write to the folders. The image's own folders already allow any user in group 0. If the host only forbids changing user, the site stays root and logs a warning.
- **Proxy:** forward to the site's port and keep the original `Host`, or set `X-Forwarded-Host` and `X-Forwarded-Proto`. A mismatch breaks saving in the admin. Allow large request bodies for video and backup uploads. Caddy in `deploy/` already does this.
- **Search engines:** only `deploy/Caddyfile` sends `X-Robots-Tag: noindex`. Behind any other proxy the site can be indexed from the first day, unless that proxy sends the header.
- **Network for Caddy:** ports 80 and 443 open and the domain's DNS pointing at the server, so Caddy can get its certificate.
- **Network for building:** Docker Hub, the npm registry and the Alpine package servers. Where Docker Hub is blocked, set `registry-mirrors` in the Docker daemon's settings, or build elsewhere and push the image.
- **Disk and memory:** keep about 20 GB free beyond the database and media, and about 2 GB of memory (or swap) for the build. A smaller host can run an image built elsewhere. These are rules of thumb: rebuild leftovers filled about 21 GB in the local environment.
- **Clean-up after each rebuild:** `docker image prune -f && docker builder prune -f`. Data folders and volumes are not touched. `./start.sh` does this locally, `deploy/` does not.

### Diagnostics page

Admin → «Обслуживание» → «Диагностика» (`/admin/diagnostics`) shows in one place what usually takes a look at the host's panel: every setting above with what is missing or wrong, whether the database answers and its migrations are applied, whether the upload and backup folders are writable and how much disk is free, whether the backup tools work, how old the latest backup is, and the site's latest log lines. «Скопировать отчёт» copies all of it as text, with the secret and passwords hidden, ready to send to the developer. Log lines are kept since the last start only; when the site doesn't start at all, the host's log is still the place to look.

When the admin page can't be reached, run `scripts/container-diag.sh` inside the site container instead: with `deploy/`, `docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env exec -T app sh < scripts/container-diag.sh` from the site folder; on a hosting platform, copy the file into the container's console and run `sh container-diag.sh`. It checks the settings, the site's answers from inside, the database and its migrations, the folders and disk, and the network to the database, and saves the report to `/tmp/diag.txt` with secrets hidden.

### "A server error occurred. Reload to try again."

This is the generic Next.js page for any exception on the server. The root layout reads the CMS on every page, so a problem with the settings or the database takes down the whole site, and the reason appears only in the logs. On a hosting platform, read them on its log page. With `deploy/`:

```bash
docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env logs --tail=100 app db
```

```bash
df -h && docker system df
```

In the local environment, use `docker compose logs --tail=100 app db`.

| In the log | Cause | Fix |
| --- | --- | --- |
| `Can't start: the setting ... is empty` | The setting is empty, or the settings file is empty or wasn't loaded. The container stops and restarts | Set it and recreate the container. `up -d` is enough, no rebuild |
| `cannot connect to Postgres` | Wrong `DATABASE_URI`, or the database is down or still starting | Check the address and the `db` log |
| `wrong ownership`, `invalid permissions` or `could not lock` from PostgreSQL | The database disk doesn't keep owners and permissions or support locks, as with many network folders | Use a block volume for `/data/db` |
| `Cannot start: /data/db is not on a persistent disk` (database built from `deploy/db/Dockerfile`) | The database container has no persistent disk, so its data would be lost on the next deploy | Mount a disk at `/data` in the database container |
| `initdb: error: directory "/data/db" exists but is not empty` | The database disk has other files. The image from `deploy/db/Dockerfile` clears an empty `lost+found` by itself | Mount the disk at `/data` instead, so `/data/db` is an empty folder inside it |
| `password authentication failed` | `POSTGRES_PASSWORD` changed after the database was created | Restore the old value or run `ALTER USER` |
| `No space left on device`, `PANIC` in the `db` log | Disk full, which stops PostgreSQL | Run the clean-up above, then restart. Never prune volumes |
| `self-signed certificate` | A managed database uses the provider's own certificate | Add `?sslmode=no-verify` to `DATABASE_URI` |
| `Error running migration` (the app keeps restarting), `relation` or `column ... does not exist` | The database doesn't match the code, for example a table changed by hand or by code from another branch | Restore a backup, or repair the failed migration |
| `Removed the mark development leaves in the database` | Older code ran `npm run dev` or a script against this database | Nothing: the site removed the mark itself, see below |
| `statements were already in the database, made by development, and were skipped` | The same, and that code had already made part of a migration | Nothing: the site applied the rest of it |
| `Invalid Server Actions request` | The proxy changes `Host` | Fix the proxy headers |

**Pages just hang with no error, on an older version:** the database was used by `npm run dev` or `npx payload run`, or restored from a backup of one. Development used to change the schema by itself and leave a mark (`payload_migrations`, batch -1), and production then waited for a terminal answer that never came. The current version removes the mark on start, and a migration that development had already made in part runs again, skipping what is already there. Development no longer changes the schema by itself. Still, never point `npm run dev` at the hosted database.

## Settings, feeds and reviews

In the CMS, **Site settings and integrations** («Настройки сайта и интеграции») has five tabs: «Главная» (project names on the Home slides: as set on each project, on every slide or on none), «Логотип» (logo files for the header, with an optional light version for the slate header, and for Home; an empty field keeps the «ID» mark there), «Ленты соцсетей» (feeds on or off, the Studio and GT hashtag filters), «Отзывы и VK» (reviews on or off, the network shown first, the VK comments widget and its ID) and «Лимиты» (feed caps: Studio/Person/GT 12, project 3; latest reviews 5; tags in the filter 5). All caps are integers from 1–100 and are enforced on the server. Maps are always Yandex (152-ФЗ); coordinates and zoom remain in Studio → Contacts.

**VK integration is disabled by default**, as requested on 2 November 2026. To enable it, enter a registered public VK site/app ID and enable the switch. The SDK only loads after a visitor opens social comments. The Facebook comment plugin stays off (152-ФЗ), so its app ID is no longer offered. The visitor's selected network is remembered; a recognized social referrer is used as a fallback. Browser login sessions on other domains cannot be inspected.

**Social feeds** stores approved Instagram post URLs, uploaded thumbnails, dates and hashtags. Choose Studio, GT, a person or a project; only published posts for that entity appear, newest first, within its configured cap. This curated feed works without an API token. Automatic Instagram synchronization requires a separately authorized provider; it is not enabled or represented as a live account connection.

**Reviews** stores project-specific reviews with moderation. Anonymous reviews require consent and cannot set their own approval status. Only approved reviews are public; origin URLs and consent are readable by staff only. Local website reviews are not automatically posted to VK/Facebook. Once configured, the optional provider widgets handle their own sign-in and comments. Live provider behavior requires a registered domain/app and provider acceptance testing.

Project and blog sharing use stable `/p/<code>` redirects. Existing blog entries receive short codes during migration. Facebook is `.1` and VK is `.2` under both `5.7` and `11.2`, matching the specification.

## Versioning and source control

Use the configured `origin`: `https://github.com/ewan-grayest/idp-web-site.git`. Work is merged into `main`.

The version lives in `package.json` and shows in the site footer. Commits don't need a version change: bump it only when deploying a release (`npm run version:patch`, or `version:minor` / `version:major`), commit, then deploy as in [deploy/README.md](deploy/README.md).

## Verification against isolated data

The task's verification uses a separate database named `idp_spec_qa`; it never adds sample projects or test enquiries to the running site's database.

```bash
# create idp_spec_qa in the local PostgreSQL container first
DATABASE_URI=postgres://idp:idp@127.0.0.1:5432/idp_spec_qa npx payload migrate
DATABASE_URI=postgres://idp:idp@127.0.0.1:5432/idp_spec_qa MEDIA_DIR=/private/tmp/idp-qa-media npx payload run scripts/seed.ts
DATABASE_URI=postgres://idp:idp@127.0.0.1:5432/idp_spec_qa MEDIA_DIR=/private/tmp/idp-qa-media NEXT_PUBLIC_SITE_URL=http://localhost:3001 npm run dev -- --port 3001
# in another terminal, with that preview running:
DATABASE_URI=postgres://idp:idp@127.0.0.1:5432/idp_spec_qa MEDIA_DIR=/private/tmp/idp-qa-media npx payload run scripts/verify-spec.ts
```

The verifier creates marked fixtures only in that database and exercises page roles, caps, direct-URL filtering, map selection, consent, review moderation, private lead access, short URLs and sitemap behavior. It restores the default settings when done.

## Content and scope decisions

- The attachment contains inconsistent page references. The 17-role page map takes precedence: legal and consent documents are on 14, media/PR on 15, product design projects (formerly archive) on 16/17 under ID Lab. Shared template element IDs remain those printed in the spec.
- Fonts must be free (Ewan, 2026-11-11): under a licence that allows commercial use and serving the files from the site itself, and served from the site, never a font service. From 2026-11-11 the site used Roboto throughout, as in the spec, with body text at its 10pt.
- The editorial studio design (Ewan, 2026-12-10), after a design guide of a creative-workbench site, with none of that site's name, logo, artwork or content. Serif titles in Source Serif 4 over Inter text, body at 16px; both are under the SIL Open Font License 1.1 and self-hosted as variable fonts (`@fontsource-variable/source-serif-4`, `@fontsource-variable/inter`), and Roboto was removed. Chinese uses the visitor's system Song or sans font. Colours: slate `#303b4b` for the header, footer and opening bands, white and cool grey `#ebedee` for the pages, orange for actions and markers, and one electric-blue band (`#1465ff`, the way to the studio) per page at most; the green `#8dc63f` is gone. White on the guide's orange `#f4511c` is only 3.5:1, so buttons and veils with text use `#d4410e` (4.6:1) and the brighter orange stays for underlines, dots and drawings. Orange buttons with 6px corners replace the grey caps text actions; photos and sheets get 10px corners, gallery cards 24px. The dark theme is a deeper slate. Studio opens on slate under the header, its journal is a slate gallery of rounded cards and «Как нас найти» (also on Partners) is the blue band. Studio, project pages and project lists end with a closing call: a white panel with a heading, one line and the enquiry button on a dotted grey stage, with original geometric characters drawn in SVG (`src/components/shared/ClosingCall.tsx`). The header logo and the Home logo are a round mark with an orange dot. The footer shows its column titles. Tokens are in `src/styles/tokens.css`; `docs/design.md` describes the whole design.
- Logo `1.1` on Home opens Studio `/studio` (Ewan, 2026-10-25; the spec opens the promo video, which plays over Home by itself and stays at `/promo`). The 2026-11-02 spec pass had turned it back to `/promo` by mistake; restored 2026-11-21. Logo `0.1.1` at the top left of the header leads Home, as in the spec, and the site menu has its own button, the last at the right (Ewan, 2026-11-29; the logo opened the menu until 2026-11-02 and again from 2026-11-11 to 2026-11-29). Header/footer are hidden on Home/Promo, with the full footer elsewhere, including ID Lab.
- A visit to a Russian (unprefixed) address follows the browser's language (Ewan, 2026-10-26), although the spec asks for no automatic redirect: the visitor's most preferred of Russian, English and Chinese. A browser that names none of them, or no language at all, gets English (Ewan, 2026-11-12; until then no language kept Russian). A language picked with the RU · EN · 中 links is remembered for a year and wins over the browser. `src/proxy.ts`, `browserLocale` in `src/i18n/locales.ts`.
- The optional first-visit video remains controlled by the existing Studio promo switches. `/promo` always provides a replayable presentation. The uploaded film is preferred; a labeled placeholder is used when none is supplied.
- The promo video opens the site: video first, then Home (Ewan, 2026-11-29). It plays over Home only when Home is the first page of the browser session; Home reached from any other page of the site (header logo `0.1.1`, the menu, the footer, Back) opens without it, and so does Home after a visit that began on another page. Every page marks the visit as begun (`noteVisitBegun` in `src/lib/visits.ts`, the `idp-intro-session` cookie); until then the cookie was set only once the video had shown, so a visit that began elsewhere got the video on its way to Home. Logo `1.1` on Home only opens Studio, and the menu no longer links to `/promo` (the page itself and `/?intro` remain for anyone with the address).
- The promo video, over Home on the first visit and at `/promo`, gives way to Home when it ends, is closed (Close, Escape) or is clicked (Ewan, 2026-11-12; until then a click paused it, a double click closed it, and `/promo` stayed put at the end). While it is stopped (autoplay off, refused by the browser, or paused by the browser), a click anywhere on it starts it, as the play button does; a double click counts as one click. The click that turns the sound on, which the hint asks for, keeps it playing. Home does not play it by itself again in that browser session. `src/components/promo/PromoVideo.tsx`.
- Until the promo video starts, it shows its first frame or, picked under Студия → Промо-видео → «Фон до начала видео» (for each video since 2026-12-08), an image: JPG, PNG, WebP or a moving GIF (Ewan, 2026-11-12). Visitors who ask their system for less motion see the GIF's first frame. The first frame needs no upload: the video's address asks for a start time (`#t=0.001`) so Safari on iPhone draws it too; the image covers the screen and fades out once the video plays. `src/lib/promo.ts`.
- Several promo videos (Ewan, 2026-12-08). Студия → Промо-видео holds a list, and each showing, over Home, at `/promo` or at `/?intro`, plays the video after the one this browser showed last, round and round. The `idp-promo` cookie keeps that video's row for a year; a video since hidden («Показывать» off) or removed is skipped, and the list then starts again. Each video may have a vertical version, which screens taller than wide play: the browser picks it from the video's sources (`<source media>`), so browsers that ignore that (before Chrome and Firefox 120) and a phone turned once the video has begun keep the landscape video. Each video may have a file per language: a language without its own video plays the Russian one with the Russian vertical version, and a language's own video plays only with its own vertical version, never the Russian one. Each video has its own «Фон до начала видео»; «Показывать на главной при первом визите», autoplay and sound apply to all. The one video uploaded until then became the first in the list, with its background (migration `20261208_202042_promo_videos`). Playing the videos one after another was offered and not wanted. `src/lib/promo.ts`, `src/lib/studio.ts`.
- “Up to seven” in `5.1` means at most seven visible presentation frames on desktop, with horizontal scrolling for the unlimited `5.1.1` items. Mobile shows fewer frames.
- Feed and review sections need approved CMS content. Missing studio photos/text are editorial content to fill in the CMS; development fixtures are clearly marked and are not production content.
- ID Lab 0.3.7 in the footer opens `/id-lab`, the product design projects (Ewan, 2026-11-05). Checkout, job application forms and reward accounting are out of scope.
- The admin carries no spec numbers anywhere: tabs, field labels and hints, so «Миссия», not «Миссия 3.1», and «Показывать в слайдере на главной», not «… (1.2 / 1.3)» (Ewan, 2026-11-05).
- Archive projects became product design («Предметный дизайн») and the archive kind is gone (Ewan, 2026-11-05). Product design projects are listed on the ID Lab page, `/id-lab` (pages 16/17), linked from the footer's ID Lab 0.3.7 but not from the menu; old `/projects/archive` addresses redirect there. They never appear on the Home sliders.
- Every project has «Публиковать на сайте», on by default (Ewan, 2026-11-05). Off, it stays in the admin only: the site, its search and the public API leave it out, links and cards pointing to it disappear, and its address and short link give a 404. Signed-in staff still open it through «Предпросмотр», with a note that it is unpublished.
- «Показывать название на слайде главной» is one switch for all Home slides, under Главная in the admin; it replaced the tick on each project (Ewan, 2026-11-05). It starts on, so slides whose project had the name switched off show it again until the switch is turned off. Replaced on 2026-11-12, see below.
- Project names on the Home slides (Ewan, 2026-11-12): each project has «Показывать название на слайде главной» again (on by default, shown once «Показывать в слайдере на главной» is ticked), and «Настройки сайта и интеграции» → «Главная» overrides every project at once: «Как задано в каждом проекте» (the default), «Показывать на всех слайдах» or «Скрывать на всех слайдах». The «Главная» global is gone; a site that had its switch off starts on «Скрывать на всех слайдах», so nothing changes on the site until someone picks otherwise.
- «Настройки сайта и интеграции» is laid out in tabs, with every field named and explained in Russian, English and Chinese (Ewan, 2026-11-12). It had English-only names, two fields both called «Hashtag» and bare «vk» / «facebook» choices. The unused Facebook app ID is hidden like the map provider, and both stay in the database for older backups.
- Logos can be uploaded (Ewan, 2026-12-10): «Настройки сайта и интеграции» → «Логотип» has «Логотип в шапке» (header `0.1.1` and the site menu), an optional light version (field `headerLogoDark`, «Логотип в шапке для тёмной темы» until the editorial studio design made the header slate in both themes the same day; now «Светлый вариант логотипа в шапке», shown in both themes whenever there is one), and «Логотип на главной» (Home `1.1`). Each place without a file keeps the «ID» mark (a square, a round mark since the editorial studio design), so nothing changes until one is chosen. With only one header file, both themes show it. The header logo stays grey at rest and in colour on hover, 44px high and up to 160px wide (96px on phones). The Home logo keeps the square's lift, 20% growth and reflection, up to 132×280px (96×200px on phones, where it is centred in the room left of the language list rather than across the screen, so a wide logo does not run into it). Files are drawn as `<img>` from the 640px copy made on upload, or as uploaded for SVG, GIF and smaller files (`src/lib/logo.ts`).
- «Создать» beside an admin list's title is a filled button with a plus, 44px tall on touch screens (Ewan, 2026-11-08). Payload's small grey pill looked like the «правда» tags in the table, so adding a project seemed impossible. The style is in `src/app/(payload)/custom.css`.
- `main` and `master` are one history again (Ewan, 2026-11-08): `master`'s work (ID Lab, «Публиковать на сайте», «Главная», the `/data` volumes) was ported onto `main`, which is the branch to work on. Its migration keeps its `master` name, so a database `master` already migrated skips it. `20261108_120000_align_project_schema` then brings any database to the same schema, including one repaired by the short-lived `20261108_083000_restore_projects_after_master`, and does nothing on the rest.
- Data has one layout in every setup, local or remote, compose or a hosting platform (Ewan, 2026-11-08): `/data/media`, `/data/backup` and `/data/db` inside the containers, each a persistent Docker volume (`media`, `backup`, `db`), with no folder on the host. Only `npm run dev`, outside Docker, keeps `media/` and `backups/` in the site folder. The site and PostgreSQL always run in separate containers; this replaced the database built into the image (2026-11-06). The site's container still starts the site again by itself after a restore.
- Hosts that build every container from a Dockerfile, such as Dockhost, get the database from `deploy/db/Dockerfile` (Ewan, 2026-11-08): `postgres:16` with `/data/db` and the `idp` names set, built as a second container from the same repository, so the site's image still holds no database server. It refuses to start without a persistent disk and copies nothing, so it builds with any build context. The compose files keep running `postgres:16` directly.
- Restoring from the admin saves the current state first («До восстановления») only when the confirmation dialog's box is ticked; it is off each time the dialog opens, and the API saves it only for `safety: true` (Ewan, 2026-11-12). Skipping it makes the restore quicker and needs no disk space for the copy. A restore stuck on «Загружаю копию в новую базу» on the host led to this, and to every backup task showing its progress, offering «Остановить» until the switch, and stopping a step that reports nothing for 10 minutes (see BACKUP.md). In Terminal, `scripts/restore.sh` still saves it unless given `--no-safety-backup`.
- The studio phone and the promo video are set in the admin only (Ewan, 2026-11-12): the settings `NEXT_PUBLIC_STUDIO_PHONE` and `NEXT_PUBLIC_PROMO_VIDEO_URL` are gone. An empty «Телефон» shows the number in `src/lib/site.ts`, and with no video uploaded the placeholder clip plays. Old settings files that still carry them are harmless: nothing reads them.
- «Фото и видео» in the admin (Ewan, 2026-11-20): above the list, «Миниатюры» switches between «Квадратные» (as before, 40px) and «По формату файла» (80px high, as wide as the file's proportions allow, up to 240px); each person's choice stays in their browser. Every row, in the list and in the file picker, has a button that opens the file full screen (the original, on a dark ground; arrows, keys or a swipe walk through the list's page; Esc closes; «На весь монитор» hides the browser too). The file's page has the same button. `src/components/admin/media/`.
- Photos are cropped around a focal point (Ewan, 2026-11-20). Every box that covers a photo (Home slides, project strip and stages, cards, author and person photos, partner, press, journal and entry photos, feeds, the promo background) uses `object-position` at the photo's focal point, Payload's `focalX` / `focalY`, so that point is always on screen; photos nobody set keep the centre crop. «Кадрирование на сайте» on a file's page shows the photo with a grid: the frame is the fixed area, which every ticked place shows; hatching is the adaptive area, which only some places or screens show; shaded, only the full screen viewer. The places are the site's boxes at the usual screen sizes (`cropFormats` in `src/lib/crops.ts`), grouped as Главная, Страница проекта, Карточки, Широкие кадры; each also shows in miniature. Drag the point, click the photo or use the arrow keys, then save. Keep `cropFormats` in step when a box on the site changes shape.
- Files can carry the site's shared tags (Ewan, 2026-11-20). Search engines always get them: a project page describes itself and each of its photos in schema.org structured data (JSON-LD), with the photo's tags as its keywords. Visitors see them only when the file's «Показывать теги на сайте» is ticked: under the photo in the project's full screen viewer, each opening the project list of that kind filtered by the tag. So that the link finds the project, the list filter counts the tags a project's photos show as the project's own. `src/lib/photoTags.ts`.
- The site must start on any Docker host (Ewan, 2026-11-05), so one image takes all its settings at start, including `NEXT_PUBLIC_*`, which are no longer build arguments. Hosts that keep no files between deploys stay unsupported, because uploads live on disk and foreign storage services are avoided.
- AI translation of content in the admin (Ewan, 2026-12-14): «Перевести» beside «Сохранить» fills the other content languages from the one being edited, picked per run, with «Только пустые поля» or «Все поля» and an optional note for the translator; languages added later are offered by themselves. The service had to be free and reachable from the host in Russia, so it is GigaChat by default (Freemium tokens for individuals), with any OpenAI-compatible service as the alternative; the choice of GigaChat was the assistant's, open to change. Uploads, including per-language videos, are never copied into another language. See "AI translation" above; `src/lib/translateJobs.ts`.
