# BillTurn Product Requirements

## Phase 51 — Daily spending, Winter and update policy

Replace Home trend line with daily bars. Retain private scopes, 7/14 days and drilldown. Show total, daily average and peak shortcut. Give Winter shared controls an icy finish. Let publisher set minimum version without a paid service. Older installed clients cannot enforce it retroactively.

## Phase 50 — Repayments, repeated items, Settings and history

Overdue warnings reflect approved repayments immediately. Dismissed requests have no effect.

Keep export in Settings only. Allow unrelated edits after repayment. Support repeated catalogue lines with independent prices and recipients. Count active room members only.

Remove collapse flicker for expenses and nested items. Make admin CSV saving reliable without widening access.

Refresh live counts after removal. Preserve historical references.

## Phase 49 — Setup and access

Notify Android users once per newer verified stable release while away. Add creator-only permanent room removal, self account deletion, setup, sharing, clearer profile metrics, keyboard-aware navigation and responsive resume. Preserve ledger history and opt-outs.

## Phase 48 — Launcher badge

Clear the launcher badge on open without resolving pending requests or disabling future alerts.

## Phase 47 — Update prompt

Offer a newer stable build when Android opens. Keep update controls reachable even with long notes.

## Phase 46 — Rooms and invitations

Google signup, multiple active memberships, device-specific default, confirmed link joins, faster item selection and transitions, richer seasonal colors, optional automatic checks and release history. Keep room permissions, balances, draft isolation and manual releases intact.

Include smooth rolling expense disclosure and bottom-up sheet and Settings motion.

46.3 Remove the Home live time badge and skeleton placeholder. Retain offline and error feedback.

Keep navigation responsive on large ledgers without changing totals or payment order.

## Phase 45 — GitHub updates

Provide GitHub version control and an optional Android update with release highlights. Protect private files and preserve signing identity. Remove the overlapping Home add shortcut while retaining both direct actions.

Support controlled staging of the same signed APK in parts when a single upload repeatedly resets.

## Phase 44 — Minimal interface

Simplify the full app with a consistent financial hierarchy, quieter surfaces and meaningful icons. Preserve ledger behavior, routes and accessibility.

Ensure the daily chart fits phones and tablets.

## Phase 43 — Color and motion release

Refresh app colors, layout and everyday motion, and package a standalone Android APK.

## Phase 42 — Ledger and daily-use improvements

Improve Home, dues and history navigation. Keep selected item payers when the price changes and offer explicit rebalancing of manual contributions. Prevent identical concurrent pending payment requests. Allow creator deletion regardless of age while retaining confirmed-payment and legacy ledger protections. Allow lenders to remove eligible loans. Add a Controls section using existing room and member permissions.

## Purpose

BillTurn is an Android-first shared-room expense and chore application. It records item-level consumption, multiple payers, pairwise settlements, room sessions, utilities, and admin controls without incorrectly transferring one member's debt to another. This project also maintains a CAA presentation manual and a concise seven-slide presentation that explain the current product and its real implementation boundaries.

## In-scope features

### Phase 14 — Dues, settlement and member allocations

