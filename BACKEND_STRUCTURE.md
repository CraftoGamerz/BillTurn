# BillTurn Backend Structure

## Phase 51 — Daily spending, Winter and update policy

Latest GitHub release notes may contain a standalone Minimum version: X.Y.Z line. Require update only when installed < minimum <= latest verified version. Keep this line on later releases while enforcing the floor. Remove it to make updates optional. Ignore malformed or ambiguous directives. Cache the last validated required release for offline restart and revalidate on resume. Clear after upgrade or a successful policy withdrawal. No server version enforcement.

## Phase 50 — Repayments, repeated items, Settings and history

Do not age surplus debt for the time spent awaiting approval. Preserve original expense dates and FIFO order.

For edits only replace room-wide approval cutoff with FIFO allocation checks in the app, including reciprocal offsets and replay against proposed changes. Firestore continues enforcing roles, windows, validated cents and atomic revision writes. Payments remain authoritative. On Spark the allocation guard is client-side. A modified client with edit access could bypass the guard. Deletions retain the original server approval cutoff. No schema changes.

Keep creator recovery and permitted full or scoped exports. Verify identity and room after selection and before writing. Reuse one debt index for all exported pairs. CSV needs no rule or schema changes.

Keep all member records for financial lookup. Filter current UI and pending task selections without rewriting shared history.

## Phase 49 — Setup and access

Reserve removedAt (server timestamp) on inactive membership tombstones. Allow only owner removal of another non-owner or self removal if not an active owner. Clear profile, privileges and push tokens. Block reactivation and document deletion for tombstones. Retain original ledger identifiers. Reauthenticate before self-deletion, check owned rooms on server, clean up own memberships then delete Firebase user. No Google account deletion. Check GitHub latest stable APK metadata daily with network, once per newer release, honoring check and notification preferences.

## Phase 48 — Launcher badge

No database writes or FCM changes. Record the pending inbox signature locally while active to prevent replay. Retain scheduled reminders.

## Phase 47 — Update prompt

Use the existing GitHub latest endpoint and signed installer. Keep one request in flight. Retire the six-hour delay and permanent per-version dismissal. Retain automatic check opt-out and manual retry.

## Phase 46 — Rooms and invitations

Read own active members by userId and isActive, verify room availability, switch without writing membership. Explicit join uses existing transaction and rules. No schema changes. Store default room ID per uid locally. Accept only supported links and safe room codes; use a fragment on the HTTPS invite page. No automatic join or role assignment. Update check preference stays on device.

Batch pair lookups only within a single ledger snapshot. Preserve FIFO, offsets, approved credits and deduplication. No persistence changes.

## Phase 45 — GitHub updates

Unauthenticated GET https://api.github.com/repos/CraftoGamerz/BillTurn/releases/latest. Require stable vX.Y.Z, release body and BillTurn-vX.Y.Z.apk with matching GitHub download URL, size and sha256 digest. Validate package, installed signer and higher versionCode before Android installer. No financial data sent.

Reassemble ordered draft assets, verify expected SHA-256, upload full APK to draft. Never auto-publish.

## Phase 44 — Minimal interface

Presentation only. No changes to persistence, permissions, calculations or synchronization.

## Phase 43 — Color and motion release

The visual release uses the existing ledger and Firestore rules. Phase 42 rollout requirements still apply.

## Phase 42 — Ledger and daily-use improvements

Retain Spark transactions and existing record shapes. The client adapter checks for identical outgoing pending payments under the shared financial revision. Same-ID retries still use the existing transaction receipt. Creator deletion bypasses age only. A lender can delete their own eligible loan under Payments access, the edit window and the existing approval lock. Deploy updated rules before enabling these deletion paths in production.

## Firestore hierarchy

- `rooms/{roomId}`: `name:string`, `currency:string`, `activeSeasonId:string`, `ownerIds:string[]`, `createdAt:number`, optional rules/electricity metadata.
- `rooms/{roomId}/members/{roomId_uid}`: authenticated identity, role, active/home state, avatar/push token.
- `foodCatalog`, `expenses`, `payments`, `tasks`, `seasons`, `auditLogs`, and optional pair ledgers are room subcollections.

## Core records

