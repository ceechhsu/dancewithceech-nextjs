# Groove District beta

The Next.js build serves the checked-in district directory directly. The release includes the client, stylesheet embedded in HTML, Three.js and its license, and audio. No external build directory is needed.

## Daily Missions, Reputation and Ghost Battles

Apply `20261230010000_groove_career.sql`, `20261230034819_groove_online.sql`, `20261230174106_groove_dynamic_missions.sql`, `20261230181215_groove_ghost_notifications.sql` and `20261230183103_groove_private_mission_upgrade.sql` in order to the matching Supabase project before deploying the game. Preview and live progress remain separate. The API issues one round ticket at a time, validates the chart, and scores submitted taps. Only the server role can use the career tables and functions.

- Three missions reset at midnight Pacific. They award 25, 50 and 75 coins, plus 100 for completing all three. The wallet adds these rewards separately from ordinary battle, lesson and gift earnings.
- The first mission opens the next unpassed level at its usual passing score. After all levels are clear, it rotates through lessons without a perfect score, then through the full catalog once every lesson is perfect. The server remembers the level at the start of the attempt so saving the pass cannot change the goal mid-lesson.
- The second mission rotates daily through Nova, Rio, Backpack Kid and Dead Fool. Add new playable opponents to the roster in `groove_mission_set(date,integer)` with their battle ID and name, and support that ID in the battle validator and mission navigation. The third mission alternates between finishing a Ghost Battle and scoring 100 on any studio lesson.
- Finish a scored lesson or battle with at least one accepted tap to earn 10 XP, plus 10 more for a score of 90 or higher. Reputation starts at level 1 and advances every 100 XP through level 100. Earlier plays are not backfilled.
- Nova and Rio share a daily rotation across street battles and practice ghosts. At midnight Pacific each gets a different song, excluding both of yesterday’s picks. A shuffled cycle uses all 36 tracks over 18 days, including Top Rock, Tutting and Party Machine. Each four-bar challenge repeats the same pattern on retries. Rio adds one offbeat tap per bar to Nova’s pattern.
- Player ghosts retain the song, tempo and pattern of the recorded run. Signed-in players can enable sharing of their latest battle on this browser. A replay contains a public dancer name, avatar, medals, music reference, beat chart and tap times. Switching sharing off stops future publishing. Removing a recording prevents new challenges.
- On Ghost Battle days, tapping the unfinished mission takes players to Ghost Battles. When sharing is off, a tip on the mission card explains how to turn it on and the tab highlights the unchecked switch. Guests can sign in or play without sharing. Sharing is never required for the mission reward.
- In Missions → Ghost Battles, turn on Share my latest battle before a qualifying battle. A higher score against your ghost adds a private in-game notice with both scores. The game checks on sign-in and when you open Missions. While exploring with a shared ghost, it also checks for a new notice every 20 seconds. No email or device permission is needed.
- Repeated wins from a dancer share one pending card. Up to eight appear at once. Dismiss a card to clear it across devices. Challenge ghost loads that dancer’s latest shared recording for 15 stamina, even outside the recent list. Players who have no public recording still trigger a score notice. Guest wins appear as Guest. Practice ghosts, your own ghost, ties and losses never send a notice.
- Guests can play against ghosts. Choosing to keep guest progress during sign-in merges XP and unions completed missions for each day so rewards cannot be claimed twice.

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

## Groove District 2.0

- Production uses the gift table from 20261226020000_groove_gifts and the final groove_daily definition in 20261226020200_daily_odds. The intermediate guest_full function is superseded. Only the server role can use this API. Production does not need the test checkout or disabled crew visit tables.
- Apply 20261228010000_groove_welcome and 20261228010100_groove_welcome_expiry before deploying the homepage. Both gift tables must be available for /groove/ready. Only the temporary guest presence link expires with a session. The signed-in reward stays with the account.
- The four shops offer 22 coin items. Preserve legacy hat bundles and historic debits. Older open tabs get compatible peer outfits until refreshed. Test Stripe orders remain exclusive to preview deployments. The six Hall of Fame photos are available to guests and signed-in players independently of the store setting. Keep the Blender source in art/ and publish only the runtime assets under district/.
- Confirm /groove/ready returns 204 and check guest gifts, the stores, account reload, and a wave and battle between two different players. The isolated SQL suite covers rapid reconnects, inventory, duplicate gifts and ten concurrent players.
- For rollback, keep the gift records and player saves. Older clients may reject saves with inventory, energy, or gift clothing. If those saves exist, pause entry with GROOVE_BETA_ENABLED while preparing a compatible client.

## Temporary owner wallet

Set the server-only production variable `GROOVE_OWNER_UNLIMITED_COINS` to `1` and redeploy to waive coin costs for the sole verified owner. Set it to `0` and redeploy to end the grant. Refresh an open game after either change. Claimed items remain owned, and previously earned coins and debits stay intact. Claims do not count as sales. Cash items and progression rewards keep their normal requirements.

## Jazzy’s welcome tour

After the first guided Two-Step lesson, Jazzy offers guests a choice at stop four. **Sign in with Google** uses the existing account flow. Let the player decide whether to import guest progress and appearance, then open the name editor. **Continue as guest** opens the editor without leaving the game. Test both paths and a canceled sign-in in the same tab. Saving the look should lead to Jazzy’s practice battle at stop five. The invitation plays once per guest session and is skipped for signed-in players and completed tours.

