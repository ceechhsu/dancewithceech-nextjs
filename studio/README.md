# BeatFirst Studio

Passing scores are 70 on Level 1, 75 on Level 2, 80 on Levels 3–4, 85 on Levels 5–6, 90 on Levels 7–8 and 95 on Levels 9–24. Levels 1–12 run for 16 beats in the studio. Levels 13–24 repeat the original tap patterns for 32 beats in Los Angeles. Levels 13–16 use Twirl & Lock, 17–20 use Leo Walk, and 21–24 use Skeeter Rabbit → Scooby Doo. Each 16-beat clip plays twice. Eight original funk and disco tracks are followed by four alternate mixes. Each recording plays once. Players who already passed the first twelve levels can start at Level 13. Passing Level 12 plays the milestone clip before Continue becomes available. Reduced motion uses a still image, and mute also silences the fanfare.

The original trainer remains available by disabling Studio. V1 scores never unlock Studio levels.

## Build and test

Run these commands from the website root with dependencies installed.

```sh
node --import tsx studio/build.mjs
node --import tsx studio/build.mjs --check
node --import tsx --test studio/*.test.ts tests/beatfirst*.test.ts tests/beatfirst*.test.mjs tests/owner-*.test.ts tests/auth-recovery.test.ts
```

Edit the TypeScript here and the document, CSS and media in `public/beatfirst-v2/`. The build regenerates the browser bundle and server charts together. Commit both generated files with changes. Only normalized poses, the finished tutorial, and released music and art belong in the public folder.

## Accounts

Guests can replay Level 1 and browse all public leaderboards. Local bests and five recent results stay visible, but local scores never unlock other levels. A guest who passes Level 1 can sign in with Google to save the pass. Only that round’s taps travel through sign-in, in the same tab, for up to 15 minutes. After sign-in the server replays those taps if the account still needs Level 1. Existing account progress takes precedence.

Levels 2–24 require a verified session and passing earlier levels. Each advanced demo and count-in checks the session again. Upload retries keep their original ID. Top 10 participation requires an explicit nickname and can be hidden. The Studio tables and functions come from the `beatfirst_studio` migration. The daily bonus uses the existing BeatFirst check-in. Lifetime points include existing points plus ten per saved Studio round and twenty per distinct Studio pass.

## Release

Use a Git Preview of the BeatFirst staging branch so branch-only credentials are available. Verify the registered callback and the protected staging alias, the full gameplay loop, sign-in, saved records, check-in and score privacy. Keep email outreach separate from account sign-in records.

Apply `beatfirst_studio` and then `beatfirst_studio_endurance` before deploying the 24-level game. The second migration widens the allowed level and tap counts without rewriting player records. Keep both migrations in place if the website is rolled back so saved endurance rounds remain valid.

Production serves Studio at `/beat-first` with `BEATFIRST_STUDIO_ENABLED=1`. A rollback can restore the last production deployment or disable the flag and redeploy. Preserve both versions’ tables.
