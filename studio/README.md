# BeatFirst Studio

The game has twelve original tracks, one repeated rhythm per track, a 95-point pass threshold and three four-level dance sequences. The original trainer remains available by disabling Studio. V1 scores never unlock Studio levels.

## Build and test

Run these commands from the website root with dependencies installed.

```sh
node --import tsx studio/build.mjs
node --import tsx studio/build.mjs --check
node --import tsx --test studio/*.test.ts tests/beatfirst*.test.ts tests/beatfirst*.test.mjs tests/owner-*.test.ts tests/auth-recovery.test.ts
```

Edit the TypeScript here and the document, CSS and media in `public/beatfirst-v2/`. The build regenerates the browser bundle and server charts together. Commit both generated files with changes. Only normalized poses, the finished tutorial, and released music and art belong in the public folder.

## Accounts

Guests keep local bests and five recent results. Sign in before playing a ranked round. Signed-in attempts use the verified account and the server replays the tap times. Upload retries keep their original ID. Top 10 participation requires an explicit nickname and can be hidden. The Studio tables and functions come from the `beatfirst_studio` migration. The daily bonus uses the existing BeatFirst check-in. Lifetime points include existing points plus ten per saved Studio round and twenty per distinct Studio pass.

## Release

Use a Git Preview of the BeatFirst staging branch so branch-only credentials are available. Verify the registered callback and the protected staging alias, the full gameplay loop, sign-in, saved records, check-in and score privacy. Keep email outreach separate from account sign-in records.

Only set `BEATFIRST_STUDIO_ENABLED=1` on production after testing and applying the isolated Studio migration. The release serves Studio at `/beat-first`. A rollback can restore the last production deployment or disable the flag and redeploy. Preserve both versions’ tables.
