# The Branches

An offline-capable equipment rental prototype for two branches. This is a personal project and is not affiliated with any official organization.

## Run locally

Install Node.js 24 or later, npm and Docker with the Compose plugin. Run these commands from the repository root.

```sh
npm ci
npm run setup
docker compose --env-file .env.local up -d --wait
npm run seed
```

Open five terminals in the same directory.

| Command | Service |
| --- | --- |
| `npm run central` | [Central customer and manager portal](http://127.0.0.1:3000) |
| `npm run branch:a` | [Branch A staff app](http://127.0.0.1:3001) |
| `npm run branch:b` | [Branch B staff app](http://127.0.0.1:3002) |
| `npm run worker:a` | Branch A worker |
| `npm run worker:b` | Branch B worker |

Use `/api/health` on each app to check its database connection. Give both workers time to deliver their seed snapshots. The manager report then shows 60 items, with 33 available, nine active reservations and 18 open rentals.

### Database placement

| Database | Owns | Access |
| --- | --- | --- |
| SQLite `.data/branch_a.sqlite` | Branch A stock, reservations, rentals, staff credentials, outcomes and outbox | Branch A app and worker |
| SQLite `.data/branch_b.sqlite` | Branch B stock, reservations, rentals, staff credentials, outcomes and outbox | Branch B app and worker |
| PostgreSQL `company_reporting` | Portal accounts, durable booking requests, reporting projections, contact timestamps and event receipts | Central app, through localhost port `54330` |

`npm run setup` writes `.env.local` with generated credentials and separate session secrets. Override `CENTRAL_PORT`, `BRANCH_A_PORT`, `BRANCH_B_PORT`, `BRANCH_A_DB`, `BRANCH_B_DB` or `POSTGRES_PORT` there if needed. Put custom SQLite files in `.data/` or outside the checkout. The default database files and configuration are ignored by Git.

### Demo accounts and reset

All accounts use the sample password `DemoRental-24`.

| Role | Usernames |
| --- | --- |
| Customers | `customer01` through `customer25` |
| Branch A staff | `staff-a1`, `staff-a2` |
| Branch B staff | `staff-b1`, `staff-b2` |
| Manager | `manager` |

The fixtures contain 60 items, 25 customers, four staff accounts, one manager and 100 completed rentals. Running `npm run seed` again preserves existing operations. For a fresh demo, stop the apps and workers, leave Compose running, and run `npm run reset -- --confirm-local`. The command replaces demo data in the local Compose database and both default SQLite files. Then restart the five processes.

## Part 2 demo

Use separate browser profiles for simultaneous portal sign-ins. For example, use the regular profile for a customer and a private window for the second customer.

### 1. Find, reserve and cancel equipment

1. Sign in as `customer01`. Filter for **Cordless drill** at **Branch A**, then open available item `A-013`.
2. Open that same item as `customer02` in a separate profile. Click **Request reservation** in both profiles in quick succession.
3. Open **My bookings** for each customer. The owning branch confirms one request with a reservation reference and rejects the other as unavailable. The request starts in Processing until the branch result arrives.
4. Sign in as the winning customer and choose **Request cancellation** in **My bookings**. After confirmation, return to the catalogue and check that `A-013` is available again.

### 2. Collect and return equipment during an outage

1. Sign in as `manager` and note the all-branches report. Disconnect Branch A's worker.

   ```sh
   npm run branch:a -- offline
   ```

2. Open the Branch A staff app and sign in as `staff-a1` after disconnecting. Find reservation `A-R001` and select **Record collection**. Follow the generated rental reference and select **Record return**. The app confirms both local writes and shows two changes waiting to sync.
3. Wait for the contact window to expire, then refresh **Company reports**. Branch A is marked offline, and its counts and data-update timestamp still describe the last received copy. Branch B remains available. Customers can browse Branch A while new booking requests are disabled.
4. Restore the link, then wait for the queue to clear and refresh the report again.

   ```sh
   npm run branch:a -- online
   ```

5. Check that the Branch A data-update time advanced, available stock increased by one and active reservations decreased by one. Open rentals return to their starting count because the same item was collected and returned.

Use `branch:b` in the same commands to disconnect or reconnect Branch B. If PostgreSQL itself stops, both branch apps can still authenticate staff and record valid local operations.

## Verification and implementation notes

Run `npm run build` and `npm run verify` for the repeatable checks. The verification suite provisions disposable databases and launches its own apps and workers. See the [verification results](docs/verification.md).

The prototype packages PostgreSQL with Compose and defaults to Git-ignored SQLite files under the checkout. The outage switch controls the worker's HTTP connection on one development machine. The browser screens use the Part 1 workflows with responsive layouts and timestamped status. Rental rows carry a constrained copy of the item ID for the one-open-rental index. The reservation remains the source of the rental's item and customer relationship. See the [Part 2 implementation plan](https://linear.app/argonize/document/equipment-rental-prototype-implementation-plan-7d349b0a7ed7) and the [Part 1 design](https://docs.google.com/document/d/17zYhF1d0NcNhr18-JSLMnPtKvQEZPEn0tScofqTeRqQ/edit).

Production-build mode for local demos uses `npm run build` followed by `npm run central -- start`, `npm run branch:a -- start` and `npm run branch:b -- start`. The two worker commands stay the same.

The application uses [Next.js](https://nextjs.org/), [React](https://react.dev/), [Node.js SQLite](https://nodejs.org/api/sqlite.html), [node-postgres](https://node-postgres.com/), [JOSE](https://github.com/panva/jose) and [Zod](https://zod.dev/). Dependency versions and licensing information are recorded in the npm packages and lockfile.

The central and branch apps share the components in `ui/components/` and the Tailwind theme in `ui/base.css`. The root `components.json` configures the shadcn CLI for both apps. [shadcn/ui](https://ui.shadcn.com/) · [Tailwind CSS](https://tailwindcss.com/)
