# BillTurn TODO

## Phase 51 — Daily spending, Winter and update policy

- [x] 51.1 `done` — Daily chart.
- [x] 51.2 `done` — Winter finish.
- [x] 51.3 `done` — Release policy.
- [x] 51.4 `done` — TypeScript and 146 tests passed. Verified Winter, daily bars, peak and 14-day range on Android 14. Mock release verified required prompt, Android Back and withdrawal. Release signature, alignment, upgrade and cold launch passed.
- [x] 51.5 `done` — Published v1.0.19 at 01047af. Verified release tag, SHA-256, size and minimum version via the new parser. Existing 1.0.18 installations still have the old optional prompt.

## Phase 50 — Repayments, repeated items, Settings and history

- [x] 50.1 `done` — Traced layout and CSV paths.
- [x] 50.2 `done` — Disclosure fix.
- [x] 50.3 `done` — Admin export.
- [x] 50.4 `done` — Test and build.
- [x] 50.4a `done` — Correct live roster counts and rebuild.
- [x] 50.4b `done` — Repayment-aware edits. Preserve stricter deletion rules.
- [x] 50.4c `done` — Settings.
- [x] 50.4d `done` — Repeated lines.
- [x] 50.4e `done` — TypeScript, 144 unit and 46 emulator tests passed. Android 14 fixture verified collapse, saving CSV, navigation and repeated items. Signed APK passed upgrade, alignment and cold start checks.
- [x] 50.4f `done` — Overdue recovery and sync timing.
- [x] 50.5 `done` — Spark rules deployed and verified. Published v1.0.18 at 81dedf1. Verified APK digest, size, tag and upgrade detection from v1.0.17.

## Phase 49 — Setup and access

- [x] 49.1 `done` — Traced existing flows.
- [x] 49.2 `done` — Membership and account removal.
- [x] 49.3 `done` — Update notifications.
- [x] 49.4 `done` — Setup, sharing, profile and navigation.
- [x] 49.5 `done` — TypeScript, 135 tests and 14 Firestore tests passed. Verified deployed rules, signed APK, Android startup and scheduled job registration. Offline QA covered setup, profile and keyboard. No real account deleted or future-version notification tested.
- [x] 49.6 `done` — Published v1.0.17 and verified the live digest, size and upgrade detection from v1.0.16.

## Phase 48 — Launcher badge

- [x] 48.1 `done` — Found pending count reset on resume and inbox replay.
- [x] 48.2 `done` — Clear launcher badge.
- [x] 48.3 `done` — 135 tests and typecheck passed. Android 14 test alert present in background, gone on resume. Signed production APK installed and launched. OEM counters unverified.
- [x] 48.4 `done` — Published v1.0.16. Verified live digest, size and upgrade detection from v1.0.15.

## Phase 47 — Update prompt

- [x] 47.1 `done` — Traced prompt, delays and saved dismissal.
- [x] 47.2 `done` — Layout and launch checks.
- [x] 47.3 `done` — TypeScript, 134 tests, Android 14 simulated long notes, resume, opt-out, manual check and signed APK launch passed.
- [x] 47.4 `done` — Published v1.0.15 and verified the live APK digest, size and detection from v1.0.14.

## Phase 46 — Rooms and invitations

- [x] 46.1 `done` — Traced existing membership, add-item and release paths.
- [x] 46.2 `done` — Signup, rooms and invites.
- [x] 46.3 `done` — Picker, seasons, motion and update settings.
- [x] 46.4 `done` — Test and build.
- [x] 46.4a `done` — Optimize navigation and ledger reads, validate and rebuild. TypeScript and 133 tests passed. Verified signing, alignment and Android 14 startup. Offline fixture covered tabs, expense detail reopening, picker, member scrolling and invite confirmation. Live account and cross-device tests remain unverified.
- [x] 46.5 `done` — Published v1.0.14 at 77c1b03. Verified live invite page, signed APK digest and update discovery for 1.0.13 vs 1.0.14.

## Phase 45 — GitHub updates

- [x] 45.1 `done` — Confirmed empty public repo and GitHub identity.
- [x] 45.2 `done` — Update channel and UI.
- [x] 45.3 `done` — 128 tests, TypeScript, native build, lint, signing continuity and alignment passed.
- [x] 45.4 `done` — Audit and push.

