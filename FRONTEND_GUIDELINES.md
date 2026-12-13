# BillTurn Frontend Guidelines

## Phase 51 — Daily spending, Winter and update policy

Use proportional vertical bars and readable dates, selected state and reduced-motion support. Frost shared Winter cards and buttons with translucent fills and light edges. Keep status colors intact.

## Phase 50 — Repayments, repeated items, Settings and history

Keep the existing red border and recovery thresholds. Suppress it during unverified sync.

Use compact, accessible Settings groups and labeled count controls. Remove the newest matching selection first.

Keep one measured layout during disclosure and reverse smoothly on quick taps. Show export scope and save feedback. Avoid clipping animated history rows.

Count active members only, exclude guests and removed profiles, clear obsolete member focus.

## Phase 49 — Setup and access

Hide tabs and floating add controls during text input. Preserve open forms. Keep Profile free of floating controls and place Settings beside the direct add shortcut. Show delayed, nonblocking refresh feedback. Use aligned amount columns, compact expandable rows, session labels and short suggested item chips. Separate public download links from private invites. Confirm irreversible actions.

## Phase 48 — Launcher badge

Launcher badge represents unread background alerts. Keep actionable in-app counts independent.

## Phase 47 — Update prompt

Bound the update card to available screen height. Scroll heading and release notes together above fixed actions. Allow the whole card to scroll for short windows or enlarged text.

## Phase 46 — Rooms and invitations

One scrollable room chooser with active and default indicators, explicit actions, busy/error states and a searchable list. Use deep winter blues and bright summer citrus on warm dark surfaces, decorative sun without covering controls. Respect reduced motion. Bound initial catalogue rows while preserving search and more results.

Animate clipped content height and use a measured, non-bouncing entrance for panels. Use native slide transitions for Settings and Rooms.

46.3 Remove the Home live time badge and skeleton placeholder. Retain offline and error feedback.

Avoid animated placeholders in inactive tabs and expensive hidden sheets. Reuse static styles within each season.

## Phase 45 — GitHub updates

Use a dismissible update sheet, Lucide download icon, scrollable plain text notes and explicit progress, permission and retry states. Keep the Home approval row clear of floating actions.

## Phase 44 — Minimal interface

Neutral ink backgrounds, blue-indigo selection, lavender accents, semantic balance colors. Flat sections, slim dividers, sentence case, tabular money, moderate weights. Use Lucide outline icons for actions and navigation. Avoid sparkle imagery, emoji controls and ornamental gradients. Preserve seasonal choices and reduced motion.

Constrain the chart to the content column, wrap controls, align labels and touch areas to plotted x coordinates.

## Phase 43 — Color and motion release

Use a deep blue default palette with indigo controls and lavender highlights, including native Android chrome. Seasonal palettes remain available. Use short transitions and avoid layout shifts from press feedback.

## Phase 42 — Ledger and daily-use improvements

Use themed blue/indigo balance treatments, reduced-motion-aware entry feedback, soft shimmer, accessible icon navigation and compact inline dues instead of moving expanded content.

## Visual system

### v1.0.10 — Midnight blue/purple (current; supersedes forest)

- Background `#080D1C`, card `#121B32`, inner surface `#0D1529`, elevated panel `#1B2743`, border `#394B70`, primary action `#4F46C8`, action accent `#5B4FDB`, lavender `#C4BCFF`, blue `#8FBEFF`, text `#F5F7FF`, secondary `#DBE3F7`, muted `#B0BDD7`/`#9BAAC8`.
- Receipt/wallet/sparkle icons replace Leaf/Sprout identity. Green is reserved for success states. Core text/action contrast must pass 4.5:1.
- Android AppCompat and native alert-dialog themes are explicitly dark, with blue/purple buttons and readable text; do not follow device light mode.
- Member identity rows and action rows are separate, with wrapping controls and no fixed card height. Avatar rails have 12px edge padding and disable clipped-subview removal.

- Use existing Lucide line icons (receipt/users/wallet/check for expense stages), rounded 14–20px surfaces, 44px minimum touch targets, and visible navigation labels.
- Expense sections have numbered icon headers, category filters and a readable review ledger. Optional controls stay expandable; no screen-wide decorative imagery or added animation load.
- Creator credit is a modest 12px muted footer, visually subordinate but accessible.

- Midnight base and layered blue surfaces follow the current palette above. Existing raster brand artwork is retained; native icon background, splash surround and status bar use the midnight palette.
- Semantic accents: lavender `#C4BCFF`, blue `#8FBEFF`, success `#74D6A3`, warm amber `#E8C57D`, rose `#FCA5A5`/`#FB7185`. Native surfaces remain solid colors for predictable performance.
- Use 8-point spacing where practical: compact 6–8, normal 12–16, section 20–24. Touch targets are at least 44 px or receive hit slop.
- Typography: 17–20 px strong screen/sheet headings, 14–16 px controls, 11–13 px metadata. Money is tabular-looking, high contrast, and never communicated by color alone.

