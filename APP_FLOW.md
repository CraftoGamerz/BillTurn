# BillTurn App Flow

## Phase 51 — Daily spending, Winter and update policy

Home → daily bars → select day or peak → entries. Scope and range reset details. Winter applies with current theme precedence. On launch/resume check latest verified release. Required update blocks dismissal while allowing download retry and Android permission return. Unreachable GitHub must not lock a first launch.

## Phase 50 — Repayments, repeated items, Settings and history

Payment accepted → refresh overdue border and action center with the current ledger. Ignore rejected and cancelled requests.

Settings → Export history. Expense → catalogue or person search → minus/count/plus → review each line. Preserve unrelated repayments during edits.

Settings → Export history → Save CSV → Android file picker → server-verified export → saved, cancelled or retryable error. Preserve current role and export controls.

Admin overview and room settings show the same active count. Inactive profiles remain manageable, permanent removals leave the roster.

## Phase 49 — Setup and access

Settings → Share app or Invite room. Tour → setup and notification permission or skip. Profile → selected session spending, all-cycle dues and expandable payments. Settings → Manage access → confirm permanent removal. Settings or signed-in room chooser → Delete my account → disclose retention → Google verification → clear memberships → delete Firebase login. Active owners must first resolve their rooms. Failed cleanup is retryable. Background update notification opens app for standard checks.

## Phase 48 — Launcher badge

Launch or resume → clear delivered BillTurn notifications and launcher count. Continue to show pending payments and tasks in the app. New background events can notify again.

## Phase 47 — Update prompt

Launch or background → active checks for updates when enabled. Later dismisses for this visit. Settings can check manually even when automatic checks are off. Ignore duplicate active events and installer returns while the prompt is open.

## Phase 46 — Rooms and invitations

Welcome → Sign up with Google → select/create/join. More or Settings → My rooms → open, set or clear default, share, create or join. Open shared HTTPS landing page → open BillTurn or copy code and install. Pending invites wait through sign-in, then require confirmation. Keep current membership on switch. Startup prefers default, then last room. Revoked/deleted rooms return to chooser. Settings → automatic update checks, manual checks and release history.

Expand and collapse expense rows in place. Enter member panels and Settings from below.

46.3 Remove the Home live time badge and skeleton placeholder. Retain offline and error feedback.

Open tabs on demand. Keep invites queued during expense entry. Build away history only for eligible return visits.

## Phase 45 — GitHub updates

On launch or resume check stable releases quietly. Show Good news with version, feature notes, Later and Update. Settings → App updates checks manually. Download in private cache, verify, ask Android for permission if needed, then user confirms installation. Errors allow retry. Home uses direct add/payment buttons.

No client changes. Only the verified complete APK is published.

## Phase 44 — Minimal interface

Keep all routes, actions, permissions and states. Emphasize room → net balance → cycle totals → actions on Home, then consistent headings and compact sections on secondary screens and sheets.

Keep chart labels aligned with selectable days across both ranges.

## Phase 43 — Color and motion release

Animate tab selection, screen transitions, bottom sheets, and charts. Honor the system reduced-motion setting.

## Phase 42 — Ledger and daily-use improvements

Home presents the room balance and shortcuts. Member dues stay above expandable history, with the same item breakdown in Payments. Expenses offers search, date, entry type and role-aware scope. Admin → Controls links to room settings and individual member controls.

Payments → Lend money lists recorded loans and offers removal when permitted. Settings can enable notifications. The payment inbox groups synced incoming requests and uses the Android launcher badge where the launcher supports it. Closed-app delivery of newly arriving requests still depends on a deployed remote trigger.

## Authentication and room states

1. Launch creates Android notification channels and initializes Firebase Auth. With permission, the signed-in member's FCM token can be registered for payment-request delivery. The current Spark-compatible runtime also schedules a device-local unpaid reminder; remote delivery requires a deployed notification trigger.
2. Signed out → Auth: Google sign-in; loading and provider errors remain on Auth.
3. Signed in without a room → room create/join onboarding.
4. Signed in with a room → Main tabs. Empty, loading, and snapshot errors are rendered in the affected screen without losing navigation.
5. Inactive/deleted membership → room selection/onboarding; admin screens are denied to non-admins.