- [x] 45.5 `done` — Published v1.0.13 after verifying SHA-256, size and release metadata. The live feed passes the app parser for older and current versions. Android 14 launched the APK. Full in-app installer handoff on a physical device remains untested.

## Phase 44 — Minimal interface

- [x] 44.1 `done` — Reviewed phase 43 and shared UI.
- [x] 44.2 `done` — Simplify shared UI and screen hierarchy.
- [x] 44.3 `done` — Test and verify signed Android release.

- [x] 44.4 `done` — Resolve chart overflow and repeat checks.

## Phase 43 — Color and motion release

- [x] 43.1 `done` — Reviewed the palette, touch feedback, charts, sheets, navigation and Android toolchain.
- [x] 43.2 `done` — Updated the default and native palettes, press feedback, tab highlights, stack transitions, sheets and chart motion.
- [x] 43.3 `done` — TypeScript, 126 tests, release build and lint, APK signature and alignment, and Android 14 emulator cold launch passed. Signed APK: `dist/final-phase43/BillTurn-v1.0.12-color-motion.apk`. Physical-device interaction QA remains under 42.5.

## Phase 42 — Ledger and daily-use improvements

- [x] 42.1 `done` — Traced item funding, payment retry, notification, authority and UI paths.
- [x] 42.2 `done` — Preserved item payers, guarded pending payment submissions, and updated expense and loan deletion permissions.
- [x] 42.3 `done` — Refreshed Home, shimmer, dues and history filters, added Controls, and integrated the local payment inbox and Android icons.
- [x] 42.4 `done` — TypeScript, 126 app tests, 44 Firestore emulator checks, Android bundle export and native release resource processing passed.
- [ ] 42.5 `pending` — Deploy updated Firestore rules and verify launcher behavior, notifications, and motion on an Android device during rollout.

## Phase 41 — CAA seven-slide presentation

- [x] 41.1 `done` — Audited current product, accounting, architecture, UX and runtime boundaries; selected verified captures and presentation scope.
- [x] 41.2 `done` — Created the editable seven-slide Team CompileX CAA deck with a revised blue-purple visual system, Lucide iconography, verified product content and Android captures.
- [x] 41.3 `done` — Exported, rendered and inspected all seven slides; repaired text collisions and compiled the delivery deck.

- [x] 40.1 `done` — Reviewed the current manual and found presenter-only tips, internal QA/source wording, and number badges positioned on card edges.
- [x] 40.2 `done` — Rewrote the manual as a standalone member/admin guide, removed presenter and internal QA notes, and aligned each numbered flow badge inside its card.
- [x] 40.3 `done` — Recompiled the 17-page PDF, rendered/reviewed all pages, confirmed required credits and embedded Arial MT, and verified no text exceeds page bounds.

- [x] 39.1 `done` — Audited project source-of-truth docs, actual Android captures, 1.0.12/code 13 configuration, notification runtime boundary, and the existing 16-page manual.
- [x] 39.2 `done` — Rebuilt the guide as a story-led 17-page manual with both correct split examples, directed arrows, actual screen captures, and requested credits.
- [x] 39.3 `done` — Compiled the final A4 PDF, confirmed Arial MT subsets are embedded, checked required copy and page bounds, and rendered/reviewed all 17 pages with no text clipping or overlap.

- [x] 28.1 `done` — Audited Member Insights modal ownership and PaymentModal initialization.
- [x] 28.2 `done` — Added direct preselected-member payment action using the existing modal.
- [x] 28.3 `done` — Nested modal/scroll checks, typecheck, 64 regressions and Android production bundle validation pass.

- [x] 27.1 `done` — Audited effective item shares and payer allocation state in Add Expense.
- [x] 27.2 `done` — Added live per-payer own-share/surplus/shortfall preview.
- [x] 27.3 `done` — Draft/typing checks, typecheck, 64 regressions and Android production bundle validation pass.

- [x] 26.1 `done` — Audited canonical payer positions and debt transfers against the four-person example.
- [x] 26.2 `done` — Added the exact own-share regression for A ₹250/B ₹150 across four ₹100 shares.
- [x] 26.3 `done` — Typecheck, 64 regressions and Android production bundle validation pass.

- [x] 25.1 `done` — Audited profile-accessible store data and identity/privacy boundaries.
- [x] 25.2 `done` — Added derived profile snapshot counts below identity.
- [x] 25.3 `done` — Typecheck, 63 regressions and Android production bundle validation pass.

