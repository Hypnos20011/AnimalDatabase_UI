# Animal Database: Project Handoff

Notes so Leo, or another AI assistant, can pick this project up without re-reading old
conversations. Last updated 2026-12-22, checked against the code in both repos.

---

## 1. What the project is

Leo's personal side project: a public collection of **weird / unusual animals**, live at
https://unusualanimals.duckdns.org. The public name of the site is **Unusual Animals**.

Original vision, from Leo:

- Website with a search function and a filter
- Search by name **or** by characteristics when he can't remember the name
- "Top Searches" panel showing the most frequently searched animals
- Suggestions while typing, with a name and a small matching image
- Click through to a detail view with pictures of the animal
- Detail view with a profile, scientific name and family

All of this is built, plus a home page, collections, compare, quiz, favorites, admin review,
photo licensing, and two extra sections that are still admin-locked by default: Extinct animals
(`/extinct/`) and Research Expeditions (`/game/`).

**Decisions Leo made** (these are his, don't relitigate them):

- C# / ASP.NET Core for the backend (not Java, not NestJS)
- MariaDB for the database
- **Structured filters**, not free-text search only
- Data and business logic first, UI design last
- No Google services: no Google Fonts or other Google-hosted assets
- Wikiwand is a trap: use direct `upload.wikimedia.org` / `thumb.wikimedia.org` image URLs
- Don't change the database schema or data without asking Leo
- The UI is English only

---

## 2. Where everything lives

| Part | Path | Remote (branch `master`) |
| --- | --- | --- |
| Angular frontend | `D:\AnimalDatabaseProject\` | https://github.com/Hypnos20011/AnimalDatabase_UI |
| ASP.NET Core API | `D:\AnimalDatabase.Api\` | https://github.com/Hypnos20011/AnimalDatabase_Server |
| Extinct animals UI | `D:\AnimalDatabaseDinosaur` or `D:\AnimalDatabaseDinosaurSection` | https://github.com/Hypnos20011/AnimalDatabaseDinosaurSection |
| Research Expeditions UI | local game checkout | https://github.com/Hypnos20011/AnimalDatabase_Game_UI |
| Production | https://unusualanimals.duckdns.org, Hetzner VPS | served by the API image |
| Database | MariaDB, locally `localhost:3306`; live MariaDB is inside Docker | none |
| Abandoned Java version | `%USERPROFILE%\Pictures\animal-database-api\` | https://github.com/Hypnos20011/AnimalDatabase |

The four app repos deploy together. The dinosaur and game apps are separate Angular projects,
built into the API image under `/extinct` and `/game`.

### D: is an external SSD

`D:` is an external drive and is sometimes **not plugged in**. If `D:` is missing, stop and ask
Leo to plug the drive back in. Don't rebuild anything.

Git on that drive needs a per-command safe directory:

```powershell
$g = @('-c','safe.directory=D:/AnimalDatabaseProject')
git @g status
$a = @('-c','safe.directory=D:/AnimalDatabase.Api')
git @a -C D:\AnimalDatabase.Api status
```

---

## 3. How to run it

1. Make sure `D:` is mounted and MariaDB is running (`localhost:3306`).
2. **API:** `dotnet run --launch-profile http` in `D:\AnimalDatabase.Api`. It listens on
   `http://localhost:5190`. Swagger is at `http://localhost:5190/swagger` in Development.
3. **Frontend:** `npm start` in `D:\AnimalDatabaseProject`, then open `http://localhost:4200`.
   `/api` is proxied to the API.

After any API change, restart the API in Rider; there is no hot reload set up.

The connection string and admin key live in **dotnet user-secrets**, never in `appsettings.json`
or chat:

```
dotnet user-secrets set "ConnectionStrings:AnimalDatabase" "Server=localhost;Port=3306;Database=animaldatabase;User=root;Password=<password>"
dotnet user-secrets set "Admin:ApiKey" "<key>"
```

Optional keys: `Admin:TesterKey`, `Iucn:ApiToken`, `Anthropic:ApiKey`.

### Production

In production the browser talks to one origin. The Angular builds are copied into the API
`wwwroot` and the API serves them:

- `/` main site
- `/extinct/` extinct-animal app (`base-href /extinct/`)
- `/game/` Research Expeditions (`base-href /game/`)
- `/api/...` JSON API
- `/media/...` self-hosted photo variants

Unknown `/api`, `/swagger` and `/media` paths return JSON 404. Swagger stays Development-only.

Deploy details, schema rollout notes, backups, Caddy, watchdog and auto-redeploy live in
`deploy/README.md` in the API repo. Current live layout is `/opt/animaldatabase/`. The server
polls `master` of the four repos and redeploys when it changes. `schema.sql` is only applied to
an empty MariaDB volume; later schema changes are manual `Database/*.sql` scripts and need a
backup plus Leo's approval.

`deploy/schema.sql` in git is **not** a current-schema source of truth. The API queries millimetre /
gram / month columns, habitat types, range areas, media, review status, IUCN provenance and
extinct tables. Always check the live schema before assuming a fresh dump is enough.

### Keys and roles

Writes use the request header `X-Admin-Key`.

| Role | Key | What it can do |
| --- | --- | --- |
| Public | none | Read approved animals, search, quiz, compare |
| Tester | `Admin:TesterKey` | Add animals, edit/delete own pending animals, Wikipedia lookup, photo lookup, stats |
| Admin | `Admin:ApiKey` | Everything, including review, habitat review, range-area review, AI drafts, game facts |

`GET /api/admin/check` returns `{ "role": "admin" | "tester" }`. The UI keeps the key in
`sessionStorage` for that tab. Testers never see the Admin dashboard; unlocking as a tester
still shows Add and editing for pending work.

Public visitors only see `approved` animals. Testers also see `pending`. Admins also see
`rejected`.

`/extinct/` and `/game/` files, and `/api/extinct*`, stay admin-only while `Extinct:AdminOnly`
and `Game:AdminOnly` are true (the default). Unlocking as admin grants a 30-day section cookie.

If no admin key is configured, writes return 503 and reads keep working.

### Rate limiting

Per client IP, 60-second windows unless noted. Over the limit: **429** plus `Retry-After`.

| What | Limit |
| --- | --- |
| Wikipedia / image lookup / extinct import | 10 per minute |
| `POST /api/searches` | 30 per minute; skipped for a valid admin key |
| `GET /api/admin/check` | 10 per minute |
| Commons / iNaturalist candidates | 30 per minute |
| AI text draft | 150 per hour |
| everything else | 300 per minute |

---

## 4. Architecture

### Frontend: Angular 22 (`D:\AnimalDatabaseProject`)

Angular 22.2, TypeScript 6, standalone components, signals, `@if` / `@for`, reactive forms, and
Prettier (`printWidth` 100, single quotes). File names have no `.component` suffix.

```
src/
  index.html, main.ts, styles.css
  app/
    app.ts / app.html / app.css     header, footer, skip link, section links
    app.routes.ts                   routes, see below
    home/                           landing page
    browse/                         kinds and habitats indexes
    animals-list/                   catalog, search, filters, favorites
    animal-detail/                  gallery, facts, similar animals
    animal-form/                    add / edit
    collections/                    at-risk, tiny, longest-lived
    compare/                        two-animal compare
    quiz/                           fact / photo / data quiz
    animal-stats/                   key-holder stats
    admin/                          unlock, review, habitat review, range areas
    add-menu/                       Add animal / extinct animal
    shared/                         cards, search box, catalog cache, credits
    shared-form/                    form pieces shared with the extinct UI
```

Routes (`app.routes.ts`):

| Path | Component | Access |
| --- | --- | --- |
| `''` | `Home` | public |
| `kinds` | `BrowsePage` | public |
| `habitats` | `BrowsePage` | public |
| `animals` | `AnimalsList` | public |
| `animals/:id` | `AnimalDetail` | public |
| `collections/:theme` | `CollectionPage` | public; `at-risk`, `tiny`, `longest` |
| `compare` | `Compare` | public |
| `quiz` | `Quiz` | public |
| `stats` | `Stats` | admin or tester |
| `admin` | `AdminUnlock` | locked visitors and admins; testers go home |
| `admin/review` | `Review` | admin |
| `admin/habitat-review` | `HabitatReview` | admin |
| `admin/range-areas` | `RangeAreas` | admin |
| `animals/new`, `animals/:id/edit` | `AnimalForm` | admin or tester |
| `**` | redirect | to `''` |

`/extinct/` and `/game/` are not routes in this app.

API base URL is `/api` in both environments. Development uses `proxy.conf.json`.

### Backend: ASP.NET Core .NET 10 (`D:\AnimalDatabase.Api`)

Controllers + Dapper + MySqlConnector. Don't add EF Core.

```
Program.cs
Controllers/          animals, extinct, searches, stats, wikipedia, images, IUCN, AI, admin, access
Data/                 Dapper repositories and dataset stores
Services/             Wikipedia, IUCN, range suggestions, media, AI drafts, GBIF, WoRMS, PBDB
Models/               animal / extinct / request / catalog types
Security/             admin + tester keys, role filters
RateLimiting/
Hosting/              SPA files, CORS, extinct/game file locks
Database/             manual migration scripts
deploy/               Docker, Caddy, compose, backups, auto-redeploy
tools/                TraitDatasetImporter, IucnTaxonIdBackfill
```

Two gotchas:

1. `Dapper.DefaultTypeMap.MatchNamesWithUnderscores = true` maps `common_name` to `CommonName`.
2. JSON options are `Microsoft.AspNetCore.Mvc.JsonOptions`.

Repositories open a new `MySqlConnection` per call. Create and update run in a transaction.

---

## 5. API endpoints

Public reads of living animals:

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/api/animals` | Visible animals, ordered by common name, with thumbnail and range areas |
| GET | `/api/animals/{id}` | One animal plus fact sources |
| GET | `/api/animals/{id}/images` | Images ordered by `sort_order` |
| GET | `/api/form-options` | Licences, range areas, habitat types, maxima. Cached 1 hour |
| GET | `/api/iucn/citation` | Current IUCN citation |
| GET | `/api/searches/top?limit=5&days=30` | Most-opened animals |
| POST | `/api/searches` | Record an open of an approved animal |
| GET | `/api/game-access`, `/api/extinct-access` | Whether those sections are locked / allowed |

Tester or admin:

| Method | Path | What it does |
| --- | --- | --- |
| POST/PUT/DELETE | `/api/animals...` | Create, update, delete. Testers create `pending` records |
| GET | `/api/admin/check` | `{ role }` |
| GET | `/api/wikipedia/import?q=` | Prefill draft; does not save |
| GET | `/api/images/commons-candidates` | Commons or iNaturalist photo candidates |
| GET | `/api/images/lookup` | Licence lookup |
| GET | `/api/stats` | Approved-animal counts |

Admin only: review approve/reject, habitat-type review, range-area review, IUCN backfill,
licence backfill, media status/retry, AI text draft, endemic places, section cookie grants.

Extinct animals have a parallel `/api/extinct` API. While `Extinct:AdminOnly` is true, those
routes need the admin key even if a controller attribute looks public.

Animal create/update requires common name, IUCN status, at least one habitat type, and a
non-blank range / region. Admin-created animals also need at least one range area. Measurements
are stored as millimetres, grams and months. New photos need a focus point. Max 10 photos,
5 habitat types, 12 range areas.

PUT still replaces all images of an animal, so image ids change on every save.

---

## 6. Database

MariaDB 11.8, schema **`animaldatabase`**.

Tables the API actually uses:

- `animals` — identity, canonical measurements, IUCN provenance, habitat text, range text,
  game facts, review status, profile, source URL
- `animal_images` — ordered photos, credits, licence, Openverse id, focus point
- `animal_habitat_types` — up to five structured habitats
- `animal_range_areas` — ordered range area ids
- `animal_fact_sources` — per-fact citations
- `image_media` — converted WebP variants keyed by source URL
- `searches` — opens from the list or suggestions
- `trait_dataset`, `trait_dataset_species`, `range_dataset_countries` — offline trusted data
- `extinct_animals` and child tables for images, fossil areas and fact sources

`animal_translations` exists from an older German experiment. The API does not read it, and the
UI is English only.

Canonical units:

- length, wingspan, leg span, height: millimetres
- weight: grams
- lifespan: months

`unknown_facts` JSON can mark a measurement Unknown. A fact cannot have both a value and Unknown.

Habitat type ids: forest, tropical rainforest, grassland, savanna, desert, mountains, wetland,
freshwater, ocean, deep sea, underground, coral reef, coast, mangroves, caves, islands,
scrubland, tundra, urban.

Range area ids: worldwide, africa, antarctica, asia, southeast asia, europe, north america,
south america, australia, new zealand, new guinea, pacific islands, and the five oceans.
Legacy `oceania` may still appear on older animals.

IUCN values: least concern, near threatened, vulnerable, endangered, critically endangered,
extinct in the wild, extinct, data deficient, not evaluated.

Game facts (`danger_level`, `activity_pattern`, `skittishness`, `handling_ok`) are stored on
the animal and used by Research Expeditions. The public animal page does not show them.

Do not change schema or live data without asking Leo.

---

## 7. Features

### Home (`/`)

- Search box; submit goes to `/animals?q=...`
- Featured today: five animals from a Vienna-date rotation
- Top searches with 7 days / 30 days / All time
- Recently viewed and favorites rows when those lists are non-empty
- Collections: Most at risk, Tiny ones, Living the longest
- Regions chips, which open the filtered list
- Browse all animals
- Header Kinds and Habitats open `/kinds` and `/habitats`. Older `/#kinds` and `/#habitats`
  links redirect there

### Kinds and habitats (`/kinds`, `/habitats`)

- Chips with public animal counts. Each chip opens `/animals` filtered by that class or habitat

### List (`/animals`)

- Card grid, 36 animals at a time, Show more
- Search matches common name, scientific name, family, habitat labels, range text, range areas
  and profile. Names and family tolerate a small typo
- Suggestions from 2 characters, name or family matches only
- Filters: class, IUCN status, habitat, region, length (cm), weight (kg), favorites only
- Sort: best match, name, length, weight, newest
- Search, filters, sort, length and weight stay in the URL (`q`, `class`, `habitat`, `status`,
  `range`, `favorites`, `sort`, `lengthFrom`, `lengthTo`, `weightFrom`, `weightTo`), so a
  filtered list can be bookmarked, shared and reloaded. Incoming recognized params replace the
  current list state. An empty `/animals` URL keeps in-app list state, then writes that state
  back into the address bar
- Opening an animal from a card or suggestion records a search. Top searches and Random animal do not
- Keyboard: `/` focuses search, `R` opens a random animal from the current results

### Detail (`/animals/:id`)

- Photo gallery, lightbox, credits and licences
- Facts: IUCN, measurements, habitat chips, region chips
- More details: family, class, last updated, range sentence and source
- The browser tab and Open Graph tags use the animal name, profile snippet and photo. The API
  injects the same tags into `index.html` for `/animals/{id}` so shared links preview correctly
- Profile, plus **Did you know?** when the profile contains `Fun fact:`
- Similar animals, compare, share, source, favorite, print
- Edit / delete only when the current role is allowed to change that record
- Game facts are not shown

### Compare, quiz, collections

- Compare holds two animals in `localStorage` and can put `?ids=` in the URL
- Quiz is 10 questions: curated facts, photos, and data questions. Daily challenge uses
  Europe/Vienna. Class and habitat filters, practice missed, share card
- Collections are ranked or filtered catalog pages. Tiny ones can switch length / wingspan / leg span

### Add / edit form

- One component for add and edit
- **Fill in**: Wikipedia / Wikidata import. Admins also request an AI profile draft
- Range suggestions from IUCN, imported datasets and GBIF
- Measurements with units, Unknown, optional wingspan / leg span
- Habitat chips, range kind, range text, range areas
- Up to 10 ordered photos with Commons / iNaturalist picker, licence check and focus point
- Testers submit pending animals; admins publish immediately
- Game facts are admin-only on the form

### Admin

- `/admin` unlocks with the key
- Review pending animals, habitat-type suggestions, and legacy Oceania / Asia range areas
- Stats for key holders

### Photos and sources

- New photos must come from Wikimedia Commons, a language Wikipedia, Openverse, or the
  iNaturalist picker, and must use an allowed licence
- The media worker downloads allowed hosts, writes WebP variants, and the UI prefers those
  when ready
- Credits and licences show with each photo. IUCN, AnAge, FishBase and SeaLifeBase are credited
  in the footer

### UI / theme

- Dark theme, teal accent `#2bb3ac`, background `#0e1012`
- Font: **Inter Tight**, self-hosted in `public/fonts/inter-tight/`
- Tokens live in `src/styles.css`
- Keep component CSS under Angular's budget; shared styles go in `styles.css`

---

## 8. Working conventions

- **No comments in code**, in any language (C#, TS, HTML, CSS), unless a file already has a
  rare necessary one
- Commit and push in the repo the change belongs to
- Run Prettier, the frontend tests and the production build after UI changes
- Run `dotnet test` after API changes
- Restart the API after API changes
- Don't change the database schema or data without asking Leo
- Never put the connection string or other secrets in files, commits or chat
- `shared-form/` is copied with the extinct UI; keep those files in sync when changing shared form pieces

How Leo likes to work when he types the code himself:

- One step at a time
- One file at a time
- Let him write SQL himself, then review it

---

## 9. Wikimedia image URLs

Picture fields need direct image URLs.

Wrong: Wikiwand, Wikipedia file pages, `?utm_source=...`

Right:

```
https://upload.wikimedia.org/wikipedia/commons/thumb/<a>/<ab>/<File>.jpg/800px-<File>.jpg
https://thumb.wikimedia.org/wikipedia/commons/thumb/<a>/<ab>/<File>.jpg/800px-<File>.jpg
```

The form lookup and photo picker fill a usable URL automatically.

---

## 10. Known issues and ideas

Known issues:

- `GET /api/animals` returns full profiles for every animal
- `deploy/schema.sql` lags the live schema
- `PROJECT-HANDOFF.md` and `README.md` in the UI repo needed this rewrite; keep them current
- Local and live databases are separate
- PUT replaces all images, so image ids change on save
- The admin key is a shared secret, not user accounts
- `/extinct/` and `/game/` are still admin-only by default
- On the form, range areas are described as game-only, while the public site can browse and
  filter by them
- Game facts are stored but not shown on the public animal page

Ideas (ask Leo before building, except where he already asked):

- Previous / next animal on the detail page
- More collections, such as heaviest or endemic
- A public stats page
- Compare more than two animals
- Open Extinct animals and Expeditions when ready
- Show behavior facts on the public page if they should no longer be game-only

---

## 11. Abandoned Java version

A Java / Spring Boot version exists at `%USERPROFILE%\Pictures\animal-database-api\`, remote
https://github.com/Hypnos20011/AnimalDatabase. Don't touch it unless Leo asks.

---

## 12. Resuming: first moves

1. Check that `D:` is mounted if working on Leo's PC.
2. Run the API and `npm start`, then open `http://localhost:4200`.
3. `git log --oneline` in both repos.
4. Read `deploy/README.md` before any production or schema work.
5. Ask Leo what he wants next if the task is not already specified.