## Navigation

- Main top tabs: Home, Expenses, Payments, Tasks, Profile. Electricity uses the existing Add Expense type selector and expense-history filter.
- Global Add button → Add Expense full-screen transparent modal. Outside tap requests discard/save-draft handling when data is dirty.
- More menu → Settings, Tasks and, for admins, Admin Panel.
- Top-bar bell → Action Center. It summarizes pending payment approvals, pending sent requests, task turns and overdue status from live local state; selecting an item opens the existing Payments, Tasks or Home flow.
- Settings → quick actions, Home Mode, local session viewing, return-to-room-default, sync refresh, and permission context. Session changes here affect history filters on this device only; the room-wide default remains an admin action in Admin Panel.
- Expenses stack → Expense list and expense detail/edit actions.
- Home member avatar → Member Insights modal.
- Home dashboard → Smart Insight card compares the selected room/personal view with the previous seven days; the chart range control switches between 7D and 14D while retaining date-dot details.
- Profile avatar → animated zoom/pan image viewer using the existing authenticated profile URL.
- Profile personal-settings card → Settings; Home Mode is managed there so the preference has one clear source of truth.

## Add Expense

- Phase 13: a persistent draft request ID protects Add across retries/relaunches; saving errors preserve draft, successful writes cannot be reported as failed due to local cleanup. Draft-read failures show an error and block saving rather than silently creating a new request. Catalogue search supports small typos. Single-line title validation focuses the field.
- History adds exact date, Only me and Added by me filters. Person details search covers all matching expenses/payments before Show more paging. Date-dot taps expand daily entries. Resume/manual refresh reconnect listeners and retain selected session.
- Expenses quick views sit above the detailed filters. Selecting Recent 7D, My activity, or Electricity composes the existing filters and the result bar reports matching entries/total; Clear resets the view without changing stored history.
- Admin Rules sets edit/remove hours (1–8760, default 24). Expired entries remain searchable/readable; individual editing/removal is refused in UI/store/rules for all roles. Existing whole-session/room cleanup and owner audience migration retain their separate authorization rules.

- v1.0.10: both quick catalogue choices and additional-item picker show frequently used items first within search/category filters. Usage comes only from history the viewer can access. Empty history falls back to alphabetical choices.
- Smart picks show up to five of those ranked items above the full catalogue search. Each pick uses the same add/remove path as the searchable rows and exposes its category and price for confidence before selection.
- Native confirmation/error dialogs follow the app's dark blue theme, including on devices set to light mode. Existing dismissal and destructive-action confirmation paths remain unchanged.
- Admin Members keeps identity separate from wrapping action rows; Home Roommates rail has leading/trailing space so the first/last avatar can be fully viewed.

- v1.0.9 groups the form into numbered Details, Items & people, Contributions, and Review sections. Catalogue categories narrow selection. Review lists each real member's consumption (including sponsored guests), contribution and net before save.
- Changing an item to shared-total explains that per-person primary price/quantity overrides are inactive in that mode; additional foods and extras still apply. Switching back preserves those overrides.
- Profile ends with a muted “Created by COC FUN” credit. Owner Leave Room is blocked to prevent orphaned authority; signing out remains available.

- Title/date → compact catalog/item selection → consumers and guests → item allocation mode and variable shares → payer allocations → review/save.
- Frequently used actions are compact and contextual: per-item add/consumer controls; guests remain expense-scoped.
- The Items header always exposes compact `+ Item` and `+ New` actions; neither disappears when guest tools are collapsed.
- Catalog results are contained to roughly five visible rows and scroll internally.
- Keyboard focus scrolls the active input into view. Save with an empty title scrolls/focuses Title.
- Dirty close → Save draft / Discard / Continue editing. Drafts restore locally.
- Composer progress rail → shows completed/current sections and jumps to the corresponding existing form area; the live total/status summary never replaces the final review or validation.
- Validation errors identify the affected section; saving state disables duplicate submission.
- Fixed + rest and Exact amounts keep a raw decimal input buffer while focused; derived remainder rows update live, and normalization occurs only after blur.
- Contributions includes a live payer preview: each payer's own share is shown beside their recorded amount, with surplus marked as covering other members and shortfall marked as still owed.
- Member Insights exposes a direct Pay this member action for other roommates. It opens the existing retry-safe payment request modal with that roommate selected and keeps the panel's history state intact.