- [x] 24.1 `done` — Audited task rotation card state and current-member turn derivation.
- [x] 24.2 `done` — Added derived spotlight summary and All/My turn local filter.
- [x] 24.3 `done` — Typecheck, 63 regressions and Android production bundle validation pass.

- [x] 23.1 `done` — Audited existing Payments balance/status derivations and action handlers.
- [x] 23.2 `done` — Added derived Settlement pulse with one contextual shortcut.
- [x] 23.3 `done` — Typecheck, 63 regressions and Android production bundle validation pass.

- [x] 22.1 `done` — Audited the existing Expenses filter state and matching rows for composable presets.
- [x] 22.2 `done` — Added quick-view presets, live result summary and clear action.
- [x] 22.3 `done` — Typecheck, 63 regressions and Android production bundle validation pass.

- [x] 21.1 `done` — Reused the existing ranked active catalogue and preserved picker selection behavior.
- [x] 21.2 `done` — Added the bounded Smart picks row with the existing toggle path and premium selection states.
- [x] 21.3 `done` — Typecheck, 63 regressions and Android production bundle validation pass.

- [x] 20.1 `done` — Audited Add Expense section boundaries, scroll owner and live validation state.
- [x] 20.2 `done` — Added compact progress rail, section jumps and live total/status summary without changing save logic.
- [x] 20.3 `done` — Accessibility labels, typecheck, 63 regressions and Android production bundle validation pass.

- [x] 19.1 `done` — Audited Home metrics/chart data while preserving privacy-scoped room/personal semantics.
- [x] 19.2 `done` — Added the derived Smart Insight card and accessible 7D/14D chart range control.
- [x] 19.3 `done` — Added unit coverage; typecheck, 63 regressions and Android production bundle validation pass.

- [x] 18.1 `done` — Audited existing payment/task/overdue attention signals and top-bar availability; the feature remains derived from live store state.
- [x] 18.2 `done` — Added the premium Action Center sheet and consistent Home top bar without restoring persistent season chips.
- [x] 18.3 `done` — Accessibility labels, typecheck, all 61 regressions and Android production bundle validation pass.

- [x] 17.1 `done` — Audited Profile preferences and common navigation actions; removed duplicated Home Mode control and kept one Settings source of truth.
- [x] 17.2 `done` — Added responsive premium quick-action tiles for Add Expense, Payments, Tasks and authorized Admin access, plus Home Mode in Settings.
- [x] 17.3 `done` — Updated source-of-truth docs; typecheck, all 61 regressions and Android production bundle export pass.

- [x] 16.1 `done` — Audited the persistent session bar and retained device-local view selection plus admin-only room default switching semantics.
- [x] 16.2 `done` — Added responsive Settings with session selection, return-to-default, manual sync refresh, and permission/status context; exposed it from More without a backend schema change.
- [x] 16.3 `done` — Removed the persistent session bar from Home, Expenses, Payments and Admin; updated flow/guidelines and passed typecheck, 61 regressions, and Android bundle export.

- [x] 15.1 `done` — Audited the existing navigation, top bar, FAB, expense list and page content widths; no accounting or data behavior was changed.
- [x] 15.2 `done` — Upgraded tab/top-bar/FAB/empty-state icons, active navigation hierarchy, touch targets, copy line heights and responsive centered content widths across the primary screens.
- [x] 15.3 `done` — Typecheck, all 61 regression tests, and the Android Hermes production bundle export pass. Physical-device visual QA remains a rollout prerequisite.

- [x] 14.1 `done` — Found season-scoped debts, analytics-only utility exclusion, stale pending allocations, directional reservations and nontransactional remainder writes; documented additive compatibility and overdue episode semantics.
- [x] 14.2 `done` — Pure carry-forward, cent-safe splits, grouping/reassignment, utility opt-in and deterministic overdue episode tests pass alongside existing accounting regressions.
- [x] 14.3 `done` — Transaction/rule tests pass: concurrent request retries, concurrent acceptance, cross-cycle allocation, single remainder adjustment, expired cancellation and immutable accepted payments. Canonical locks survive cycle switches.
- [x] 14.4 `done` — Existing composer/history/member/payment/admin screens integrate grouped sub-items, all-member assignment, participant electricity, swipe/visible adjustment, carried-source dues and user-specific overdue mode. Typecheck and 61 app tests pass; physical-device gestures remain unverified.
- [x] 14.5 `done` — Typecheck, 61 app tests, 13 Firestore emulator tests and Android Hermes export pass. Rollout/device limitations, old-client incompatibility, 450-source transaction cap and required rules deployment are documented in IMPLEMENTATION-NOTES-phase14.md. No production data or APK was changed.