- Carry unpaid room obligations into each current cycle by projecting unique original sources, not creating copied expense/debt records. Preserve original dates/season IDs, apply accepted payments across cycles, and never reset obligations when switching the default session. Current-cycle spending analytics remain cycle-specific.
- Create lightweight idempotent payment requests; recompute final cent-based allocations on acceptance against fresh data serialized by an unordered pair lock. Accepted records update local balances immediately after commit and sync through existing listeners. Payment amount/parties become immutable; cancellation uses the configured expense edit/remove hours. Approval/rejection is a review transition and remains possible for an old pending request. Accepted cash records cannot be individually deleted.
- Keep existing settlement math, repair equal-split penny overflow and concurrent remainder adjustments. No silent write-off; admin adjustments remain explicitly labelled.
- Show assigned share and paid contribution per person. Item funding is an explicitly labelled proportional allocation of recorded expense contributions, not a claim that item-level cash payments were recorded. Swipe-left/member Adjust opens a total-preserving reassignment, transferring cents between two selected consumers; existing authorization, expiry and payment-linked financial locks apply.
- Preserve legacy parent/sub-item metadata when reading old expenses. In the current composer every new line is independent; do not create nested lines or cascade-delete historical charges.
- New electricity bills opt into ordinary member debts/contributions/settlements. Existing utility records without the version flag remain analytics-only. Permit choosing participating members, default all active members, using existing contributions controls.
- Overdue mode requires both an unpaid source older than configured days (default 21) and a negative net room balance. An accepted non-adjustment payment reducing the episode's aged outstanding sources by at least configured percent (default 20), or a nonnegative net, clears the mode. Percentage progress is cumulative within an episode; relief is retained for those sources until a newly overdue source appears or that relieved debt increases. Reconstruct deterministically from source/payment events; no editable cosmetic override.
- No unrelated redesign, new dependencies, production deployment or APK version change. Keep privacy-scoped reads and legacy compatibility; test cross-cycle, multi-member, partial/concurrent payments and exact-cent invariants.

### Phase 13 — Existing expense reliability and history search

- Persist one Add request ID per draft; atomically commit expense/request receipt/audit. Retries acknowledge the original result and never resurrect deleted expenses; separate purchases get distinct IDs regardless of equal title/amount/date.
- Validate single-line titles (1–120 trimmed characters), finite cent amounts (total >0 up to 10,000,000), unique active payers and exact allocations; reject invalid entries before normalization. Preserve existing catalogue item names up to the established 500-character limit; new quick-entry names remain capped at 120.
- Admin-configurable expense edit/remove window, default 24 hours, range 1–8760 hours, measured from original creation for all roles. Existing creator/admin permissions and payment safeguards remain.
- Refresh subscriptions on foreground/manual refresh while preserving chosen session. Compact expandable history; exact YYYY-MM-DD date filter, Only me (payer/consumer/sponsor) and Added by me filters; per-person search across expenses/dues/payments, before pagination.
- Share indexed, accent-insensitive, token-based typo-tolerant relevance search across catalogue and history. Exact matches precede fuzzy matches; numeric/date searches remain exact. Calendar/chart date dots reveal entries for that date.
- Keep midnight UI and existing architecture/dependencies. No unrelated redesign or production deployment; test create/retry/edit/delete/search and rules boundaries.

### v1.0.10 — Midnight blue/purple refinement (supersedes forest styling)

- Replace green identity/surfaces with high-contrast midnight blue, indigo actions and lavender highlights; keep semantic success/warning/danger colors only for statuses.
- Fix Admin member action overlap with separate wrapping controls and Home avatar rail edge clipping with content padding.
- Rank catalogue choices by usage in accessible synced non-utility expenses: count each food once per expense, include additional foods, break ties by latest use then name. No extra tracking writes or access to private records; new/unseen items remain searchable.
- Native warnings/confirmations and date dialogs must use an explicit dark theme regardless of device light mode. Preserve existing confirmation behavior.
- Retain accounting, privacy, notes, drafts, profile credit and photo removal. Build v1.0.10/code 11; report device/production limitations.