## Payments

- Phase 14: current dues are room-wide across sessions with original source/date and carried-from label. Session selection filters spending/payment history, never clears a debt. Pending requests have previews only; acceptance determines final allocations. Confirmations update local state after commit, with retry-safe feedback. Cancellation expires under the room edit window; approval/rejection remains available for pending requests. Accepted records are immutable.
- Expense item/person details → swipe left or Adjust → choose another consumer to receive/give the difference → enter assigned amount → confirm. Total remains unchanged and locked/settled expenses refuse financial changes.
- The current composer creates independent item lines; older nested lines remain readable in history. Electricity → member chips → contributions → existing review/save.
- Admin Rules configures overdue days (1–3650) and recovery percent (1–100). A red app-wide status banner/border explains the signed-in user's overdue state without obscuring controls or changing other members' screens. Clearing criteria restore the existing midnight theme.

- Select either member direction, enter amount/method/note, inspect the concise suggested payment/remaining-item preview, then create a pending request. Mutual-balance adjustment details use one short explanation instead of a separate net-off workflow.
- Due preview shows only debts affected by the proposed payment and is internally bounded; settled historical allocations appear only in expandable Payment History cards.
- Payments also shows a Settlement pulse derived from the same live balances: net position, pending attention, and one context action that focuses the existing pending filter or direction contacts.
- Recipient approves/rejects; sender cancels. Only new pending payment requests are eligible for remote notification; expenses and payment-status audit events stay silent. Delivery depends on a deployed server trigger and is not promised by the current Spark-compatible runtime.
- The current runtime can schedule one device-local unpaid reminder from the last synchronized dues snapshot; it cannot discover remote changes while offline.
- Payment creation performs only authorized Firestore writes; no camera, gallery, local-image processing, or Cloud Storage step exists.

## Sync states

- Room listeners start in Connecting, move to Live after a server snapshot, show Offline cache for cached snapshots, and surface Sync issue when a listener fails.
- Home's sync badge reflects this state and the last successful server-snapshot time; it never infers sync health from expense dates.

## Task rotations

- Admin opens Create Task Rotation, optionally chooses a common task template, picks an Everyday/Weekdays/Weekends/custom schedule, chooses a quick or custom turn duration, selects participants and a starting member, then saves.
- Each task shows the current member, the next eligible member, the next scheduled change, the active-day schedule, and rotation order. The current member can complete their turn; an admin can explicitly rotate it now.
- Tasks opens with a derived spotlight showing active rotations and current-user turns. All/My turn chips filter only the visible cards; completion and rotation actions remain unchanged.
- Profile shows a small personal snapshot beneath identity: entries added by the user, active roommates, and task rotations. Counts update with live store state and do not create new writes.

## Admin guest insights

- Admin taps the Guest entries overview card or Guests tab.
- Guests with the same normalized name are grouped across the active session. Expanding a row shows sponsored amount, visit count, sponsor members, consumed item names, and recent expense dates.
- Empty guest history shows a dedicated empty state. Guest data remains derived from expenses and is never promoted to room membership.

## Member Insights

- Header and current “you owe / they owe” cards are immediately visible.
- Expense history and payment history default collapsed with current due/cut-off information only.
- Each section has Show more/Show less. Expanded content uses one native vertical list and never a swipe-to-collapse gesture.
- Legacy payment documents that contain old receipt metadata remain readable, but Member Insights does not render or access that metadata.

## Sessions

