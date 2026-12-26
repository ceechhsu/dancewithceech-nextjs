# Website Analytics

The private owner report is at `/admin/website`. It reads the same public website property in the protected preview and production. Each environment has its own connection. All report requests run on the server after the existing verified owner check. The public site's Google login scopes are unchanged.

## Setup

1. Enable Analytics Data and Search Console APIs in the Google Cloud project used by the site's Google login. Grant the owner Viewer access on GA4 property 438753932 and read access on the site's Search Console property. The matching measurement ID is G-BS0RYYMYHZ.
2. Apply `20261227020000_owner_website_grants.sql` in the target environment. Use the same isolated Supabase configuration as the game dashboard and the existing owner flag. Do not point a preview at the production database.
3. Sign in as the owner, expand Google connections, then connect Analytics & Search Console. Only the owner-initiated consent flow can store a grant. The grant is encrypted with the environment's Auth.js secret. Rotating that secret or reaching the one-year local expiry requires reconnecting. Google may require reconnection sooner.
4. Business Profile click counts are optional. The project must have Google approval for the Performance API. The separate connection requires business.manage and only calls getDailyMetricsTimeSeries for WEBSITE_CLICKS. No profile editing is implemented. A tagged listing URL can identify GA4 visits independently of API approval. Changing the listing requires a separate decision.

Disconnect removes the stored grant in the current environment. Revoking Google access externally may also invalidate other grants to this app.

## Reading the report

- Period totals deduplicate visitors within each requested date range. Daily totals cannot be added to compute unique visitors. The engagement metric uses foreground seconds. A visitor can be new and return during a single reporting period.
- Traffic uses session attribution on the apex and www hosts. Live activity is property-wide. Search Console and Business Profile clicks measure different things from GA4 sessions. Hidden referrers and missing tags prevent complete attribution.
- Page paths omit query strings. Journeys count observed same-site transitions with a recorded referrer. They cannot reconstruct every step or identify a person.
- Conversion reporting reads the event names listed in `website.ts`. No event means no observed measurement. Keep verified Stripe enrollments and external sales records as the source of truth. Checkout starts, page visits and bookings are separate actions.
- The game dashboard reports standalone gameplay separately. Avoid adding game session totals to GA4 visitor counts.

## Verification

Run `node --import tsx --test tests/owner*.test.ts` and `node_modules/.bin/tsc --noEmit --incremental false`. Verify the signed-out response, both current and prior periods, search filters, the actual GA4 property time zone and report statuses in the owner preview. Never log Google tokens or copy preview credentials to production.

## Google Business Profile attribution

Use the canonical homepage with `utm_source=google&utm_medium=organic&utm_campaign=google_business_profile` only on the profile Website button. The filtered GA4 query deduplicates users across aliases. Untagged visits cannot be recovered.

A connected profile with HTTP 429 can show an optional dated click snapshot from the existing Windsor.ai connection. Apply migration 20261227030000 to the appropriate environment. Load only date and WEBSITE_CLICKS totals for the configured listing via a trusted operator. No visitor identifiers or tokens belong in that table. Snapshots do not refresh automatically. The dashboard prefers a successful Google response, never combines sources and hides the snapshot after disconnect. For a zero quota, check [Google's prerequisites](https://developers.google.com/my-business/content/prereqs).

## Private preview Business Profile connection

Use the approved Dance With Ceech Reviews project (907210884229). Enable Business Profile Performance API and verify quota. Register the preview OAuth web callback at `https://beatfirst-engagement-staging-ceech.vercel.app/api/auth/callback/google-business`. Configure `GBP_GOOGLE_CLIENT_ID` and `GBP_GOOGLE_CLIENT_SECRET` only for the isolated staging branch in Vercel. Leave the website login credentials unchanged.

Reconnect Business Profile from the signed-in owner dashboard. Verify that the website click card reports the actual Google date coverage without the snapshot label. The Analytics and Search Console grants continue to use the website client. Until reconnection, existing Business Profile grants continue using the original website client.
## Production reporting

Use a separate web client in the approved Reviews project with the sole redirect URI `https://dancewithceech.com/api/auth/callback/google-business`. Set `GBP_GOOGLE_CLIENT_ID` and `GBP_GOOGLE_CLIENT_SECRET` for Production only. Apply the three 20261227 analytics migrations to the live database. Authorize both report connections from the live owner dashboard. Never copy a stored preview grant or its credentials into production. Check website clicks, Search Console results, GA4 reports and Groove activity after deployment.