- Phase 14 additive fields: Expense.utilitySettlementVersion?:1; ExpenseItem.lineId?:string, parentLineId?:string, assignedAmounts?:{memberId:string,amount:number}[] (optional exact full-line share overrides, sum equals the computed un-overridden line total). One parent level only; grouping never affects charge sums. Payment.settlementVersion?:2, approvedAt?:number; pending v2 requests contain empty allocation lists, finalized on acceptance. RoomRules.overdueDays?:integer 1–3650 and overdueRecoveryPercent?:integer 1–100, defaults 21/20.
- Carry-forward is a read model over unique expense/payment IDs, not a copied collection. PendingItemDebt adds sourceSeasonId and retains original expenseId/date. All eligible room obligations and accepted payments participate, regardless of current season. Legacy electricity remains excluded; new flagged electricity participates. Session deletion must refuse financial records rather than silently orphan carry-forward sources.
- Payment requests use a caller-persisted Firestore document ID; existing IDs are acknowledged only for matching payload/parties. Pair lock IDs sort member IDs and hold a revision. Acceptance fetches financial documents between revision reads, rechecks room/pair revision inside the transaction, and retries enumeration if a concurrent settlement changed it. Amount/parties/createdAt are immutable. Approval/rejection is allowed after cancellation expiry; approved deletion is forbidden. Audits commit with payment transitions.
- Overdue state is derived locally from accessible source creation/aging and accepted-payment events; approvedAt falls back to createdAt for legacy payments. Red-mode episode baselines use aged unpaid source amounts, not total spending or pending requests. No new server collection or notification category.
- Acceptance atomically marks referenced expenses with `settledByPaymentId:string`; payment `settlementExpenseIds:string[]` lists those real source IDs (credit IDs are excluded). A marked expense permits only descriptive edits inside its existing window and cannot be individually deleted. This transaction marker closes the race between payment acceptance and an expense edit/delete. Legacy settled expenses remain guarded by reference checks until first newly accepted allocation marks them.

- Phase 13: `rooms/{roomId}/expenseRequests/{requestId}` stores creator UID, expense ID, immutable payload fingerprint and timestamp as an atomic Add receipt. Member reads own existing receipts; nonexistent receipt reads are allowed to authenticated active members for create transactions. No client update/delete, so old retries cannot recreate a removed expense. Expense/audit/receipt commit together.
- Optional `RoomRules.expenseEditWindowHours` integer 1–8760, default 24; elapsed original `createdAt` controls individual expense update/delete for all roles. New creation time must be close to server time; legacy data remains readable. Owner-only audience migration is exempt from edit expiry. Existing authorized whole-session deletion (season already removed) and owner room deletion (room marked deleted) remain separate cleanup workflows exempt from individual expiry.
- Titles are limited to 120 single-line characters; existing catalogue item names retain their 500-character validation ceiling. New quick-entry item names use a 120-character UI limit.

- Expense: `seasonId`, title, expense `date`, `createdAt`, creator, total, split method, items/consumers, payer IDs and allocations, optional guests/utility period.
- Item: name/catalog ID, base price, amount mode (`per-person` or `split-total`), consumers with quantity/extra/override foods.
- Guest: expense-local ID/name and a real sponsor member ID.
- Payment: season, from/to active member IDs, nonnegative amount, method/status, waterfall allocations, optional opposite offsets, note, credit, and optional admin-adjustment metadata. New payment writes reject receipt/photo metadata.
- Season: name, start/end date and active marker. `Room.activeSeasonId` is the room-wide default; UI view selection is device-local and is not authoritative accounting state.

## Business logic

- v1.0.10 catalogue ranking is client-derived from accessible non-utility expense items/additional foods/legacy overrides, one usage per catalogue food per expense. Matches catalogue ID first, unambiguous normalized name only for legacy/missing IDs. Counts precede creation recency, then stable name/category/ID ties. No Firestore schema, permission, listener or write changes.