- Google/Firebase authentication and one active room per signed-in user.
- Itemized expenses with an editable date, equal/manual/remaining splits, per-person or split-total item allocation, variable quantities/extras, multiple payers, expense-scoped guests, and local drafts.
- Pairwise balances calculated from each member's consumption and payer contribution. Approved payments clear itemized debts oldest-first; opposite-direction debts are netted explicitly.
- Payment requests with notes, approval/rejection/cancellation, due allocation previews, and payment-request-only notification behavior. FCM support is in the codebase; remote delivery depends on a deployed server trigger. The current Spark-compatible runtime provides device-local reminders and must not promise remote push delivery.
- Expense/payment history ordered by expense date, editable through long press where authorized, with bounded/collapsible detail lists.
- Home, self-expense metrics, smooth charts, member insights, utilities, tasks, profile, and an admin panel.
- Room sessions: view any session locally, admin can make a session the room default for everyone, and admin can delete a session while preserving at least one.
- Settings: keep season/session viewing controls out of the main header; provide local session selection, return-to-room-default, manual sync refresh, and concise room permission context in one responsive settings surface.
- Settings quick actions: provide premium shortcuts for Add Expense, Payments, Tasks and Admin (when authorized), and centralize the existing Home Mode preference so high-frequency controls are easy to reach without duplicating state across Profile.
- Action Center: provide a compact, derived attention sheet from the top bar for pending payment approvals, task turns, and the existing overdue state. Items link to the existing workflows and do not create a second notification or ledger system.
- Home insights: show a private, derived seven-day spending comparison with top category and largest entry, and let the smooth trend chart switch between seven and fourteen days without changing stored data.
- Composer guidance: expose a compact, live progress rail for Details, Items, Contributions and Review so a large expense can be completed quickly without changing the existing save validation or draft behavior.
- Smart picks: show up to five active, non-locked catalogue items at the top of the Add Expense picker, ranked by the existing usage/recency ordering. Tapping a pick toggles it into the current expense; no new tracking writes or accounting behavior are introduced.
- History quick views: expose compact presets for All, Recent 7D, My activity, and Electricity. Presets only compose the existing person/date/utility filters; show a live matching count and total with a clear-filters action.
- Settlement pulse: show a derived net room position (owed minus owing), pending-request attention, and one next-action shortcut on Payments. It must never create a second balance or notification system.
- Task spotlight: add a derived rotation summary and All/My turn filter to Tasks. Filtering is local to the screen and never changes rotation order, turn dates, or completion rules.
- Profile snapshot: show compact derived counts for expenses added by the signed-in user, active roommates, and task rotations. It is informational only and does not expose private history beyond existing profile access.
- Payer invariant: for a four-person ₹400 expense with ₹100 shares, A paying ₹250 and B paying ₹150 makes A a ₹150 creditor and B a ₹50 creditor; C and D owe only their own ₹100 shares. A payer is never assigned another member's share before their own contribution is consumed.
- Contribution preview: Add Expense must show each selected payer's recorded contribution, own consumption share, and surplus/shortfall label using the same cent-safe calculations as settlement.
- Member action shortcut: Member Insights may open the existing PaymentModal with the selected roommate preselected, even when the roommate currently owes the signed-in user. It must not create a separate payment path.
- Admin-only small-remainder settlement. It creates approved, auditable accounting adjustments in payment history, sends no payment-request notification, and skips pairs with pending requests.
- Direction-locked horizontal swiping between Admin Panel sections, with visible chips as an equivalent navigation path.
- First-render chart animation, a compact always-visible Add item/New item affordance, and an adaptive app icon whose foreground is prominent without being cropped by Android masks.

## Requirements and constraints

- Money calculations round to integer paise/cents and remain deterministic across clients.
- A payer first covers their own consumption; only their excess becomes credit against other consumers.
- Guests never become room members; their share belongs to their selected sponsor.
- Payment creation must have no photo capture, gallery, upload, receipt metadata, or Cloud Storage dependency, and the APK must request no camera or media-library permission.
- Backdated expenses sort by expense date, then creation time, rather than appearing as today's newest expense.
- Panels and forms must remain scrollable with the Android keyboard and must not use competing vertical swipe-to-collapse gestures.
- At least one session must exist. Only admins change the room-wide default session or delete sessions.
- Existing legacy documents with optional fields must continue to render and calculate safely.
- Fixed-plus-rest and exact payer inputs must preserve in-progress decimal text (`1.`, `0.5`, deletion) and must not reformat or erase it until editing is committed.

## Success criteria