- [x] 13.1 `done` — Audited post-commit audit/draft failures, random retry IDs, no-op refresh, pre-search history caps and substring-only search.
- [x] 13.2 `done` — Atomic Add receipts/audit, persistent draft request ID, validated titles/amounts/guests/periods and configurable edit window; emulator concurrency and rule boundaries pass.
- [x] 13.3 `done` — Foreground/manual reconnect, epoch guards, indexed catalogue/person/history search, exact date/person filters and compact expandable date entries implemented.
- [x] 13.4 `done` — Typecheck, 54 app tests, 9 Firestore emulator checks and Android production Hermes export pass. Concurrent retries, post-delete replay, legitimate repeat purchases and reconnected history covered. Production rules deployment and physical-device QA remain rollout prerequisites; see IMPLEMENTATION-NOTES-phase13.md. No new APK/version built in this phase.

- [x] 12.1 `done` — Documented scope; found light AppCompat parent, negative avatar margins and competing member action/identity columns.
- [x] 12.2 `done` — Midnight palette, explicit dark native dialogs, nonoverlapping admin action rows, padded 44px avatars; contrast/layout source checks pass. Physical UI checks remain pending.
- [x] 12.3 `done` — Shared usage-ranked selectors, active/locked filters and 5 ranking regressions pass; no tracking writes.
- [x] 12.4 `done` — Typecheck, 49 app tests, 5 Firestore integration checks and 3 Functions tests passed. v1.0.10/code 11 APK built; signature/alignment/ARM ABIs/no-media permissions and packaged dark themes verified; all 58 bundled app sources match. Device QA and prior production rollout remain outstanding (see release notes / 10.6).

- [x] 10.1 `done` — Mapped current code and documented new requirements and safe assumptions.
- [x] 10.2 `done` — Tested audience/catalogue/duplicate helpers, unclamped payer contributions, optional notes and raw-input drafts.
- [x] 10.3 `done` — Scoped listeners/rules and owner controls; migration tooling; protected linked payments from expense deletion; parallel current-session payment reads and bounded time checks.
- [x] 10.4 `done` — Responsive Home/actions/composer, modal gesture root, admin JSON/privacy/guest controls, history notes and combined listener health.
- [x] 10.5 `done` — v1.0.8 APK signed/verified; 39 app tests, 5 Firestore integration checks and 3 Functions tests passed; source map matched all 53 bundled app files. Superseded by requested Phase 11 follow-up.
- [ ] 10.6 `blocked` — Production backup, legacy audience migration and Firestore rules deployment require authenticated Firebase-owner access (CLI has no authorized account).

- [x] 11.1 `done` — Follow-up documented; owner leave/deactivation guarded in client and rules.
- [x] 11.2 `done` — Forest theme across 35 existing screen/component files, native chrome, leaf icons, tab labels and quiet Profile credit.
- [x] 11.3 `done` — Numbered/category-grouped form, stable item/extra/override price fields, member review, mixed-mode warning and item validation implemented; tests in 11.4.
- [x] 11.4 `done` — Typecheck, 42 app tests, 5 Firestore integration checks and 3 Functions tests passed. Signed v1.0.9/code 10 APK verified for signature, alignment, ARM ABIs and no media permissions; all 57 bundled app sources (including App.tsx) match current code. Physical-device and production rollout checks remain pending under 10.6.