- Member share is calculated per item, then guest share is assigned to the sponsor. Payer contribution is independent of consumption.
- Guest analytics are client-derived from active-session expense items. Guest names are whitespace-normalized and compared case-insensitively; no guest collection or durable identity is introduced.
- Pair debt = debtor consumption funded by another payer, reduced only by approved payment allocations. Reciprocal debt is represented with explicit offset allocations.
- Admin small-remainder settlement plans are deterministic by member pair, skip pending requests, clear both itemized directions, and create approved `Admin settlement` records. They are accounting adjustments, not cash transfers.
- Expense ordering uses `date DESC`, then `createdAt DESC` within the selected session.
- Phase 14 session deletion is admin-only, rejects the last remaining or any financially populated session, and atomically chooses a replacement default for empty-session deletion. Original records are needed by room-wide carry-forward. Canonical pair locks are not cleared by cycle creation/default switching.

## Validation and authorization

- v1.0.9 adds no financial schema or backend dependency. Client review consumes the existing canonical item/member accounting helpers; creator membership cannot be deactivated or left without a future explicit ownership-transfer workflow.

- Room subcollection reads require active membership. Financial reads additionally require an involved-member audience or owner/explicitly authorized admin. Normal writes require the actor/member relationship specified in `firestore.rules`.
- Normal payment create: sender is authenticated member, amount > 0, status pending.
- Admin settlement create: actor is admin, `isAdminAdjustment=true`, status approved, exact method, approver ID, valid allocations, and amount may be zero for exact reciprocal offsets.
- Payment creation and deletion are Firestore-only. There is no receipt field, file upload, Storage rule, orphan cleanup, camera permission, or media permission in the active product.
- Legacy documents may still physically contain an old `receipt` map, but clients ignore it and no new write may add or change it.
- Room sync state is device-local UI metadata derived from listener snapshot metadata/errors. It is not written to Firestore and does not affect accounting.

## Notifications

- Function trigger sends only for a newly created pending payment document, directly to its active `toMemberId` token. Expenses, admin settlements, status changes, and audit records do not push.
- Task schedule presets compile to existing `activeDays`, `daysPerTurn`, and ordered `rotationMemberIds` fields, preserving legacy task compatibility.

## Deployment

- v1.0.8 adds optional Expense.note (max 500) and involvedMemberIds:string[] on expenses/payments/audit. Expense audiences include creator, payers, real consumers and guest sponsors; payment audiences include its two parties and linked expense audiences for accounting consistency.
- Member.canViewAllExpenses:boolean is owner-managed; owner is identified by Room.ownerIds containing auth UID, not the admin role. Owner IDs are immutable to promoted admins.
- Financial listeners use array-contains on involvedMemberIds for restricted members, without compound ordering indexes (sort client-side). Owners/permitted admins may query all. Audit deletion is owner-only.
- Legacy migration is an Admin SDK dry-run/apply script; writes derived audiences, including payment participants on referenced expenses, before strict rules deployment. Back up production data before applying. No new dependency or automatic production mutation.
- The owner can also prepare legacy audiences from Admin after updated rules are deployed. That action changes only access metadata; audit content remains immutable. Rules allow owner-only audit audience backfill.
- Expense deletion now refuses entries referenced by pending/approved payments instead of rewriting or deleting real cash history. Title/date/note edits remain available on settled entries. Full-history permission is required for whole-session deletion and room-wide remainder settlement.
- All eight listeners contribute to sync health: a room snapshot cannot hide a financial listener error or offline cache. Permission changes clear visible financial arrays and replace listener subscriptions.
- New client rollout must be coordinated: older clients neither calculate cross-cycle/v2 utility obligations nor finalize v2 pending-request allocations. Rules deny status-only approval of v2 requests. Do not mix old and new clients for settlement. Legacy utilities remain analytics-only; no retroactive debt migration is applied.
- Guest deletion anonymizes display name to “Deleted guest” in expense records, preserving IDs/sponsors and all monetary shares. This is deliberate financial-history preservation, not deletion of the whole expense.

- Native configuration targets Firebase project `billturn-007`; Firestore and Functions remain the only application backends required by payment creation.
- Firebase CLI deployment still requires an authenticated project owner, but enabling a Storage bucket is no longer an application prerequisite.

## Phase 29 — Authoritative financial API

