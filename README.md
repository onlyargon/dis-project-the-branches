# The Branches

An offline-capable equipment rental prototype for two branches. This is a personal project and is not affiliated with any official organization.

## Local development

Install Node.js 24 or later, npm and Docker with the Compose plugin. From the repository root:

```sh
npm ci
npm run setup
docker compose --env-file .env.local up -d --wait
npm run seed
```

Run the following in separate terminals from the same directory.

| Command | Service |
| --- | --- |
| `npm run central` | Central portal at http://127.0.0.1:3000 |
| `npm run branch:a` | Branch A staff app at http://127.0.0.1:3001 |
| `npm run branch:b` | Branch B staff app at http://127.0.0.1:3002 |
| `npm run worker:a` | Branch A worker |
| `npm run worker:b` | Branch B worker |

Use `/api/health` on each app to check its database connection. The central app connects to PostgreSQL on port 54330 by default. The branch apps and their workers open two separate persistent SQLite files, `.data/branch_a.sqlite` and `.data/branch_b.sqlite`.

The setup command creates `.env.local` with generated local credentials. Edit it to override `CENTRAL_PORT`, `BRANCH_A_PORT`, `BRANCH_B_PORT`, `BRANCH_A_DB`, `BRANCH_B_DB` or `POSTGRES_PORT`. The launcher supplies the branch ID and SQLite path through the server environment. Credentials and SQLite files are ignored by Git.

Interrupt or restore a worker’s central connection while its staff app stays reachable.

```sh
npm run branch:a -- offline
npm run branch:a -- online
```

Substitute `branch:b` to simulate an outage at Branch B. These commands create or remove a local marker that only the selected worker checks.

## Demo data

`npm run seed` migrates all three databases and loads fixtures with stable references. It preserves existing operations when run again. All demo accounts use the sample password `DemoRental-24`.

| Role | Usernames |
| --- | --- |
| Customers | `customer01` through `customer25` |
| Branch A staff | `staff-a1`, `staff-a2` |
| Branch B staff | `staff-b1`, `staff-b2` |
| Manager | `manager` |

The fixtures contain 60 items, 100 completed rentals, nine active reservations and 18 open rentals. Drill `A-013` starts available. Reservation `A-R001` is active. Central projections are populated from the branch outboxes.

Stop the apps and workers before running `npm run reset -- --confirm-local`. This replaces the demo data in the local Compose PostgreSQL database and the two default SQLite files. Run it only against a disposable local demo.
