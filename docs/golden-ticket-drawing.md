# Golden Ticket drawing · January 6, 2027

Open [Golden Ticket in the owner dashboard](https://dancewithceech.com/admin/golden-ticket) and select **Refresh** for current counts and email status. The form collects email addresses only. Entries run from December 30, 2026 through January 5, 2027, Pacific time. A verified visitor can claim one ticket per day. Gmail aliases share a mailbox.

## Automatic drawing

Vercel calls the protected production route at **noon Pacific on Wednesday, January 6** (20:00 UTC). The application and database both enforce the 2027 window. The database commits the draw marker and randomized order together, even when there are no entries. Each eligible ticket has a chance. Only the first occurrence of each mailbox counts toward the prize order. The report shows the latest email for each entrant and the exact winning address for each prize.

The first three places receive individual emails offering 60, 30 and 10 minutes of coaching. Replies go to dancewithceech@gmail.com. Each winner has 72 hours from their notification to reply with a video or a private link.

The scheduler checks again every five minutes through 11:55 p.m. Pacific. Only pending emails are eligible for retries. Each selected ticket has a stable Resend idempotency key. The automatic retry window ends before those keys expire. The UTC schedule also covers some hours outside the drawing window. Those calls do nothing. Remove the Golden Ticket cron after this campaign in a routine deployment. Leave the Running Man cron in place.

## What the owner checks

1. After noon, refresh the report. Email acceptance means the provider accepted the request. Check for bounces in Resend. If the report still shows a pending notice, check the provider before contacting anyone manually. If a send succeeded before the receipt was recorded, use the actual send time to calculate the deadline.
2. Verify eligibility and track replies in the private inbox. If someone entered under multiple addresses, award only one prize. Keep private videos and contact information out of the code repository.
3. If a winner declines or misses their deadline, offer that same prize to the next unused alternate in the saved order. Alternates are manual because the system cannot judge a video or read your inbox. Give each alternate their own 72 hours. Record the next unused place privately. Never run a second drawing.

To check the next alternate as the owner in the production Supabase SQL Editor, start with place 4. Increase the place for subsequent alternates. If there are no more eligible alternates the query returns no rows.

```sql
select d.place, r.email
from public.golden_ticket_draw_2027 d
join public.golden_ticket_requests r on r.id = d.request_id
where d.place = 4;
```