POST financialApi, Authorization: Bearer Firebase ID token, JSON {roomId, action, payload}; response {result} or {error:{code,message}}. Verified token UID determines actor, never request fields. Actions: createExpense/updateExpense/deleteExpense, createPayment/transitionPayment/settlePairRemainder, anonymizeGuests, setHomeMode. Explicit allowlists reject unknown properties. Create timestamps, IDs, ownership, audience, totals, approval state and allocations are server-owned. Expense payload accepts editable item prices as purchase facts and validates finite/bounded line values, exact cents, contributors and active participants; totals are recalculated. Server reads room/member authorization inside every write transaction. A room financialRevision serializes financial mutations and full transaction queries prevent stale/new source races. Pending/accepted references lock financial edits and deletion; descriptive edits preserve audiences. Idempotent request receipts survive deletion.

_rateLimits/{uid}: server-only atomic 60-second window, 60 financial attempts (including retries/invalid requests); enforced before history reads. Login/signup are delegated exclusively to Google/Firebase Auth; no custom OTP/reset/AI/payment gateway routes. Strict Firestore rules deny direct expense/payment/receipt/pair-ledger mutation (owner access-metadata migration and explicit room teardown remain narrow exceptions). Database reads retain audience isolation.

Member.canManageHomeMode?:boolean defaults true for legacy compatibility and is creator-managed. Self Home-mode changes require this permission; creator can change anyone. Home-mode changes use the server to enforce active task-turn constraints. Promotion/private-history grants remain creator-only. No new broad privilege flags. All permission changes flow through live listeners.

Private Admin credentials/signing material stay outside the mobile import graph. Public Firebase client configuration is not a privileged secret. Deploy Functions, then restrictive rules, then client as a coordinated upgrade; older clients cannot write finances. Keep legacy audience migration prerequisite.

Phase 29 audit follow-up: task advancement and financially populated session deletion also require server authority. Add `advanceTask` (id, automatic, expectedUpdatedAt) and `deleteSeason` (id) intents; validate turn ownership or admin status, calculate scheduled catch-up server-side, and refuse deletion with source records. Existing screens and task schedule semantics remain unchanged.

Task schedule authority: new tasks persist creator-device `timezoneOffsetMinutes` (integer -840..840); automatic catch-up uses this stored offset, independent of the server host timezone. Legacy tasks without a zone use India standard time (-330), matching the current installation. Confirm/migrate legacy task offsets before rollout to other timezones; no client-supplied clock or catch-up target is trusted.

Owner room teardown uses `deleteRoom` with an empty payload. It transactionally verifies the creator and marks the room deleted to stop new writes, removes subcollections with Admin SDK, retains creator membership and room metadata until the final batch for retry authorization, then deletes those anchors. Direct client deletion is denied. This repairs the existing teardown path, whose batch attempted to delete the owner membership and financial records before marking the room deleted.

Phase 29 supersedes earlier direct financial writes and client teardown: all financial writes, Home mode, turn advancement, session deletion and room teardown use the server endpoint. Only the creator changes another member’s activation status; self-leave remains allowed. Room restoration uses a cached membership before live listeners, has a 12-second network deadline with Retry connection on failure, and no fixed startup delay.

Phase 29 final session audit: permission-denied membership/catalogue/task/session listeners clear the entire stale room context without signing out Google. Denied financial listeners clear displayed financial arrays while live member permissions switch query scope. Transport/offline failures keep authorized cached data. Validate stale callbacks and account-switch isolation with store-level fakes. Build a separate hardening APK at the existing version after final checks; no production rollout is implied.

Final Phase 29 policy supersedes earlier teardown exceptions: direct client deletion of rooms/financial records/sessions is denied; creator cleanup uses `deleteRoom`. Server actions and rule boundaries passed 21 emulator checks, including real Auth-token HTTP requests and disabled-account rejection. No production deployment has occurred.


## Phase 30 — Existing UI and live controls

Add optional roomRules.features map with boolean expenses/payments/tasks/catalogue/joining/reminders/exports flags (missing = enabled), editable only by creator. Existing admins retain existing other room-rule controls. Add console-only appConfig/controls.features with the same flags (global false overrides room true), read by signed-in clients. Rules protect direct task/catalogue/join operations and global config writes; financialApi checks global+room flags inside each mutation transaction (Admin SDK bypasses rules). exports is an app control over previously readable data, not a promise to revoke already downloaded information. Member.dueRemindersEnabled optional boolean defaults true and is self/creator editable. Server-only rooms/{id}/reminderState/{memberId}: lastAttemptAt/lastSentAt; daily scheduler checks canonical all-cycle pair net dues and reserves a 72-hour send slot atomically. No push amount or debt is taken from client input. Invalid tokens cleared only if still current. CSV uses record_type/id/parent_id/date/season/member/from/to/amount/status/detail; source expenses, shares, contributions, payments, allocations, current net dues and audit records are distinct typed rows (never add all types together).

