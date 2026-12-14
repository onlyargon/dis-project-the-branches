# Prototype verification

Run the acceptance suite from the repository root with Node.js, npm and Docker available.

```sh
npm ci
npm run build
npm run verify
```

The suite starts PostgreSQL in a disposable container, creates one temporary SQLite file per branch and starts both Next.js apps and workers. A local HTTP proxy controls when Branch A receives commands and whether its events and acknowledgements are delivered. The suite removes its temporary databases and processes on exit. It uses no credentials or data from `.env.local`.

## Results

The local run on 14 December 2026 passed all of the following checks.

| Check | Observed result |
| --- | --- |
| Fresh seed and database ownership | Each SQLite file contained only its branch's 30 items and 50 completed rentals. PostgreSQL held no equipment projections until the workers delivered the seed events. Both branches then appeared in the central copy. |
| Concurrent reservations | Two customer requests for the same drill started processing. Branch A saved exactly one active reservation. The other request was rejected as unavailable. |
| Healthy replication | The winning reservation took 5 ms from the branch commit timestamp to the PostgreSQL receipt timestamp in this run. The local design target is 10 seconds. |
| Cancellation versus collection | A collected reservation rejected cancellation. A cancelled reservation rejected collection. Replaying a committed collection returned the same rental reference. |
| Central database outage | A staff member started a new session, collected and returned an item while PostgreSQL was down. Both local changes reached the central copy after recovery. |
| One branch disconnected | Branch B kept accepting and confirming bookings. Branch A's existing data remained visible, its new online requests were refused and its local staff changes caught up on reconnection. |
| Lost result, restart and lost acknowledgement | The request stayed processing after the branch committed with delivery blocked. It survived a central restart. After PostgreSQL applied the event, losing its acknowledgement left the outbox entry pending. Restarting the worker replayed and cleared it with one receipt and one active reservation. |
| Duplicate, stale and invalid events | Replay was acknowledged, an older version left the newer projection intact, and Branch B could not submit an event for A. An invalid outcome rolled back both the receipt and projection change. A simulated PostgreSQL serialization failure retried successfully. |
| Server access | A customer's booking was inaccessible to another customer. A manager could read reports and could not submit a request. Staff could view and modify only their own branch's records. |

I also used Chromium to exercise the staff and customer screens. I signed in with Branch A disconnected, recorded collection and return, and saw the waiting count increase after each local commit. I filtered tools by branch and type, requested a reservation and cancelled it from My bookings. The manager view rendered both branches with separate contact and data timestamps and was checked at a 390 px viewport.