## Layout and behavior

- Keep primary actions visible and reduce dense toolbars to recognizable icon + short label controls.
- Lists with many catalog/debt entries use a bounded container showing 4–5 rows with native inner scrolling or a Show more control.
- Modals use a non-intercepting sheet above an outside-dismiss backdrop. Content has one vertical scroll owner; no competing vertical drag-to-collapse recognizer.
- Android keyboard flows use keyboard-aware scrolling, `keyboardShouldPersistTaps="handled"`, appropriate extra height, and explicit focus/scroll for validation targets.
- Session navigation belongs in Settings rather than a persistent header bar on every main screen. Admin navigation additionally supports a Gesture Handler direction-locked horizontal swipe with vertical failure thresholds; raw root `onTouch` coordinate handlers are prohibited.
- Historical sections default collapsed. Show current dues first; user action reveals older records.

## Components and forms

- Phase 14 retains midnight surfaces. Due rows expose original date/source, original/paid/remaining amounts and carried-cycle labels. Swipe-left Adjust has a visible button equivalent and a vertical gesture failure threshold. A total-preserving two-person dialog explains the balancing transfer before save. Child lines are indented/labelled; parent totals are not duplicated. Overdue mode uses a readable red border/banner and status text, not full-screen red fill or a color-only warning.
- Member native modals hosting swipe gestures own a GestureHandlerRootView. Payment drafts persist a request ID before submission, preserve failed requests for retry, block dismiss/typing while submitting, and provide an explicit separate-request reset with a history warning. Due sections remain accessible when full history expands.
- Micro-interactions use a light pressed-opacity response alongside the existing spring scale. Filter chips keep at least a 40px touch target with a small edge inset, improving thumb reach without changing their visual hierarchy.
- Primary navigation uses distinctive finance/home/task/profile icons with active stroke emphasis, a restrained selected pill and compact unread badges. Main page content uses a centered max-width on larger screens while retaining full-width padded flow on phones; headings include deliberate line height so copy does not collide or clip.
- Settings uses one scroll owner with a clear session summary, 44px-class selection rows, a return-to-default affordance, sync refresh feedback, and concise permission context. Main screens must not reserve persistent vertical space for season chips.
- Settings quick actions use a responsive two-column tile grid with short labels, secondary descriptions and semantic icons; Home Mode is shown once in Settings rather than duplicated in Profile.
- The Action Center is a compact modal sheet with one vertical scroll owner, semantic status colors, clear counts, and direct route actions. It complements push notifications and must not invent a second unread state.
- Home insight cards use a clear hero amount, one comparison pill and two compact detail columns; chart range controls stay at least 32px high with an accessible label and keep 14-day labels sparse enough to remain readable.
- History quick views use a horizontally scrollable chip row above advanced filters. A compact result bar shows count and total plus a 44px Clear action only when filters are active; never hide the existing search field.
- Payments may show one compact Settlement pulse card below the balance strip. Use a clear signed/neutral position label, one short explanation, and a single 44px next-action target; do not duplicate the ledger or overwhelm the payment list.
- Tasks may show a compact rotation spotlight above the list with a derived count and All/My turn chips. Keep the full rotation list one tap away and do not hide admin controls.
- Profile snapshot uses three equal-width compact stat cells with a short label, high-contrast value, and no color-only meaning. Keep it below the identity card and above settings.
- Add Expense contribution previews use compact rows with explicit labels (“Own share”, “Paid”, “Surplus for others”/“Still owed”). Keep the explanatory invariant visible and never rely on green/red alone.
- Member Insights quick actions use one full-width 44px target below the due stats. Label it with the member's name and reuse PaymentModal; never imply that opening the action already moves money.
- Add Expense uses a compact four-step progress rail with a visible current section, completed check state and 44px-class jump targets. It remains inside the existing keyboard-aware scroll owner and never hides validation text.
- The Add Expense picker may show a compact Smart picks row above search. Keep it horizontally scrollable, bounded to five items, with selected state, price/category context, and 44px touch targets.

- Phase 13 retains existing styling. Expense cards default compact, truncate summary/title, expand to existing payer/item detail. Search indexes refresh on source changes, not every keystroke. Exact date filters report invalid dates without broadening results. Expired edit actions explain the room's configured window.

- Expense composer prioritizes item selection before contributions. Advanced notes and guest controls expand on demand; total/save remain clear. Avoid fixed-height text containers and fixed device-width calculations.
- Financial screens explicitly label restricted history; never describe partial visible totals as the entire room's totals.
- Android image modals own a GestureHandlerRootView and use non-intercepting loading overlays.