- The ₹360/three-person example with payer contributions ₹260 and ₹100 leaves the second payer owing exactly ₹20 to the first payer.
- Member insights scroll on Android and initially show only current dues; history sections expand on demand.
- Missing-title validation brings the Add Expense title field into view and focuses it.
- Payment creation succeeds independently of Firebase Storage availability and cannot be blocked by camera or receipt-upload rules.
- Home personal-summary cards stay in one compact horizontal row so the seven-day graph is not pushed unnecessarily below the fold; its launch skeleton mirrors that structure and uses a long, low-contrast, feathered left-to-right shimmer on a 45-degree diagonal.
- Home reports actual Firestore snapshot state (connecting, live, cached/offline, or sync issue) instead of presenting the newest expense date as a sync timestamp.
- Admin guest analytics group expense-scoped guests by normalized display name and show visits, sponsored consumption, sponsors, items, and recent activity without turning a guest into a room member.
- Task rotations support schedule presets, quick turn-duration choices, a selectable starting member, next-turn preview, and explicit admin/manual advancement while retaining existing active-day accounting.
- When the remote notification trigger is deployed, only a newly created pending payment document is eligible to notify its recipient; expenses and secondary audit writes remain silent. The current Spark-compatible runtime must be described as device-local reminder support until remote delivery is deployed and verified.
- The downloadable BillTurn manual is written for app members and administrators to read independently. It explains the app's screens, workflows, accounting examples, technology, permissions, data boundaries, and user-relevant limits in direct product language; it contains no presenter coaching or internal QA notes. It uses embedded Arial MT sans-serif, readable typography, clear diagrams, Android screen examples, and credits “Presented by team CompileX” with a subtle “COC FUN” mark on the final page.
- The CAA slide deck tells a seven-step story: motivation, product, accounting principle, architecture, user journey, safeguards, and closing purpose. It is editable, visually minimal, branded for Team CompileX, and describes only verified capabilities and limits.
- Admin pages respond to horizontal swipes without stealing vertical scrolling or form touches.
- The launcher artwork is visually closer than v1.0.3 while retaining a safe margin in circle, squircle, and rounded-square masks.
- Entering payer contributions in Fixed + rest or Exact amounts remains stable while typing and still validates to the expense total.
- Small balances at or below an admin-entered threshold can be cleared once and appear as “Admin settlement” in Payment History.
- Unit/regression tests, TypeScript checks, Firebase rules emulation, and the release APK build pass.
- The final manual has been rendered and page-reviewed for readability, correct example arithmetic, arrow direction, screenshots, and both requested credits.

## Out of scope

- Bank transfers, payment-gateway processing, payment-photo attachments, OCR, gallery selection, guest login, cross-room consolidation, and silent destruction of financial history.

## v1.0.9 nature-theme follow-up

- Recolor all native screens/components into a coherent dark forest theme: deep green surfaces, fern actions, mint highlights, sage secondary text and warm amber/rose status colors. Preserve readable contrast and avoid decorative bitmap assets/dependencies.
- Add meaningful navigation/section icons and a quiet, readable “Created by COC FUN” Profile footer.
- Group the expense composer into Details, Items & people, Contributions, and Review. Catalogue category filters and per-person review help prevent wrong-person/amount mistakes while preserving existing per-person/shared-total, quantities, extras, guest sponsors and multi-payer methods.
- Keep all numeric text stable during editing, warn before allocation-mode changes that ignore overrides, and validate complete item/participant/allocation totals before saving.
- Revalidate account/privacy/session/sync boundaries. The creator cannot leave or deactivate their own membership and orphan owner-only controls; ownership transfer is not introduced in this release.
- Build v1.0.9/code 10 after tests. Production migration/rules deployment and real-device QA remain explicit rollout prerequisites, not claims of zero defects.

## Core privacy release requirements (retained from v1.0.8)