Phase 30 verification: UI/native-layout regressions fixed and signed APK compiled; 89 app tests, 7 Functions checks and 24 backend/rules emulator checks pass. Android 14 production launch and isolated responsive screen/gesture checks passed. See IMPLEMENTATION-NOTES-phase30.md for operator controls and exact artifact. The retained native stack fails 16 KB page-size startup; native compatibility upgrade is required before universal-device release. No production deployment occurred.

## Phase 31 — Firestore index
Existing `collectionGroup("members").where("userId", "==", uid).where("isActive", "==", true).limit(1)` needs a collection-group composite index on `members`: userId ASCENDING, isActive ASCENDING. Keep it in `firestore.indexes.json` and reference it from firebase.json. Indexes affect query availability, not permissions; rules still protect data.
## Phase 32 — Read integrity and derived requests

Financial mutations increment room.financialRevision in their commit transaction. Client server reads bracket authorized expenses/payments/seasons with room revision/default-session reads; bounded retries reject changed/cache-only/obsolete generations and publish all financial arrays atomically. Derived due cards use stable pair IDs, net outstanding cents minus unique pending outgoing payments, without writing fake cash/approval records.

createLoan(requestId,toMemberId,amount,note) accepts only those fields. The authenticated actor is lender; borrower must be active/distinct, amount finite positive bounded whole cents, note <=500. Server creates Expense.kind='loan' in the active session with one borrower responsibility and lender contribution, atomic receipt/audit. Loan sources are immutable through updateExpense and use existing repayments, netting, partial settlement/carry-forward/reminders; spending/averages/picks exclude loans. Electricity duplicate metadata includes lastElectricitySeasonId, preserving original source sessions.

RoomRules.seasonTheme is an optional Normal/Summer/Halloween/Winter enum under existing admin room-rule authority. Feature switches and member permission grants remain creator-only. Firestore financial writes stay server-only, financial reads retain audience isolation. Strict audit note field/action/actor/time validation prevents forged financial events or mass assignment.

rooms/{roomId}/pushTokens/{memberId} contains token:string|null, self-only get/write and no client list. Legacy member.pushToken requires the tested dry-run/apply migration; updated server reads private first and falls back only for rollout. Server-only notificationDeliveries leases permit one delivery attempt per payment/loan source. reminderState reserves a 72-hour interval and respects member/room/global pauses. A payable reminder uses a quiet channel without launcher counts.

financialApi verifies revoked/disabled identity and rechecks membership/privilege inside transactions for all 13 actions. Distributed _rateLimits enforces 60 financial attempts/UID/minute plus a hashed export bucket of 5/minute. Native auth owns tokens. Explicit domain errors retain readable 401/403/404/429 semantics; programming/SDK failures are generic. CSV preserves original names/dates/sessions, canonical shares/contributions, reverse-direction non-cash offsets and loan row types; typed rows must not be summed across representations.

No payment gateway, merchant checkout, password/OTP/reset or AI endpoint exists. Expense prices are purchase facts validated by the server, which recomputes totals. Production Functions/rules/index deployment and legacy migrations remain manual rollout requirements; local emulator success is not production security verification.
## Phase 33 — Integrity and availability
Retained verified snapshots remain scoped to the same identity/room/permission generation. Refresh never publishes partial arrays; denied access clears data even if previously ready. Same-scope transport failures retain the verified snapshot and report staleness. APIs retain server authority; missing deployment cannot be repaired by direct client writes. Preserve HTTP error status/code through formatting; classify 404 as missing record or unavailable service according to structured server response.

