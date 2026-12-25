# Groove District beta

The Next.js build serves the checked-in district directory directly. The release includes the client, stylesheet embedded in HTML, Three.js and its license, and audio. No external build directory is needed.

## Checks

Run from the repository root after npm ci.

```sh
node district-check.cjs
node tests/groove-database.cjs
node --test tests/groove-*.cjs
node_modules/.bin/tsc --noEmit --incremental false
```

The route checks mock authentication and storage. The database test starts an isolated, in-memory Postgres instance and runs the Groove migrations in filename order. Run the SQL fixtures there only. The production project received the nine migrations as a single batch named groove_district_beta_storage. The device and sign-out updates were applied together in groove_active_device_and_signout. Do not replay them against an initialized database. Preview and production store independent progress. No private tester data is copied.

## Deployment

The existing preview uses the isolated staging project and approved accounts. Production requires the existing BeatFirst Studio production configuration and GROOVE_BETA_ENABLED=1. Apply the groove_guests migration before deploying this release. The guest entry at /groove/guest allows temporary multiplayer, with appearance and name metadata eligible for cleanup after 30 minutes of inactivity when a new guest joins. Guest games are excluded from lifetime records. Only verified accounts can save progress. Check that guest import asks for confirmation, combines lessons and stars, keeps the higher battle point total, and offers an outfit choice.

After releasing, check the signed-out login, sign in with two distinct test accounts, confirm the map and nickname labels on mobile, play a full battle, and check reload persistence. Refresh old clients before testing. The server recalculates competitive scores from reported tap positions and checks turn, membership and elapsed time. This cannot prove human input. Solo progress remains client reported. Avoid attaching financial rewards to these results.

To disable the beta, remove GROOVE_BETA_ENABLED and redeploy or restore the previous production deployment. Keep player tables intact.