- Responsive premium home and expense composer: items first, compact progressive sections, safe-area/keyboard scrolling, optional 500-character notes in drafts and history.
- Preserve entered payer contributions even before item totals exist; reject overspending allocations at save, never silently clamp user input.
- Historical v1.0.8 overlap warnings are superseded by Phase 13 request-based idempotency. Repeated purchases are allowed; amount/title/content is not a unique key.
- Private financial records are visible to their creator, payers, consumers/sponsors, and related payment participants. Owner sees everything; promoted admins need an explicit owner-granted “View private history” permission. Promotion, owner removal, room deletion and audit deletion are owner-only.
- Admins may edit/delete accessible expenses and anonymize a guest's history without deleting cash transactions or changing consumption. Financial deletion retains real approved payments.
- Admin catalogue JSON supports copy/paste, validated atomic upsert, no implicit deletion, and live export without overwriting unsaved editor text.
- Deployment requires owner-run legacy audience migration before strict privacy rules. No claim of production privacy until migration/rules deployment is verified.

## Phase 29 — Auth, authority and dynamic settlement hardening

Preserve current navigation, manual expense-price entry and payment approval UX. Native Firebase owns tokens; no custom token persistence. Guard account changes and stale async work; logout clears local state and Firebase independently of Google/provider or push failures. Room creators alone grant/revoke the existing admin/private-history permissions and the additive self-Home-mode permission (legacy default allowed); creators can configure every member's Home mode.

Move financial mutations to an authenticated Firebase HTTPS endpoint using existing Functions/Admin dependencies and shared accounting helpers. Reject unknown fields/forged identity, recompute totals/audiences/settlement allocations on the server, validate participants, preserve editable purchase prices (this is an expense ledger, not a merchant checkout). Deny direct client financial writes. Rate-limit authenticated financial/expensive operations atomically per UID before history reads. Google/Firebase handle login/signup provider quotas; no password, OTP/reset, AI or gateway endpoints exist. Do not invent them.

Success: adversarial rules/API tests, auth lifecycle tests, cent conservation and reciprocal/multi-payer/partial/carry-forward regressions pass, with typecheck and Android bundle export. Deployment and device-only checks must be reported separately. No unrelated refactor, dependency upgrades, production mutation or APK version change.

Phase 29 audit follow-up: task advancement and financially populated session deletion also require server authority. Add `advanceTask` (id, automatic, expectedUpdatedAt) and `deleteSeason` (id) intents; validate turn ownership or admin status, calculate scheduled catch-up server-side, and refuse deletion with source records. Existing screens and task schedule semantics remain unchanged.

Phase 29 continuation: compile a separate Android hardening APK at 1.0.10/code 11, preserving the prior released artifact. Validate its signature, ABI/permissions and bundled-source correspondence. Serialize native auth operations so logout cleanup cannot sign out a newer login. Explicit access revocation clears stale room data; transport failure preserves authorized cache.


## Phase 30 — Existing UI and live controls

Preserve the existing React Native design and workflows. Remove the persistent brand bar; keep menu/attention actions reachable from Profile. Reuse animated top-aware bottom sheets with drag/fling/snap and accessible close. Add a skippable, once-per-install tour after room readiness, replay in Settings; notification permission is requested deliberately in Settings. Add Normal (current), Summer, Halloween and Winter device-local palettes. Expand Profile into personal spending, actual expense contributions, paid-for-others, pairwise net dues, approved cash/adjustments and non-cash set-offs, with original-source detail. Average means personal share per participating expense, in the selected session. Export authorized history as typed CSV records with stable IDs, explicit units/scopes, no duplicate sources and spreadsheet-injection escaping. Add server-computed unpaid reminders at most every 3 days per member/room, opt-out and room/global pause; Android badge support is launcher-dependent. Group settings affecting everyone in Settings > Room-wide settings. Creator-only feature switches apply live; backend/rules remain authoritative. Global operator controls are console-managed, never client writable. Arbitrary rule denials map to plain Admin restriction copy; rule source itself is not readable/interpretable by clients. No redesign, production deployment or version bump.