- All members can switch the session they are viewing on their device (view mode).
- The main screen headers stay focused; session switching lives in Settings instead of a persistent cross-screen chip bar.
- Admin can “Make default,” updating the room active session so every member follows it on live sync.
- Owner/full-history admin can delete an empty current or previous session after confirmation, except when it is the only remaining session. Sessions containing financial source records are retained to preserve carried dues and immutable payment history. If an empty default is deleted, another retained session becomes default atomically.
- Empty session → explicit no-expenses state; switching/deleting errors retain the previous view.

## Admin

- Food → JSON editor → Copy live JSON / Paste / Refresh / Validate & merge; malformed input preserves edits, omitted entries remain intact.
- Members → owner-only promotion and private-history permission; promoted admins cannot manage these or clear Audit.
- Guests → confirm anonymizing this guest across accessible session expenses; sponsor shares/payment amounts remain unchanged.
- Add Expense → items and searchable quick catalogue → payer contributions → optional advanced notes/guests → review and save. Drafts include notes, raw payer inputs and a persistent request ID. Phase 13 removes content-overlap warnings; separate purchases may repeat identical items.
- Restricted listeners query only financial audiences; permission changes clear prior records and restart listeners. Legacy records require the documented migration.
- Unmigrated rooms show an explicit Home warning; the owner's Admin panel offers Prepare private history. See RELEASE-v1.0.8.md for the coordinated migration/rules deployment order.

- Horizontally scrollable section chips and a direction-locked horizontal swipe both navigate Overview, Food, Guests, Members, Rules, Room, Sessions, and Audit without intercepting vertical scroll.
- Rules includes small-remainder settlement preview and confirmation.
- Sessions provides View, Make default, and Delete controls with active/viewing indicators.
- All mutations show confirmation, progress, success/error feedback, and an audit record where applicable.

## Phase 29 — Hardened existing flows

Auth observer is the sole identity source. Same-user events do not reinitialize room subscriptions; account changes immediately clear prior room data and invalidate pending loads. Firebase persistence restores sessions without forced refresh; endpoint 401 permits one refresh, then clears an invalid session. Offline/network failures preserve the session. Push initialization never blocks login. Logout clears room data immediately and attempts Firebase and Google independently.

Admin member controls expose switches for admin role, private-history access and allowing self Home-mode changes; only the creator can grant/revoke. Legacy self Home mode stays available unless revoked. Members see a disabled existing Home switch when revoked; creator controls member Home mode. Live membership listeners apply changes without reauthentication.

Expense and payment forms retain local validation/drafts, then submit intent to the backend. Backend errors leave drafts retryable; accepted server results update existing listeners/local payment state. No direct-write fallback. Offline financial writes fail visibly and are retried explicitly. Server-backed deletion, guest anonymization and remainder adjustments retain existing confirmations.

Phase 29 supersedes earlier direct financial writes and client teardown: all financial writes, Home mode, turn advancement, session deletion and room teardown use the server endpoint. Only the creator changes another member’s activation status; self-leave remains allowed. Room restoration uses a cached membership before live listeners, has a 12-second network deadline with Retry connection on failure, and no fixed startup delay.

Phase 29 final session audit: permission-denied membership/catalogue/task/session listeners clear the entire stale room context without signing out Google. Denied financial listeners clear displayed financial arrays while live member permissions switch query scope. Transport/offline failures keep authorized cached data. Validate stale callbacks and account-switch isolation with store-level fakes. Build a separate hardening APK at the existing version after final checks; no production rollout is implied.

Native auth operations are serialized across sign-in/sign-out, including provider cleanup. Push registration stores only a device-owner UID and rotates the installation token on account change. No access/refresh token is persisted by application code. Final Phase 29 build/validation and rollout sequencing are recorded in IMPLEMENTATION-NOTES-phase29.md.


## Phase 30 — Existing UI and live controls