- [x] 1.1 `done` — Create authoritative product/flow/stack/frontend/backend/plan documents.
- [x] 1.2 `done` — Added accounting and admin-settlement regression coverage (18/18 app tests pass).
- [x] 2.1 `done` — Member panel uses one native scroll owner with collapsed due-first histories.
- [x] 2.2 `done` — Title focus/scroll, bounded lists, and compact Add Expense UX completed.
- [x] 2.3 `done` — Receipt upload lifecycle now confirms/retries Storage objects, cleans orphans, and maps actionable errors.
- [x] 2.4 `done` — Zoom/pan viewer has animated loading/failure states and accessibility labels.
- [x] 3.1 `done` — Device-local session view mode added across Home, Expenses, and Payments.
- [x] 3.2 `done` — Admin room-wide default session switching added with live synchronization.
- [x] 3.3 `done` — Current/previous deletion supported with one-session minimum and replacement default.
- [x] 3.4 `done` — Removed conflicting whole-page touch handler; Admin sections use scrollable navigation chips.
- [x] 3.5 `done` — Admin small-remainder preview, confirmation, payment history, audit logic, and rules completed.
- [x] 4.1 `done` — TypeScript, 18 app tests, and 3 Functions tests pass.
- [x] 4.2 `done` — Firestore, Storage, and Functions load successfully in local emulators.
- [x] 4.3 `done` — Optimized v1.0.2 release APK built and inspected (R8/resources, ARMv7/ARM64, v2 signature).
- [x] 5.1 `done` — Stored photos refresh by Firebase path with retry/error context and no media permission.
- [x] 5.2 `done` — Admin Panel supports direction-locked horizontal swiping without taking vertical scroll.
- [x] 5.3 `done` — Compact always-visible Item/New Item/Guest actions restored; catalog stays bounded.
- [x] 5.4 `done` — Mutual-balance wording simplified; deterministic allocation/accounting is unchanged.
- [x] 5.5 `done` — Smooth graph line animates, stats/cards/palette refreshed, and padded alpha adaptive icon installed.
- [x] 5.6 `done` — Typecheck, 22 app tests, 3 Functions tests, rules emulators, audit, manifest/APK inspection, and v1.0.3 build completed.
- [x] 6.1 `done` — Enlarged and validated the adaptive-icon foreground while preserving mask-safe padding.
- [x] 6.2 `done` — Preserved Fixed + rest/Exact amount text while typing and added regressions.
- [x] 6.3 `done` — Focused regressions/audit passed and the optimized v1.0.4 APK was compiled and inspected.
- [x] 7.1 `done` — Removed the false metadata confirmation race, hardened uploader rules, and retained camera-first least-privilege permissions.
- [x] 7.2 `done` — Pending payment creation is the closed-app push trigger; token rotation/resume sync and policy coverage are complete.
- [x] 7.3 `done` — Home stats are one horizontal row and the launch skeleton uses a clipped 45-degree left-to-right shimmer.
- [x] 7.4 `done` — Normalized, expandable Admin guest analytics and exact item-share regressions are complete.
- [x] 7.5 `done` — Task templates, schedule/duration presets, starting-member choice, and next-turn information are complete.
- [x] 7.6 `done` — Typecheck, 30 app tests, 3 Functions tests, Storage/Functions emulator load, dependency/permission inspection, and optimized v1.0.5 APK build passed. Firestore rules were unchanged; its rerun was blocked by the host Java loopback fault.
- [x] 7.7 `done` — Superseded by Phase 9: payment photos and the Storage-bucket requirement are removed from the product.
- [x] 8.1 `done` — Receipt create/read/delete is UID-isolated with strict JPEG, filename, metadata, and 650 KiB boundaries; server cleanup owns cross-user deletion.
- [x] 8.2 `done` — Replaced the block-like skeleton shine with a long, soft, feathered 45-degree SVG gradient.
- [x] 8.3 `done` — Added real Firestore connecting/live/offline/error state, last server-sync time, and listener error feedback on Home.
- [x] 8.4 `done` — Typecheck, 32 app tests, 3 Functions tests, Storage/Functions runtime load, audit, APK permissions/signature/ABI inspection, and optimized v1.0.6 build passed. No ADB device was attached for a physical smoke test.
- [x] 9.1 `done` — Removed payment-photo capture, gallery/camera access, image-processing/Storage integration, receipt metadata, and cleanup trigger while preserving legacy record readability.
- [x] 9.2 `done` — Firestore rejects new receipt fields; Firestore/Functions emulators load, listener sync states remain covered, and smooth chart/skeleton/profile animations are regression-tested.
- [x] 9.3 `done` — Typecheck, 30 app tests, 3 Functions tests, Android permission/ABI/signature inspection, and optimized v1.0.7 APK build passed. No ADB device was attached for a physical smoke test.

## Phase 29