Phase 30 follow-up: payment search moves to the top of its scroll viewport after keyboard opening; Add Expense item search leaves room for three ranked matches. Reuse typo-tolerant search in Payments and Admin catalogue. Panels allow downward dismissal from content only when its active scroll view was at the top when the gesture started; vertical/horizontal scrolling and submitting forms retain control. Include the item picker. More also exposes live Home Mode with creator permission enforcement. Replace Admin top filter strip with overview section cards, connected previous/next navigation and section-reset scrolling. Build a final unchanged-version APK and verify available emulator/device flows; never claim unsupported devices were tested.

Phase 30 verification: UI/native-layout regressions fixed and signed APK compiled; 89 app tests, 7 Functions checks and 24 backend/rules emulator checks pass. Android 14 production launch and isolated responsive screen/gesture checks passed. See IMPLEMENTATION-NOTES-phase30.md for operator controls and exact artifact. The retained native stack fails 16 KB page-size startup; native compatibility upgrade is required before universal-device release. No production deployment occurred.

## Phase 31 — Room lookup index
The existing sign-in room lookup must have a Firestore collection-group index for members filtered by userId and isActive. This is a deployment prerequisite, not a new app feature. No production deployment is authorized or possible without a signed-in project owner.
## Phase 32 — Final polish and financial readiness

Preserve the existing Expo/React Native app and accounting workflows. Financial screens show values only after coherent server reads; refresh/reconnect renders a matching skeleton or readable retry state. Derived pair requests subtract pending payments without creating cash/approval records or notification spam. Payable balances alone never set attention badges.

Restore compact TopBar: brand, permission-checked Home Mode beside bell, Action Center/history and More. Hide expense filters by default behind a compact control; expanding brings controls into view. Expense details use a clear person/share/paid table. Home shows four typography-only metrics in two wrapping columns, with no stat boxes or lateral scrolling. Skeleton uses responsive text lines and one subtle reduced-motion-aware shimmer clock. Bottom tab selection surrounds only the icon; taps switch instantly and user swipes remain available.

Smart Pick favors recent weekday/context patterns. CSV retains original IDs/session/date/splits/payer credit/payment/dues/set-off direction with deduplication. Profile summary uses current-session spending/contributions/settlements plus outstanding carried sources. Loans are interest-free cash lent by the authenticated lender, idempotently recorded once and repaid through existing approval/netting; loans do not count as consumption. Electricity retains its original session, with duplicate protection scoped to that session.

Admins select a shared seasonal theme; personal fallback applies only where no shared theme exists. Normal has dark charcoal surfaces with unchanged blue-purple actions/accent colors. Summer adds quiet beach/wave accents; Halloween adds restrained pumpkins/candles/bats; admin-selected Winter exposes an optional device-local reduced-motion-aware snow preference. Improve Settings search/navigation, busy controls, panel collapse/backdrop and draft/error handling.

Re-audit all API/database/client trust boundaries, isolate private push registrations, prevent audit-event forgery, validate malformed/privileged input, rate-limit distributed financial/export work, suppress internal errors and prevent auth/retry loops. Validate locally with tests, emulators, native UI, lint and signed APK/source checks. No production/billing change or claim of universal/16 KB compatibility. See SECURITY-AUDIT-phase32.md for deployment/migration and remaining dependency findings.
## Phase 33 — Refresh and action corrections
Halloween follow-up: remove scattered emoji stickers; retain the palette with minimal native SVG line art in the brand and one quiet decorative motif.
Preserve existing architecture and signed APK workflow. All five tab icons use one permanently mounted rounded selection layer; suppress the generic whole-tab focus outline. Remove the added automatic-request/Pay cards from Payments, keep established dues/Pay flow, and make the lending entry compact. Ordinary refresh retains the last verified financial snapshot with an Updating/offline indication until a new coherent snapshot commits. Initial load, account/room changes and permission revocation still hide/reset financial data. Investigate the live financial endpoint's confirmed HTTP 404; retain API authority, distinguish missing backend/service failure from actual network loss, and do not silently claim failed actions saved. No billing upgrade or financial-authority bypass.