## Phase 34 — Creator authority
Extend owner-only member update allowlist with validated boolean homeMode; regular/delegated admin direct writes remain denied. Creator-only Home transactions derive actor from auth UID, verify latest room ownership/active actor and target within the transaction; only homeMode changes. Owner task-turn override is deliberate and mirrored by setHomeMode API. featureEnabled adds an optional verified-owner parameter: owner bypasses room switches, respects global service pauses, with owner CSV recovery exempt from export flags. UI never supplies authority to the API; server derives owner status. Native owner CSV export reads through rules, caps each collection at 10,000 records, rejects cache/pending/revision/authorization changes and uses canonical formatter. Financial facts/statuses remain server-only.


## Phase 35 — Item payment ownership
ExpenseItem.payerAllocations?: PayerAllocation[]. When any line has this field, every line must have nonempty unique active-member allocations matching its computed total in cents. Aggregate payer IDs/amounts must exactly match sums of line funding. Normalize/preserve the field. Canonical debts computed per line with guest sponsorship, then reciprocal pair netting only. Legacy no-field records retain previous accounting; never fabricate historical item funding. Existing settled-edit guard includes normalized item allocations.
Item payers remain server-validated and financial writes server-only. Away read markers are per member/device and do not change financial data. Cached identity is never authorization. CSV save reports completion/cancel/failure clearly and preserves export data for a folder retry.

Read-only live inspection confirms zero deployed functions and local/live rules match. Save Expense requires deployment of the existing authoritative API; never loosen financial rules to work around missing deployment.

11 October authorized rollout: current rules and indexes deployed successfully. Cloud Functions deployment rejected by Firebase because the project lacks Blaze; no billing change. Financial actions remain unavailable live until backend deployment succeeds.

Phase 36 does not loosen financial authorization or rewrite history. Existing per-item payer validation and canonical amounts remain authoritative. Default-payer selection state is represented by absence of explicit draft payer allocations; it is not stored as a privileged server field.

## Phase 37 — Firebase Spark runtime (supersedes Functions-only writes)
Use immediate authenticated Firestore posting on the existing free project. No new hosted backend, billing upgrade or creator approval step. Financial writes must have strict database rules, atomic revision and per-user write throttles. Store each new expense item as a bounded canonical money record (integer-cent participant shares and payer amounts); reconstruct the existing grouped Expense model on reads. Raw item presentation metadata is not authoritative for balances. Retain legacy records and their accounting, never silently rewrite them. Payments store immutable transfer facts with recipient-controlled approval; allocation plans are derived from approved facts, not writable payment status/allocation totals. Owner settings and global pauses remain enforced. Existing reminders use local device scheduling; no claim of server push delivery while every device is offline. Document/test Spark quotas and bounded item participant counts.

37.2 canonical schema: expenses/{actorId}__{requestId}__{index} stores sparkVersion=1, integer-cent sharesCents/paidCents maps (max eight identities each), totalCents, groupId, itemIndex, author UID, serverCreatedAt, active season, involvedMemberIds and non-authoritative sourceJson. Both maps must sum exactly to totalCents. Existing grouped Expense UI is reconstructed. Max100 items; no approval step. sparkGroups stores immutable actor/fingerprint receipt. Member identity registry is append-only and each added identity must be active in that room. Atomic room.financialRevision and _sparkRateLimits/{uid} (60 writes/minute) protect commits. Ledger review uses immutable sender/recipient/amount and recipient-approved status. Allocation arrays are rebuilt from approved transfer facts, never writable totals. Native SDK refreshes/stores Firebase credentials.
Compatibility: old expenses retain original accounting and are financially read-only. New edits retain item count and active season, obey edit window, and freeze once a later payment is approved; this is intentionally broader than the old linked-payment lock. Legacy pending payments can be reviewed by their recipient, discarding old proposed allocations. Tiny creator/admin remainder adjustments are capped at1 currency unit. Task turns advance manually; no offline server scheduler. Guest identity anonymization supports new records; legacy guest identity removal requires migration. Legacy owner audience-only migration remains supported.

Rollout: all room members must install the Spark-compatible APK before new-format expenses are posted. Earlier APKs expect the legacy record shape and cannot reliably read canonical item records. No existing financial history is rewritten during deployment.


## Phase 38 — Item picker improvements
No schema/rules changes. Picker updates existing consumer.additionalFoods only for selected item consumers; preserve quantities and explicit payer allocations, which existing save validation checks. Prices remain user-reported expense amounts subject to existing canonical cent validation.