- [x] 29.1 `done` — Inspected existing architecture and documented hardening scope/authority migration.
- [x] 29.2 `done` — Authoritative backend, rate limits, validation and rules.
- [x] 29.3 `done` — Auth lifecycle, backend client wiring and creator permission toggles.
- [x] 29.4 `done` — 80 app tests, 20 rules/backend emulator checks, 1 real HTTP/Auth emulator check, 7 Functions tests, typecheck/server build, Android export and signed APK validation passed.
- [x] 29.5 `done` — Results, APK hash and deployment/device limitations recorded in IMPLEMENTATION-NOTES-phase29.md. Production deployment remains separate; existing 10.6 applies.


## Phase 30 — Existing UI and live controls

- [x] 30.1 `done` — Audited existing React Native UI and documented the requested extension.
- [x] 30.2 `done` — Central themes, sheets/navigation and tour.
- [x] 30.3 `done` — Live controls, room-wide settings, friendly errors, reminders/badges.
- [x] 30.4 `done` — Financial profile/average and deterministic CSV.
- [x] 30.5 `done` — Tests, emulator flows, Android build and available device QA.
- [x] 30.6 `done` — Verification and rollout notes.

Phase 30 follow-up: payment search moves to the top of its scroll viewport after keyboard opening; Add Expense item search leaves room for three ranked matches. Reuse typo-tolerant search in Payments and Admin catalogue. Panels allow downward dismissal from content only when its active scroll view was at the top when the gesture started; vertical/horizontal scrolling and submitting forms retain control. Include the item picker. More also exposes live Home Mode with creator permission enforcement. Replace Admin top filter strip with overview section cards, connected previous/next navigation and section-reset scrolling. Build a final unchanged-version APK and verify available emulator/device flows; never claim unsupported devices were tested.

Phase 30 results and exact APK: IMPLEMENTATION-NOTES-phase30.md. Android 14 verified; 16 KB native-library startup failed.

- [ ] 30.7 `pending` — Coordinated native dependency/prebuilt-library upgrade for 16 KB devices, followed by full regression/build and 4 KB/16 KB launch checks. Required before claiming broad device compatibility. Production deployment/migration remains under existing 10.6.

## Phase 31 — Missing room lookup index
- [x] 31.1 `done` — Existing room-discovery query and exact collection-group index documented.
- [x] 31.2 `done` — Add the Firebase index manifest and CLI configuration; validate locally.
- [x] 31.3 `done` — Provide console/CLI creation steps and production-access limit.
## Phase 32 — Final polish
- [x] 32.1 `done` — Existing architecture, financial race and layout causes documented.
- [x] 32.2 `done` — Coherent financial snapshots, loading/retry gating, correct badges and derived due requests; behavioral tests pass.
- [x] 32.3 `done` — Compact TopBar Home Mode, hidden filters, typography metrics/matching shimmer, icon-only instant tab selection, settings/history/panels and seasonal polish; available native UI checks passed.
- [x] 32.4 `done` — Contextual Smart Pick and CSV reconciliation tests pass.
- [x] 32.4a `done` — Current-session summary, preserved electricity sessions, expense table, top-aware nested gestures, room themes/snow and authoritative lending; domain/backend checks pass.
- [x] 32.4b `done` — Security audit, private push registration/migration, strict audit/input validation, distributed limits, failure handling and adversarial emulator checks pass locally. Production deployment/migration remains under 10.6.
- [x] 32.5 `done` — 97 app tests, 8 Functions tests, 31 backend checks and typechecking passed. Release build/lint (0 errors), 92-source correspondence, signature, manifest and Android 14 launch verified.
- [x] 32.6 `done` — Final artifact/fingerprints recorded in IMPLEMENTATION-NOTES-phase32.md; production rollout and native/tooling limitations retained.
## Phase 33 — Refresh and action corrections
33.2 also covers removing the scattered Halloween emoji and validating the consistent vector treatment.
- [x] 33.1 `done` — Audited focus/selection styling, refresh invalidation, duplicate payment controls and confirmed live API HTTP 404.
- [x] 33.2 `done` — Uniform icon pills, compact lending, duplicate Pay-card removal and retained coherent refresh.
- [x] 33.3 `done` — Typed errors tested; live endpoint 404 and empty function inventory confirmed. Production deployment remains required, with no billing/deployment authorization inferred.
- [x] 33.4 `done` — 102 app tests, 8 Functions tests, typecheck/server build/lint, five native icon pills, retained refresh, Halloween and signed APK verified.
- [x] 33.5 `done` — Artifact/results and exact Firebase deployment blocker/command recorded in IMPLEMENTATION-NOTES-phase33.md.