## Phase 34 — Creator controls
Creator supremacy is scoped to their own room and proved by active membership plus Room.ownerIds/auth UID. The creator may manage all supported room settings, change any member's Home Mode and export their complete authorized room history without self-enabling features or a Cloud Function dependency for these two operations. Room feature pauses restrict members/delegated admins, not the creator; application-wide financial/task/catalogue service pauses remain authoritative. Owner read-only CSV export remains available for recovery even when export flags are off. No direct client financial writes or payment-approval bypass; no global-operator privilege from creating a room.


## Phase 35 — Item payment ownership
New expenses record explicit payer amounts per item. Only that item's consumers owe its payers; aggregate credits are derived, never proportionally spread across unrelated items. Legacy records retain balances and are labeled unspecified until explicitly corrected; settled financial edits retain existing protection.
Follow-up: remove food Contributions section; item-specific advanced panels reachable by horizontal swipe and buttons. Move Home activity metrics to Profile with clear expandable money sections. Creator gets a foreground away-update sheet only for unseen changes. Use authenticated cached room routing without exposing unverified balances or flashing login. Diagnose and repair CSV saving; preserve existing permission boundaries.

Follow-up: sub-items inherit only their parent participants; catalogue selection is scoped to the parent. Prioritize items purchased on the selected weekday last week. Nested catalogue scrolling must not dismiss the editor. Missing server deployment is not a permission denial.

35.2 save follow-up: validate the selected per-item payer IDs rather than the removed global contributor selection; show the specific funding correction in Review. Deployment of tested Functions/rules/indexes is now authorized only if the existing billing plan permits it.

Phase 36 supersedes sub-item creation: remove grouping controls and present every existing line as an independent item without deleting historical charges. Keep payer controls on their own swipe page. First interaction replaces the implicit self payer; subsequent taps toggle multiple payers. Use one vertical editor scroller with bounded catalogue expansion. Save still requires authoritative Firebase backend.

## Phase 37 — Firebase Spark runtime (supersedes Functions-only writes)
Use immediate authenticated Firestore posting on the existing free project. No new hosted backend, billing upgrade or creator approval step. Financial writes must have strict database rules, atomic revision and per-user write throttles. Store each new expense item as a bounded canonical money record (integer-cent participant shares and payer amounts); reconstruct the existing grouped Expense model on reads. Raw item presentation metadata is not authoritative for balances. Retain legacy records and their accounting, never silently rewrite them. Payments store immutable transfer facts with recipient-controlled approval; allocation plans are derived from approved facts, not writable payment status/allocation totals. Owner settings and global pauses remain enforced. Existing reminders use local device scheduling; no claim of server push delivery while every device is offline. Document/test Spark quotas and bounded item participant counts.

The existing + action must remain visible on initial Home and lazily mounted tabs, retain a solid theme accent, and sit above the bottom navigation safe area.

37.2 free-plan compatibility constraints: max100 items/expense and eight responsible identities/eight payers per item; canonical values enforce sums rather than trusting presentation metadata. Legacy expenses remain readable/exportable with unchanged balances, but old financial edits require a deliberate migration. New settled history freezes conservatively. Supported reminder delivery is device-local; task completion is manual.

Rollout: all room members must install the Spark-compatible APK before new-format expenses are posted. Earlier APKs expect the legacy record shape and cannot reliably read canonical item records. No existing financial history is rewritten during deployment.


## Phase 38 — Item picker improvements
Add reversible per-person item selections with Done and Add for all (only consumers selected on the current item). Require explicit variable prices before committing; preserve later editing and payer accounting. Restore bounded catalogue scrolling and exclude its first five visible results from Smart Picks. No new schema, permissions or unrelated redesign.