Main tabs retain existing navigation, with safe-area spacing instead of the persistent top brand bar. Profile exposes More and Action Center; Settings/Admin have explicit Back actions. Existing menu/action/member/payment/composer panels use a top-aware vertical drag so content scrolling remains independent. First ready room shows a short Skip/Next/Done tour once per installation; Settings offers replay. Settings separates This device (seasonal palette, tour, notification permission), Your preferences (Home, reminders, viewing session, export), and Room-wide settings (readable to members, creator feature toggles, links to existing admin rules/members/catalogue/room/session controls). Profile financial sections expand to original expense/payment/pair relationships. Exports label accessible history and sync status, block until live data, preserve privacy. Live pauses produce a readable banner/toast and server rejection, retaining form drafts. Notification taps route only into the matching signed-in room, after navigator readiness.

Phase 30 follow-up: payment search moves to the top of its scroll viewport after keyboard opening; Add Expense item search leaves room for three ranked matches. Reuse typo-tolerant search in Payments and Admin catalogue. Panels allow downward dismissal from content only when its active scroll view was at the top when the gesture started; vertical/horizontal scrolling and submitting forms retain control. Include the item picker. More also exposes live Home Mode with creator permission enforcement. Replace Admin top filter strip with overview section cards, connected previous/next navigation and section-reset scrolling. Build a final unchanged-version APK and verify available emulator/device flows; never claim unsupported devices were tested.

Phase 30 verification: UI/native-layout regressions fixed and signed APK compiled; 89 app tests, 7 Functions checks and 24 backend/rules emulator checks pass. Android 14 production launch and isolated responsive screen/gesture checks passed. See IMPLEMENTATION-NOTES-phase30.md for operator controls and exact artifact. The retained native stack fails 16 KB page-size startup; native compatibility upgrade is required before universal-device release. No production deployment occurred.

Phase 31 sign-in edge case: first room discovery may fail while its collection-group index is missing or building; the existing Retry connection flow remains available. A ready index is required for normal room reopening when no cached room is available.
## Phase 32 — Current flow changes

Auth/room loading → navigation → financial skeleton until expense/payment/session reads are verified together → final values. Refresh keeps forms mounted, hides stale values, then restores verified values; failure offers retry. Permission/account changes invalidate obsolete reads.

Main tabs → TopBar Home Mode switch beside bell (save/busy/permission feedback), bell → incoming approvals/tasks plus authorized while-away history, More → Settings/Admin/Payments/Tasks. Bottom tab taps change pages instantly; only the active icon gets a pill. Home metrics are visible as text in a wrapping two-column layout, with matching text placeholders.

Expenses → compact result strip/search filter button → reveal presets/advanced filters at the list top; collapse retains selections, Clear returns to the current session. Details → participant/share/paid table → optional item breakdown. Add Expense → one compact next-step row → items/contributions/review. Content swipes dismiss only when both the outer form and touched list started at top; handles can dismiss. If draft protection vetoes closing, the panel restores itself.

Payments → generated net pair requests minus pending outgoing payments → existing Pay form. Lend money → active borrower, amount, note → confirm cash already handed over → server-authorized idempotent loan → existing dues/repayment approval/history. Stored retries persist request identity; restore failure blocks another write. No bank transfer/interest. Loan editing through expense UI is blocked.

Profile financial summary → current-session shares/contributions/settlements; outstanding pair dues include previous sessions and link original sources. Electricity history remains in its source session. Settings → admin search → existing admin section or the appropriate device/room-wide section; notification/tour/exports/session/Home preferences remain accessible. Room-wide theme selection is admin-only, feature/permission grants retain creator-only protection. Only admin-selected Winter displays the device snow toggle.

401 refreshes once, then ends invalid sessions; 403/404/429 preserve drafts with readable feedback. Push registration is self-only; new server delivery leases and 72-hour reminders avoid spam. Rule denials use Admin copy without database jargon. Production rollout is separate from local verification.
## Phase 33 — Refresh and action corrections
Halloween decoration is purely visual, sparse and noninteractive; controls and navigation remain unchanged.
Already-verified room → background/manual refresh → existing content stays visible with subtle status → atomically replace after verification. First load/account or permission scope change → skeleton/retry as before. Payment page keeps existing settlement contacts and Add Payment; lending expands from a small entry, and the extra automatic-request card is removed. Missing endpoint shows service unavailable/Admin action needed rather than offline.