## Phase 34 — Creator controls
- [x] 34.1 `done` — Creator identity already uses ownership; Home/CSV activation message is from the missing backend.
- [x] 34.2 `done` — Owner-protected direct Home Mode, coherent direct CSV and creator feature policy.
- [x] 34.3 `done` — 105 app tests, 8 Functions tests, 33 emulator checks, TypeScript and server build passed.
- [x] 34.4 `done` — Signed release/lint, 94-source match, APK signature/alignment and Android 14 startup verified. Rules-only deployment command prepared; live deployment remains separate.
- [x] 34.5 `done` — Artifact, fingerprints, creator behavior and remaining rollout requirements recorded in IMPLEMENTATION-NOTES-phase34.md.


## Phase 35 — Item payment ownership
- [x] 35.1 `done` — Traced whole-expense allocation flaw; documented per-item funding.
- [x] 35.2 `done` — Compact expandable item editor with payer/advanced swipe, accounting/API validation, Profile, away prompt, cache routing and CSV work.
- [x] 35.3 `done` — 113 app tests, 8 Functions tests, 34 emulator checks, app/server TypeScript passed. Global-control emulator tests run sequentially to avoid cross-file fixture contention.
- [x] 35.4 `done` — Signed APK/source/signature/alignment/lint verified; Android 14 production startup and isolated compact editor/scroll/CSV checks recorded in release notes.
35.2 follow-up scope: item advanced swipe; remove bottom food Contributions; Home/Profile metrics; creator away prompt; authenticated startup/cache and CSV repair.

35.2 follow-up `done`: parent-scoped sub-items, catalogue scroll ownership, last-week picks and accurate Save Expense setup error.

35.2 save follow-up: validate the selected per-item payer IDs rather than the removed global contributor selection; show the specific funding correction in Review. Deployment of tested Functions/rules/indexes is now authorized only if the existing billing plan permits it.

- [x] 35.5 `done` — Authorized rules/indexes deployment succeeded.
- [ ] 35.6 `blocked` — Firebase Functions deployment attempted; Blaze plan required. Owner billing decision required; no upgrade performed.

## Phase 36
- [x] 36.1 `done` — Inspected existing editor and documented scope; authorized deployment retry started.
- [x] 36.2 `done` — Compact payer pages, first selection, sub-item removal and single catalogue scroll.
- [x] 36.3 `done` — Regressions, native verification and signed build.
- [x] 36.4 `done` — Artifact and deployment results.

Phase 36: 114 tests/typecheck/build/signature/source/native payer UX checks passed. Save remains blocked by Firebase billing prerequisite (35.6), reconfirmed by authorized deployment retry; no billing changes.

## Phase 37
- [x] 37.1 `done` — Spark constraints inspected; user chose immediate posting.
- [x] 37.2 `done` — Canonical financial records and direct transaction adapter.
- [x] 37.3 `done` — Database validators, authorization, atomicity and throttles.
- [x] 37.4 `done` — Remaining actions and local reminders.
- [x] 37.5 `done` — 120 app tests, 24 rules tests, typecheck, release/lint/signature/source checks and Android 14 startup pass. Final rules/indexes deployed and exact live rule match verified.
- [x] 37.6 `done` — Signed APK, release notes, rollout requirement and compatibility limits recorded in IMPLEMENTATION-NOTES-phase37.md.
35.6 is superseded by the requested Spark architecture; do not keep retrying paid Functions deployment.

- [x] 37.4a `done` — Initial/lazy-tab route regression passes; native fixture confirms visible Add button above navigation on all five tabs.


## Phase 38 — Item picker improvements
- [x] 38.1 `done` — Inspected picker, accounting, catalogue and gestures; documented scope.
- [x] 38.2 `done` — Staged toggle selection, explicit variable prices, selected-consumer bulk apply, bounded catalogue and unique Smart Picks.
- [ ] 38.3 `in progress` — 125 tests and TypeScript pass; native verification and release build running.
- [ ] 38.4 `pending` — Package APK and notes.
