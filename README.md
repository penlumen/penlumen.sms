# Penlumen School (SMS)

The **School Management System**: the school portal for administrators,
staff, parents and students. It holds the school's branches, classes,
subjects, terms, students and staff, and runs attendance, report cards, fees
and invoices, events and notifications.

| | |
|---|---|
| **Language** | TypeScript |
| **Framework** | NestJS 12 (API) and Next.js 16 / React 19 (web), in a Turborepo with Bun |
| **Database** | PostgreSQL (Prisma), with Redis for caching |
| **Pages** | Next.js with Tailwind and Radix UI |
| **Runs as** | Two services (API and web) with Postgres and Redis, in Docker |
| **Status** | In use |
| **Repository** | `penlumen/penlumen.sms` |

Penlumen School is the **hub** for Penlumen's other apps. [Exams (AES)](https://github.com/penlumen/penlumen.aes),
[Learn (LMS)](https://github.com/penlumen/penlumen.lms) and [Lab (MVS)](https://github.com/penlumen/penlumen.mvs) sign people in through it,
read the school's people and classes from it, and send scores back to its
report cards. [`docs/integrations.md`](docs/integrations.md) is the contract.

---

## What it does

**For administrators**

- **School set-up:** branches (campuses), classes and grades, subjects and
  who teaches them, terms and sessions, grading scales, and the school's
  name, logo and colours.
- **People:** staff with roles and positions, students with reg numbers,
  parents linked to their children, and imports and exports.
- **Report cards:** CA and examination scores per subject, affective traits,
  teacher's and head teacher's remarks, approval, printing. Other apps' scores
  (Exams) arrive in the CA and examination columns.
- **Fees:** billing templates, invoices, payment status and online payments.
- **Integrations:** switching on Exams, Learn and Lab, with their client
  secrets and webhooks.

**For staff**

- Class lists, attendance, score entry and remarks on report cards, with who
  else is editing the same report shown live.
- Events and notifications.

**For parents**

- Their children's report cards, attendance, invoices and school news.

**For students**

- The student portal, signed in with reg number and PIN: report cards and
  notices. Sign-in to Exams, Learn and Lab goes through it.

**Everyone** gets notifications in the app, by email (SMTP) and as push
notifications (Firebase).

---

## Running it in production

### Hosted by Penlumen

The recommended way. Penlumen runs the portal for the school: servers,
database, backups, updates, email and notifications. The school gets its
portal address and an administrator account, and starts setting up under
**School Settings**. There's nothing to install.

### Self-hosted on a server

Run it on your own Linux server (a VPS, a cloud VM or a machine at the
school). You need:

- **Docker** and Docker Compose (2 CPUs and 4 GB RAM is plenty for one school);
- two addresses with HTTPS in front of them, for example `portal.school.ng`
  for the portal and `api.school.ng` for the API (Caddy, Nginx or a cloud load
  balancer);
- optionally, S3-compatible storage for uploads, an SMTP account for email
  and a Firebase project for push notifications.

1. **Get the code and the settings file.**

   ```bash
   git clone https://github.com/penlumen/penlumen.sms.git
   cd penlumen.sms
   cp .env.example .env
   ```

   Fill in `.env` (see [Settings](#settings)). At least: `JWT_SECRET`,
   `SETTINGS_ENCRYPTION_KEY`, `NEXT_PUBLIC_API_URL`, `API_PUBLIC_URL`,
   `WEB_APP_URL`, and `SWAGGER_ENABLED=false`.

2. **Start the API, database and Redis.** Migrations run when the API starts.

   ```bash
   docker compose up -d --build postgres-db redis school-backend
   ```

3. **Create the school.** This makes the school, its first branch and its
   administrator:

   ```bash
   curl -s -X POST https://api.school.ng/api/v1/auth/register \
     -H 'Content-Type: application/json' \
     -d '{"name":"Head Admin","email":"admin@school.ng","password":"a-strong-password"}'
   ```

   Copy `data.school.token` from the reply into `.env` as
   `NEXT_PUBLIC_SCHOOL_TOKEN`. The portal is built for one school, and the
   token is built into it.

4. **Build and start the portal.** `NEXT_PUBLIC_*` settings are built in, so
   rebuild whenever they change.

   ```bash
   docker compose up -d --build school-frontend
   ```

5. **Put HTTPS in front:** `portal.school.ng` to port 3000 and
   `api.school.ng` to port 5445. With Caddy:

   ```
   portal.school.ng {
       reverse_proxy localhost:3000
   }
   api.school.ng {
       reverse_proxy localhost:5445
   }
   ```

   Keep Postgres (5432) and Redis (6379) off the internet: remove their
   `ports:` lines in `docker-compose.yaml`, or firewall them.

6. **Sign in** at `https://portal.school.ng` as the administrator and set up
   the school under **School Settings**.

**Keeping it running**

- **Updates:** `git pull`, then `docker compose up -d --build`. Migrations
  run on start. With several API replicas, run them once first:
  `docker compose run --rm school-backend bunx prisma migrate deploy`.
- **Backups:** back up the database every day and keep the copy elsewhere:
  `docker exec postgres pg_dump -U admin penlumen_sms > backup-$(date +%F).sql`.
  Uploaded files live in your S3 bucket.
- **Logs:** `docker compose logs -f school-backend`.
- **Older databases:** see [`docs/migrations.md`](docs/migrations.md) if
  yours predates the squashed baseline migration.

### On a school computer

Not supported: Penlumen School is an online portal for parents and staff
at home too, so it belongs on a server. Use one of the options above. (Exams
is the app that runs on a school computer.)

---

## Running it locally

You need [Bun](https://bun.sh) 1.4+, and Docker for Postgres and Redis (or
PostgreSQL 16 and Redis 7 installed).

1. **Install and copy the settings.**

   ```bash
   bun install
   cp apps/api/.env.example apps/api/.env
   cp apps/web/.env.example apps/web/.env
   ```

   In `apps/web/.env` set `NEXT_PUBLIC_API_URL=http://localhost:5445/api/v1`
   and `NEXT_PUBLIC_SCHOOL_TOKEN=demo-school`.

2. **Start Postgres and Redis.**

   ```bash
   docker compose up -d postgres-db redis
   ```

   In `apps/api/.env` set
   `DATABASE_URL="postgresql://admin:password@localhost:5432/penlumen_sms"`.

3. **Create the database and the demo school.**

   ```bash
   cd apps/api
   bun run prisma:generate
   bun run prisma:migrate
   bun run seed
   cd ../..
   ```

   The demo school has two branches, staff, parents, 64 students, two terms
   of reports, attendance, events and invoices. It takes its token from
   `SEED_SCHOOL_TOKEN`, or else `NEXT_PUBLIC_SCHOOL_TOKEN` in `apps/web/.env`.
   Seeding again replaces the demo school only, and it refuses to run with
   `NODE_ENV=production`.

4. **Start both apps.**

   ```bash
   bun run dev
   ```

Open http://localhost:3000.

| Demo sign-in | |
|---|---|
| Staff | `admin@demo.test`, `bursar@demo.test`, `teacher1`–`8@demo.test` |
| Parents | `parent1`–`24@demo.test` |
| Password | `password` (`SEED_PASSWORD` changes it) |
| Student portal | Reg number such as `PDS/MC/26/1001`, PIN `1234` |

The API is at http://localhost:5445/api/v1, with Swagger at
http://localhost:5445/api/docs.

To run the whole stack in Docker instead: `cp .env.example .env` (set
`JWT_SECRET` at least), then `docker compose up --build`.

Each app can also be built on its own:

```bash
docker build -t penlumen-sms-api ./apps/api
docker build -t penlumen-sms-web ./apps/web
```

The Docker Compose file builds the API and web app with their app directories
as contexts, so their app-local Dockerfiles, lockfiles and environment files
remain usable both independently and as part of the SMS stack.

---

## Settings

The API reads `apps/api/.env` (or the root `.env` under Docker). The web
app's `NEXT_PUBLIC_*` settings are built into it.

| Setting | Default | What it is |
|---|---|---|
| `PORT` | `5445` | Where the API listens |
| `JWT_SECRET` | | Signs sign-ins. Long and random; changing it signs everyone out |
| `SETTINGS_ENCRYPTION_KEY` | `JWT_SECRET` | Encrypts secrets kept in the database (apps' client secrets, mail settings). Don't change it once set |
| `DATABASE_URL` | | PostgreSQL address |
| `REDIS_URL` | `redis://localhost:6379` | Redis address |
| `API_PUBLIC_URL` | each request's address | The API's public address. Other apps sign in against it (`<API_PUBLIC_URL>/api/v1/oidc`) |
| `WEB_APP_URL` | learnt at first sign-in | The portal's address, as a fallback |
| `SWAGGER_ENABLED` | `true` | API docs at `/api/docs`. Set `false` in production |
| `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_S3_BUCKET`, `AWS_S3_ENDPOINT`, `AWS_S3_PUBLIC_URL` | | S3-compatible storage for uploads |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | `587`, `false` | Email |
| `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | | Push notifications (server) |
| `NEXT_PUBLIC_API_URL` | | Web: the API address with `/api/v1` |
| `NEXT_PUBLIC_SCHOOL_TOKEN` | | Web: which school this portal is for |
| `NEXT_PUBLIC_FIREBASE_*` | | Web: push notifications (browser) |

---

## Integrations

Penlumen School is what the other apps connect to. In the portal, an
administrator opens **School Settings › Integrations**, picks the app,
switches it on, adds its sign-in address (redirect URI) and creates a client
secret.

| What | How |
|---|---|
| Sign-in | OpenID Connect provider at `<API_PUBLIC_URL>/api/v1/oidc` (authorization code with PKCE) |
| School data | Data API, client credentials token (`school.read`) |
| Scores | Scores API (`results.write`): scores go to a report's CA or examination column, one `source_id` per assessment |
| Changes | Webhooks (`student.*`, `class.*`, `staff.*`), signed with the app's secret |

The full contract, with every claim, endpoint and webhook, is
[`docs/integrations.md`](docs/integrations.md). For local work, set
`API_PUBLIC_URL=http://localhost:5445` and `WEB_APP_URL=http://localhost:3000`
in `apps/api/.env`.

---

## Architecture

```
  Browser (staff, parents, students)
        │
        ▼
  ┌──────────────┐   REST /api/v1   ┌─────────────────┐──▶ PostgreSQL
  │ Web (Next.js)│─────────────────▶│  API (NestJS)   │──▶ Redis
  └──────────────┘   Socket.IO      │                 │──▶ S3 storage
                                    │  OIDC provider  │──▶ SMTP, Firebase
                                    └───────▲────┬────┘
                    sign-in, Data API,      │    │ webhooks
                    Scores API              │    ▼
                                ┌───────────┴──────────────┐
                                │ Exams · Learn · Lab      │
                                └──────────────────────────┘
```

- **One API for everything,** one NestJS module per area (students, results,
  billing…). Controllers are thin; the work is in each module's service.
- **Every response has one shape:** `{ status, success, message, data }`.
- **Which school and branch** come with each request: `x-school-token` and
  `x-branch-session` headers, with `Authorization: Bearer …` for the signed-in
  person.
- **One portal per school:** the web app is built with its school's token.
- **Live presence on report cards** (Socket.IO): who else is on a report and
  what they're editing. Unsaved values stay on the editor's screen.
- **Penlumen School is the identity provider** for the other apps, and
  accepts their scores.

### Main data

| Table | What it holds |
|---|---|
| `School`, `Branch`, `BranchAccess` | The school, its campuses, and who can use which |
| `User`, `AccessControl` | Staff, parents and administrators, with roles |
| `Student`, `Class`, `Grade`, `Subject` | Students and how the school is organised |
| `Calendar` | Terms and sessions (one active per branch) |
| `Result`, `ResultAssessments`, `AffectiveTrait`, `AffectiveRating` | Report cards: scores per subject, traits, remarks, approval |
| `StudentAttendance`, `StaffAttendance` | Attendance |
| `BillingTemplate`, `Invoice`, `InvoiceItem`, `OnlinePayment` | Fees and payments |
| `Event`, `Notification`, `DeviceToken`, `EmailLog` | News, notifications and where they go |
| `IntegrationApp`, `AppScore`, `OidcCode`, `OidcToken`, `OidcKey`, `WebhookDelivery` | Connected apps, their scores, sign-in and webhooks |

---

## Project layout

```
apps/
  api/                      NestJS API
    prisma/                 schema.prisma, migrations, seed
    src/
      main.ts               starts the API under /api/v1
      common/               auth guard, decorators, error filter, hashing, secrets
      auth/ users/ school/ branches/ classes/ grades/ subjects/ calendar/
      students/ results/ affective/ attendance/ billing/ payments/
      events/ notifications/ mail/ storage/ parent/ student-portal/
      integrations/         apps, OIDC provider, Data API, Scores API, webhooks
      presence/ dashboard/ data-transfer/ cache/ docs/
  web/                      Next.js portal
    src/app/(app)/          staff, parent and student pages
    src/app/(auth)/         sign-in and passwords
    src/app/print/          printable report cards
    src/components/         UI components
    src/hooks/              API calls, one file per area
docs/
  integrations.md           how other apps connect
  migrations.md             the squashed baseline and older databases
```

---

## Development

| Command | What it does |
|---|---|
| `bun run dev` | Both apps with live reload |
| `bun run build` | Builds both apps |
| `bun run lint` | Lints both apps |
| `cd apps/api && bun run prisma:migrate` | Applies database migrations |
| `cd apps/api && bun run prisma:generate` | Regenerates the Prisma client after changing `schema.prisma` |
| `cd apps/api && bun run seed` | Demo school (not in production) |
| `docker compose up --build` | The whole stack in Docker |

**Versions to know about**

- **TypeScript is pinned to 6.0.x:** TypeScript 7 doesn't yet have the
  compiler API the Nest CLI and `typescript-eslint` use.
- **`prisma` is pinned to 7.10.0,** matching `@prisma/client`; its `latest`
  tag is a release candidate.
- **The web app uses ESLint 9:** `eslint-config-next` crashes under ESLint 10.
- **NestJS 12 is ESM-only,** so relative imports in `apps/api/src` end in
  `.js`.
- **Next.js 16 has no `next lint`:** `bun run lint` runs `eslint .`.

---

## Status and plan

In use. New work is tracked in the repository's issues and pull requests.
Learn and Lab will connect through the same contract Exams uses
([`docs/integrations.md`](docs/integrations.md)) as they're built.