## Phase 34 — Creator controls
Creator → Home Mode → owner-authorized Firestore transaction → live member update, including creator task-turn override. Member/delegated admin → existing checked backend path. Creator → Save CSV → fresh coherent authorized database reads → existing file picker; no service activation prompt. Room-wide feature switches display configured member restrictions, remain editable by creator and explain global service pauses separately.


## Phase 35 — Item payment ownership
Items default collapsed. Tapping a summary expands/collapses its controls; left swipe opens advanced, right swipe returns to people/payment. Keyboard fields retain touch control and vertical drags remain scrolling.
Add Expense → each item → Who paid for this? member checkboxes and amounts/equal split → contribution summary → save. New food expenses require complete item funding. Legacy edit offers explicit item-payer correction, requiring selections for every item. Electricity keeps its one-item payer flow. Validation blocks incomplete/overfunded lines.
Item card → People & payment / Advanced via swipe or labeled button (horizontal only; vertical scrolling retained). Profile → activity and grouped financial details. Returning authenticated user → cached room route and financial gate; lookup failure → retry, never misleading login. Creator resumes → fresh history → show unseen changes once; no changes → no sheet.

Sub-item action scrolls to the picker and displays its parent context with Cancel. Adding the same catalogue item under a parent must not remove the top-level item. Catalogue list owns its scrolling; panel dismissal remains available outside that list at the top.

35.2 save follow-up: validate the selected per-item payer IDs rather than the removed global contributor selection; show the specific funding correction in Review. Deployment of tested Functions/rules/indexes is now authorized only if the existing billing plan permits it.

Phase 36: collapsed item → swipe left / Who paid tab → payer choices; People and Split tabs remain accessible. Untouched new item self-payment is replaced by first tapped person, then multi-selection. Catalogue shows six results (three during search) with Show more in the outer scroll. No sub-item creation or cascading deletion. Preserve existing historical parent metadata until an explicitly removed parent requires unlinking surviving children.

## Phase 37 — Firebase Spark runtime (supersedes Functions-only writes)
Use immediate authenticated Firestore posting on the existing free project. No new hosted backend, billing upgrade or creator approval step. Financial writes must have strict database rules, atomic revision and per-user write throttles. Store each new expense item as a bounded canonical money record (integer-cent participant shares and payer amounts); reconstruct the existing grouped Expense model on reads. Raw item presentation metadata is not authoritative for balances. Retain legacy records and their accounting, never silently rewrite them. Payments store immutable transfer facts with recipient-controlled approval; allocation plans are derived from approved facts, not writable payment status/allocation totals. Owner settings and global pauses remain enforced. Existing reminders use local device scheduling; no claim of server push delivery while every device is offline. Document/test Spark quotas and bounded item participant counts.

MainTabs before child navigation state hydrates defaults to Home for the + menu. Expenses before its lazy child stack hydrates still exposes the menu. Add Expense and other modal routes hide it.

37.2 Add Expense → validate item amounts → register active room identities if needed → atomic canonical rows+idempotency receipt+revision+rate commit → grouped snapshot refresh. Failed writes retain the editor. Sender records pending payment → recipient reviews → derive allocations from confirmed facts → coherent snapshot. + menu remains available while lazy tab state hydrates.

Rollout: all room members must install the Spark-compatible APK before new-format expenses are posted. Earlier APKs expect the legacy record shape and cannot reliably read canonical item records. No existing financial history is rewritten during deployment.


## Phase 38 — Item picker improvements
Item People → Add item → toggle draft selections, enter variable price → Done applies to this person; Add for all applies to current item consumers. Close cancels uncommitted picker edits. Existing quantities and unrelated extras remain intact. Catalogue scroll stays within its box; dragging that list must not collapse the expense panel.
