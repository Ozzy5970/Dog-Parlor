# Groomers diary

## Rehearse

Use Node 24 and npm ci. Run `node --test tests/diary.test.mjs`. To run the private rehearsal locally, set VITE_REHEARSAL=yes for the Vite process and use npm run dev. Use only fictional details. The rehearsal stores data in this browser and never opens WhatsApp or calls Supabase. More → Reset practice day restores the sample. Keep that variable unset in every real build.

## How to try it

* Open Zach’s Notify. Choose the 20-minute estimate for an editable draft without signing off the groom. Choose Ready now to review the work and prepare the message. Staff must press Send in WhatsApp on a configured real site. No delivery confirmation is inferred.
* If a person is already at reception, tap the visit, choose Hand over and verify the groom and recipient. Use the payment selector to record the outstanding amount in the same transaction. A separate payment can be entered ahead of time. The app records external payments and refunds, it does not move funds.
* Try Bella’s prepaid handover and compare More → Cash-up. Choose a dog to enter a partial payment, correct a price with an owner adjustment, record an expense or review history. Cancellation removes the proposed charge. Refunds require a separate recorded action.
* Use Customer view to make a request. Add another dog to try a family booking. Staff review the whole group. A single payment can settle the outstanding balances, while each dog is released individually.
* Staff can sign in with their own account and clock their own shifts. Use More to see owner actions, pause requests, set closures or adjust the service menu. The sample role switch exists only in rehearsal. Trial the chime after the first tap with the page awake and online. Requests refresh every 20 seconds.

## Deployment boundary

This branch replaces the old scheduling and reporting paths together. Do not deploy the database migration independently to a serving environment. It retires the legacy writers, including the old service role booking RPC. The previous Edge Function must be disabled during cutover. The June capacity migration is recovered from the linked project's migration history. Compare versions before applying migrations to a new environment. Review old seed and cleanup scripts separately. Do not run demo data scripts on a live database.

1. Rehearse in an isolated Supabase staging project using synthetic records and verify a backup restore. Compare the business hours, blocked times, public contact details and services with the owner. Confirm or remove “Full Was” at R1,000 before launch. No automatic changes to that item are assumed. Confirm transport, timing, maximum dogs, who may adjust charges, cancellation policy and refund rules.
2. Apply versioned migrations in order in staging. Configure the parlour Edge Function with DIARY_BUSINESS_ID, TURNSTILE_SECRET_KEY and optional DIARY_STAGING_ORIGIN (exact HTTPS origin). Supabase supplies its URL and service credential. Deploy parlour with the supplied config. Staff identity is verified using Auth getUser and the database profile. Supply VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY and VITE_TURNSTILE_SITE_KEY to the frontend. Configure Turnstile and CSP for staging. Never expose the service credential in the browser.
3. Compare existing booking counts by status and contact records with the snapshot. No historic receipts are inferred from current prices. Legacy completed rows are grouped under history for review, they do not prove physical handover. Check all dogs present and reconcile any legacy deposits separately before switching. Legacy household links, pets without bookings and archived records remain in the original tables and are not fully surfaced here. The new directory is visit-based. Plan additional import work if needed.
4. Verify actor isolation, grants, changes to roles during a session, two devices claiming the last space, retry after lost connectivity, midnight and closure behaviour. Test owner, staff, anonymous and unrelated accounts. Confirm no alternate legacy writers or grants remain. Test WhatsApp on the parlour device with a consenting internal number. Confirm that payment and collection are separate. Reconcile a paper day down to individual payments before enabling real traffic.
5. With the agreed switch window, pause writes and back up first. Apply the tested migration, Edge Function and matching frontend together. Smoke-test each role before reopening. If a gate fails, keep intake paused. Preserve the private change journal, reconcile any new records, and restore the verified matching frontend, database and previous function as a unit before reopening.

## Boundaries to verify before launch

This is a small single-parlour design. A private per-business JSON snapshot with a compare-and-swap revision and a unique request key commits alongside an append-only change journal. Simultaneous edits conflict rather than overwrite. On an uncertain response verify the latest state before submitting a fresh command. A stale form requires reopening. There is no offline queue. Public requests use a separate allowlisted projection. Staff need individual accounts, screen locking and access to client records and transaction history to perform reception and till duties.

The snapshot moves full visit history through the server on reads. Measure size and latency under representative volumes and partition or paginate before outgrowing it. The 30-minute rolling allowance for overdue dogs and the 24-hour maximum request hold are provisional. Physical attendance, availability by dog size and groomer workload still need human judgement. Electronic receipts, stock, payroll, automatic WhatsApp sending, delivery tracking and forgotten offline entries are outside this release.