- Inputs support forwarded refs, labels, inline/help feedback, keyboard type, and disabled/loading states.
- Destructive actions require confirmation; financial adjustments describe whether cash actually moved.
- Empty state explains what is absent and the next useful action. Loading prevents duplicate writes. Errors are actionable and preserve entered data.
- Payment forms and payment history must not expose photo/receipt attachment controls or leave unused visual gaps where those controls previously appeared.

## Accessibility and feedback

- Interactive icons require accessibility labels/roles/states. Expanders expose expanded state.
- Maintain sufficient contrast, readable text scaling, and semantic status copy in addition to badges/colors.
- Use restrained animation and haptics; honor platform motion behavior. Graph smoothing must not distort actual values.
- Charts animate their line on first appearance and scope/session changes while retaining the exact underlying values.
- Adaptive-icon artwork should occupy roughly the middle 52–58% of the foreground canvas; keep true alpha outside the artwork and validate it against common Android masks.
- Home personal stats use one horizontal, snap-friendly row of compact cards. Do not wrap them into a second row or compress labels below readable size.
- Launch skeleton geometry tracks the Home hierarchy (hero, balance, one-row stats, roommates, graph). Its clipped highlight rotates 45 degrees and travels left-to-right as a long transparent-edge gradient with a subtle center; avoid solid bands and whole-block opacity pulsing.
- Sync feedback is compact and semantic: cyan Live, amber Offline cache, red Sync issue, and muted Connecting. Include an accessible label and last-server-update text where space permits.
- Admin guest rows use summary-first expandable cards: name, amount, and visits appear before expansion; sponsor, item, and recent-visit details appear on demand.
- Task creation exposes common presets as chips while keeping custom title, day chips, custom duration, participant list, and start-member control editable.

## Phase 29 controls and errors

Keep current screens/colors/layout. Permission rows use native Switch controls with accessible labels, creator-only enabled state, and explanatory disabled state for denied self Home mode. Do not replace forms or payment review UX. Auth cancellation is quiet; actual login/network/server validation failures use existing error UI. No token or credential logging.

Phase 29 final validation retains the existing screens/theme. Error-only Retry connection appears on Auth after room-discovery failure; explicit membership revocation clears room navigation, while ordinary offline cache remains usable. No fixed launch-animation hold delays restored sessions. Native permission switches require physical-device review; only automated/source and release-build checks were possible here.


## Phase 30 — Existing UI and live controls

Normal preserves the midnight palette, geometry, typography and icon system. Seasonal variants change centralized surface/accent tokens, retaining readable contrast and semantic danger/success colors. Safe-area space replaces the brand bar; keyboard tab activation dismisses keyboard, selected/focus states are explicit. Bottom sheets animate without React updates per frame; handle drags can always collapse; content drags collapse only when starting at scroll offset zero. All drag actions have buttons. Tour is short, optional and does not request permissions. Financial sections default collapsed, show 2-decimal currency, label settlement versus expense spending and cash versus non-cash clearly. Long names wrap in flex/minWidth:0 layouts. Error toasts use Admin restriction copy without SDK/database jargon.

Phase 30 follow-up: payment search moves to the top of its scroll viewport after keyboard opening; Add Expense item search leaves room for three ranked matches. Reuse typo-tolerant search in Payments and Admin catalogue. Panels allow downward dismissal from content only when its active scroll view was at the top when the gesture started; vertical/horizontal scrolling and submitting forms retain control. Include the item picker. More also exposes live Home Mode with creator permission enforcement. Replace Admin top filter strip with overview section cards, connected previous/next navigation and section-reset scrolling. Build a final unchanged-version APK and verify available emulator/device flows; never claim unsupported devices were tested.

Phase 30 verification: UI/native-layout regressions fixed and signed APK compiled; 89 app tests, 7 Functions checks and 24 backend/rules emulator checks pass. Android 14 production launch and isolated responsive screen/gesture checks passed. See IMPLEMENTATION-NOTES-phase30.md for operator controls and exact artifact. The retained native stack fails 16 KB page-size startup; native compatibility upgrade is required before universal-device release. No production deployment occurred.
## Phase 32 — Visual corrections

Normal surfaces: charcoal #0B1217/#101A1F/#16232A/#21323B, borders #3E525C/#2B3E46. Keep purple actions #5B4FDB/#4F46C8 and existing purple/blue accents; semantic money/success/danger colors remain. Native dark dialogs match Normal surfaces with API-27/29 attributes in qualified resources.

