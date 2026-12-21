# RxFlow local tests

Run from the repository root with Node 24. Use `npm ci` in a fresh checkout and
`npx playwright install chromium --only-shell` for the browser. Use k6 2.4 on
PATH or unpack the Windows binary under `.local-tests/k6/`.

| Command | What it does |
| --- | --- |
| `npm test` | Checks lecture files against each catalog, runs push unit tests and uses Chromium at 390 and 1366 pixels |
| `npm run test:load` | Starts 10 virtual users for a smoke check |
| `npm run test:load -- ramp` | Steps through 500 and 1,000 users, rises to 5,000 and holds for 60 seconds |
| `npm run test:load -- spike` | Reaches 5,000 in two seconds and holds for 30 seconds |
| `npm run test:load -- stress` | Reaches 10,000 in 100 seconds and holds for 30 seconds |
| `npm run test:load -- soak` | Reaches 2,000 in 30 seconds and holds for one hour |

Run one profile at a time. The runner starts a temporary HTTP server bound to
127.0.0.1, keeps connections alive for 40 seconds and closes it after the run.
It writes server samples to `.local-tests/<profile>.jsonl` and k6 results
to `.local-tests/<profile>.log`, replacing
the previous run of that profile. Large runs use significant CPU and memory.

## Reading the results

The load script repeats selected HTML and data downloads from semester 101
without browser caching. Each 100 users includes 40 quiz, 30 lecture, 15 Library,
8 schedule and 7 news/assignment visitors. Users pause for 15–30 seconds between
visits (two seconds in smoke). Some iterations end during that pause. Check the
observed peak VUs and session count before interpreting the requested load.

Local acceptance targets are under 1% failed requests, over 99% nonempty HTTP
200 responses and a 95th percentile request duration below one second. k6 can
stop early on errors. These aggregate timings exclude connection setup and
browser rendering. A virtual user is a script, not a full browser.

The browser tests block external requests, use a fake signed-in student and
return empty progress and bulletin records. They exercise the real UI and
browser storage. The mock call count measures application queries for that
fixture, not traffic to a real database.

This suite does not measure hosting capacity, authentication, database latency,
rate limits, real push delivery or mobile network conditions. For a hosted test,
use an isolated staging deployment with its own backend, synthetic accounts,
disabled outbound notifications, a traffic budget and live monitoring.