Guests and signed-in players see the tour automatically on a fresh save. They can skip it, ask Jazzy in the plaza for help, or start it again under Account. The existing save carries an optional `tour` field. A value of 1 records dismissal and 2 records completion. The wallet includes a single 100-coin credit at completion, separate from score-based gear unlocks. Importing a guest save keeps the higher tour status.

Check that a direct guest visit can open a welcome gift without a prior homepage visit, and that a returning player keeps the same gift. Verify the `jazzy-*.mp3` voice clips and seven stops on both entry routes. After the first Two-Step attempt, check that Edit Avatar opens the regular editor, closing it returns to Jazzy, and both Save look and Maybe Later continue to the practice battle. Confirm the café explains Daily Missions. View Missions should open today's list after the tour pays out, with no additional reward on replay. An older server that rejects the new save field cannot safely accept saves from players who started the tour.

## Studio and battle music

The natural-tempo pack uses 50 edited MP3s in `district/music`. The pack includes 36 studio tracks, 12 longer battle cuts, and the two signature battle edits. These files stay outside the public Git repository. Use the full pack from the release working copy for deployments. The chart order and credits live in `district/studio-cuts.json`, `district/toprock-cuts.json`, `district/tutting-cuts.json` and `district/partymachine-cuts.json`. Each edit starts with four musical beats for the count-in. Trim the source at its recorded tempo. Use the measured BPM in the playlist without rounding or changing playback speed. For the first twelve tracks, the -8 files extend the same recording for eight-bar matches. Keep the source recordings and audition page out of the deployment.

Before deploying a new music pack, run `node --test tests/groove-instrumentals.cjs` with all 50 MP3s present. The recording begins on the downbeat under “five.” The next bar starts on the first scored tap. Check both against the full original recording and listen to the count-in over the final edit. The playlist cue records the trim point in seconds. Changing it alone does not move the audio. For a new cut, update its measured first scored downbeat in milliseconds and SHA-256 in `tests/groove-downbeats.json` after listening. Check both lengths when a song has an extended cut.

Run `node district-check.cjs` with the pack present to check every battle selection for guest and signed-in routes. Check the production build with the Vercel CLI using `--prod --skip-domain` and the linked production project. Before promotion, confirm that the guest page includes 24 tracks in `#studioCuts` and 12 in `#handCuts`, all 50 guest MP3s match the tested edits, `/groove/guest/deal.bin` decodes as gzip, and the guest listening page returns 404. Confirm the production domain stays on the verified deployment after pushing to main.

A checkout without the full set uses the original lesson loops and generated battle music. Setting `GROOVE_STUDIO_INSTRUMENTALS=0` at deployment also restores that fallback. Preview deployments opt in with `GROOVE_INSTRUMENTALS_PREVIEW=1`.

## Vinyl Club

On entry the player gets five distinct records, excluding the previous visit’s five. The selection stays fixed when the player changes records or takes off the headphones. Confirm that leaving stops playback. The music pack provides 24 studio songs and two unique battle themes. The four original club tracks, plaza music, and six studio themes bring the total to 37. Without the pack, the club draws from the original lesson loops and ambient tracks.

## Dance progression and studio scoreboards

Apply `20261229010000_groove_studio_top.sql` then `20261230020000_groove_lesson_boards.sql` and `20261230030000_groove_extended_studios.sql` in order, skipping installed migrations. Check that `/groove/ready` returns 204 and the guest ranking for lesson index 35 returns an array. Each studio opens four level tabs. Each lesson ranks the ten highest personal bests, one per account or guest session. Equal bests refresh their finish time. Lower replays leave the record and timestamp alone. Newest tied scores rank first. The game server calculates scores from taps and checks attempt duration and session identity. Legacy rows without a player ID stay unclaimed until verified. Never assign old records by nickname alone.

Studio unlocks derive from four distinct passes. March is always available. The optional save fields `rivalWins` and `style.dance` track signature battle wins and the equipped move. Older production servers cannot validate those fields. If rollback is needed, keep the save validator and database migration in place and disable beta entry until compatible code is restored.

## Sunset Stage Spotlight

Use the isolated staging database for preview. Apply `20261230210000_groove_sunset_spotlight.sql` before deploying to a new environment. Readiness requires the stage clock. The migration coexists with the older seven-argument scoring function. Leave the tables in place if rolling back the app.

Server time drives one level per hour, rotating through all nine studios and 36 boards. The first show and its encores five and ten minutes later share the same podium. Ties favor the latest finish. An hour awards one appearance. Empty spots stay open. New best scores supply the timing for stage lights over the studio choreography. Ask MC Hype to wear stage rewards. The wear preference is local to the browser.

For a private test, open `/groove/guest#sunset-stage`. Soundcheck uses the Level 1 board when it has three entries, otherwise three stand-ins. Replay uses this hour’s roster. Neither control changes standings. On a phone, check both orientations, rotate while approaching, try reactions in Watch, mute in Account, and enter a studio to confirm the stage is silent.

MC Hype starts a five-minute instrumental warm-up before an occupied show. At the hour and five minutes past, the opening line includes the next five-minute reminder. The DJ set resumes at the shared clock position after each performance. Three- and one-minute calls play over the music. Each intro follows occupied ranks from third to first, with a spotlight on the current dancer. Guest numbers, game-generated names, and known pronunciations use recorded clips. Other custom names use local English speech when available and always appear as text. The closing call gives the next dance and the listener's local showtime. Training uses the usual studio unlocks.

On staging, use **Preview countdown + show** for a 21-second sample of the three reminders and the full performance. Test **Ask MC Hype** for directions to the Hall and clothing shops. The live calendar and appearance credits stay unchanged by rehearsals.