TopBar uses a 44dp Home Mode icon switch beside bell, explicit checked/disabled/busy/accessibility states and an ellipsized brand on narrow screens. Bottom navigation has equal tab widths, a pill around only the selected icon, labels outside and instant tap selection. Expense filter rows stay hidden by default, fit their children/text scaling and scroll with history; result strip remains compact. Expense details use a wrapping person/share/paid table rather than duplicated paragraphs.

Four Home metrics use prominent tabular numeric text over secondary labels in two wrapping columns, without cards or horizontal stats scrolling. Responsive skeleton follows the same geometry, avoids duplicate safe-area padding, measures local shimmer travel and uses one quiet diagonal gradient clock. Stop animation when backgrounded or reduced motion is enabled.

Fast Review is a single next-step/total row. Panel backdrop stays fixed and fades with drag; elevation fades separately, no close-reset flash. Content drags require both scroll owners at top when the touch starts. A vetoed draft close restores the panel. Busy controls prevent duplicate taps and retain authoritative values. Storage/reset failures preserve drafts and explain the next action without duplicate API/UI alerts.

Seasonal decor is centralized, noninteractive and kept clear of text: Summer umbrella/waves, Halloween restrained bats/candle/pumpkin accents, Winter optional directional flakes only for an admin-selected Winter room. Snow respects reduced motion and backgrounding. Settings search opens the correct section and dismisses the keyboard. No SDK/credential/implementation text appears in customer error messages.
## Phase 33 — Existing UI corrections
Halloween uses a consistent thin-line vector pumpkin emblem and one faint pumpkin/candle/bat vignette; no floating emoji or repeated sticker decoration.
Rounded icon highlight is a stable native layer for every tab; no generic border around the whole tab on touch focus. Make Lend money a compact 44dp minimum touch entry; no separate duplicate Pay cards. Existing verified content remains visible during refresh with inline status, not a full-page shimmer. Keep initial-loading skeleton and explicit stale/offline copy where relevant.

## Phase 34 — Creator controls
Label room feature switches as member restrictions so creator controls stay usable when switches are off. Identify creator separately from delegated admins. Owner CSV needs no feature-enable messaging; readiness and network errors remain truthful. Keep existing Home Mode and Settings layout.


## Phase 35 — Item payment ownership
Each item starts as a compact summary row (name, amount, people, actual payers). Expand on tap; horizontal swipe opens its basic/advanced view. Preserve display for historical parent metadata, but do not expose a new sub-item creation control. Keep amount controls inside the expanded body. No extra bottom food Contributions section.
Keep existing item cards and consumer selection. Add compact wrapping payer checkboxes and decimal amount fields below each item; show line total, funding mismatch, and equal-split action. Distinguish Paid by from legacy unspecified provenance.
Remove Home metrics and corresponding skeleton placeholders. Profile uses simple spending, dues and settlement groups with icons and explanatory expanded detail. Item advanced view has visible page indicators and buttons for accessibility.

Show contextual Smart Pick explanations, including Same day last week. Keep item rows collapsed until opened. Preserve independent nested catalogue gestures.

Phase 36: compact item summary and three minimal tabs People / Who paid / Split. Render one page at a time. No nested vertical catalogue scroller; use progressive result expansion and one vertical gesture owner. Keep theme typography/accent unchanged.

## Phase 37 — Firebase Spark runtime (supersedes Functions-only writes)
Use immediate authenticated Firestore posting on the existing free project. No new hosted backend, billing upgrade or creator approval step. Financial writes must have strict database rules, atomic revision and per-user write throttles. Store each new expense item as a bounded canonical money record (integer-cent participant shares and payer amounts); reconstruct the existing grouped Expense model on reads. Raw item presentation metadata is not authoritative for balances. Retain legacy records and their accounting, never silently rewrite them. Payments store immutable transfer facts with recipient-controlled approval; allocation plans are derived from approved facts, not writable payment status/allocation totals. Owner settings and global pauses remain enforced. Existing reminders use local device scheduling; no claim of server push delivery while every device is offline. Document/test Spark quotas and bounded item participant counts.

Position the existing 56px + menu above the navigation plus bottom safe inset. Keep white glyph and solid accent; no layout redesign.

37.2 valid saves remain immediate. Constraint errors preserve the draft and state the correction. A raw database denial says verification failed and suggests refresh; do not falsely attribute it to an admin. Current implementation bounds one item to eight responsible identities and eight payers; larger splits need separate items. Archived legacy financial edits remain read-only with a specific explanation.


## Phase 38 — Item picker improvements
Keep theme styling. Two equal-width wrapping footer buttons: Add for all and Done. Selected variable rows expose a labelled decimal price input. Selected rows remain tappable with checkbox state. Bounded catalogue owns its gesture; footer remains reachable with keyboard.
