# BillTurn Implementation Plan

## Phase 51 — Daily spending, Winter and update policy

51.1 Add daily bars, summaries and peak shortcut. 51.2 Apply Winter surfaces. 51.3 Add minimum-version checks and release configuration. 51.4 Validate Android, tests and signed build. 51.5 Publish and verify.

## Phase 50 — Repayments, repeated items, Settings and history

50.1 Inspect existing history and export paths.
50.2 Stabilize disclosure layout.
50.3 Add admin CSV saving and coverage.
50.4 Verify history and CSV on Android.
50.4a Align roster counts and test removal.
50.4b Check repayment-aware edits and rules against the emulator.
50.4c Simplify Settings and consolidate export.
50.4d Implement repeated lines and test removal.
50.4e Verify the integrated Android build, including 50.4f.
50.4f Check overdue recovery, dismissed requests and delayed approvals.
50.5 Deploy Spark rules, publish signed update and verify release.

## Phase 49 — Setup and access

49.1 Inspect auth, updates, sync and layout. 49.2 Implement and test access rules and account flows. 49.3 Add background release reminders and preferences. 49.4 Upgrade sharing, setup, navigation, resume and profile. 49.5 Verify tests, signed build and rule compatibility. 49.6 Publish verified patch and check feed.

## Phase 48 — Launcher badge

48.1 Trace launcher writes. 48.2 Clear delivered notifications on resume and suppress foreground replay. 48.3 Test lifecycle and signed APK. 48.4 Publish and check update feed.

## Phase 47 — Update prompt

47.1 Inspect launch, resume and layout. 47.2 Fix prompt sizing and check lifecycle. 47.3 Test and verify signed Android build. 47.4 Push and verify the patch through the existing release channel.

## Phase 46 — Rooms and invitations

46.1 Inspect auth, sync, picker and releases. 46.2 Build room selection, signup and invite flow with membership tests. 46.3 After room changes, optimize picker, transitions, seasons and update controls. 46.4 Run checks, build and verify signed APK. 46.4a After the initial build, reduce tab and ledger work, compare results and rebuild. 46.5 Push main, verify invite landing and publish verified release.

Include expense roll and member sheet motion in 46.3.

46.3 Remove the Home live time badge and skeleton placeholder. Retain offline and error feedback.

## Phase 45 — GitHub updates

45.1 Verify repo and identity. 45.2 After verification, add release checks, installer, Settings and Home correction. 45.3 Test and build signed release. 45.4 Audit public source, commit and push main under CraftoGamerz. Publish release only if requested.

45.5 After source push, stage APK parts and verify the reassembled draft, remove staging assets and publish stable release.

## Phase 44 — Minimal interface

44.1 Inspect phase 43 and document scope. 44.2 After review, implement shared theme, icons, navigation and hierarchy throughout screens and sheets. 44.3 After UI checks, test, build and verify Android release.

44.4 Resolve chart overflow found during 44.3, then repeat release checks.

## Phase 43 — Color and motion release

43.1 Verify prior release dependencies and inspect theme and animation entry points. 43.2 Refine shared color and motion. 43.3 Run checks and build, sign and verify the APK.

## Phase 42 — Ledger and daily-use improvements

42.1 Trace and document affected flows. 42.2 Implement accounting, request and rules safeguards. 42.3 Integrate Home, dues, history and Controls UX. 42.4 Run available checks and record rollout boundaries.

42.5 During rollout, deploy the validated Firestore rules and smoke-test the icon, payment inbox, and affected screens on a device.

## Phase 41 — CAA seven-slide presentation

41.1 Audit the source-of-truth product, technical, UX and accounting records; collect only verified app captures and claims for an editable seven-slide deck.
41.2 Build a blue-purple, modern and minimal Team CompileX narrative: motivation, product, correct multi-payer settlement, architecture, user workflow, safeguards and closing impact.
41.3 Export the deck, render and inspect all seven slides, repair readability/layout issues, then deliver the final presentation.

Outcome: an editable seven-slide CAA presentation for Team CompileX that tells the BillTurn story accurately without overstating deployment or notification capabilities.

## Phase 39 — CAA presentation manual

39.1 Audit the current source-of-truth docs, actual Android captures, current release configuration, notification/runtime boundaries, and the existing manual; record this artifact task in TODO.
39.2 Rebuild the manual as a story-led, premium, readable guide with corrected examples, clear diagrams, product-section visuals, “Presented by team CompileX,” and a subtle final-page “COC FUN” mark.
39.3 Compile the PDF, extract its text, render every page, inspect the page montage and dense diagrams at readable scale, correct any overlap or content error, then mark the deliverable done.

Outcome: `output/pdf/BillTurn_App_Manual_CAA_Presentation.pdf` — 17 A4 pages, embedded Arial MT, both INR accounting examples checked, all pages rendered and reviewed, and requested credits confirmed.

## Phase 40 — Reader-facing manual revision

40.1 Audit current PDF wording and numbered-flow alignment for a standalone reader audience.
40.2 Remove presenter/QA preparation language, explain app behavior directly to members and admins, and align numbered markers inside their diagram cards.
40.3 Recompile, render every page, verify the numbered flow and public-facing copy, then mark the revised PDF done.

Outcome: the 17-page PDF is reader-facing, the Add Expense step badges sit fully inside their cards, and all pages pass rendered layout and content checks.

## Phase 14 — Dues and settlement correctness

14.1 Audit accounting, payment transactions, cycle scoping and document compatibility/overdue semantics.
14.2 Implement tested room-wide source projection, penny-safe allocation, grouping/reassignment, payment and overdue policies.
14.3 Integrate idempotent requests/serialized acceptance and remainder settlement, immutable payment rules and safe season behavior.
14.4 Integrate due/person history, swipe adjustment, grouped sub-items, member electricity and configurable overdue status in existing screens.
14.5 Run unit/lifecycle/rules/type/bundle checks, review regressions and record rollout/device limitations.

## Phase 13 — Expense reliability and integrated search

13.1 Inspect existing write/draft/listener/search paths and document compatibility decisions.
13.2 Validate inputs, persist idempotent Add requests and atomic audit, enforce configurable edit/delete expiry in client/rules.
13.3 Reconnect history on resume/refresh; integrate indexed search/date/person filters and expandable compact daily/person history.
13.4 Verify retry/concurrent creation, edit/delete/search lifecycle, policy boundaries, type checks and existing regressions; record deployment/device limitations.

## Phase 12 — Midnight premium refinement

12.1 Document scope and inspect native dialog theme, member layouts and catalogue paths.
12.2 Apply blue/purple palette and dark native dialogs; fix Admin member controls and Home avatar rail.
12.3 Add shared deterministic usage ranking to main and additional-item catalogue selectors with regression coverage.
12.4 Run type/tests and native checks, build v1.0.10/code 11, inspect signature/permissions/source freshness and record rollout limitations.

## Phase 1 — Source of truth and regressions

1.1 Document current product, flows, stack, UI rules, backend model, and acceptance criteria.
1.2 Add accounting/admin-settlement regression coverage and validate legacy compatibility.

## Phase 2 — Interaction and receipt reliability

2.1 Replace member-details gesture conflicts with one native vertical list and collapsed, due-first sections.
2.2 Focus and scroll to Add Expense title on validation; bound catalog/debt lists and compact contextual actions.
2.3 Make receipt upload atomic and recoverable; distinguish object-not-found, permission, size, and network failures.
2.4 Verify zoom/pan receipt viewing and related accessibility/animation states.

## Phase 3 — Sessions and admin controls

3.1 Add local view-session selection for any member without changing room accounting state.
3.2 Add admin Make default session with live room-wide synchronization.
3.3 Harden deletion for current/previous sessions and enforce at least one session.
3.4 Replace fragile admin page swipe detection with robust horizontally scrollable section navigation.
3.5 Add admin small-remainder preview/confirmation, approved adjustment records, audit history, and security validation.

## Phase 4 — Validation and release

4.1 Run TypeScript and all unit/regression tests; fix regressions.
4.2 Load Firestore/Storage/Functions in emulators and inspect rules compatibility.
4.3 Bump version, build optimized release APK, and inspect version, ABIs, permissions, size, and signature.

## Phase 5 — UI, permission, and gesture stabilization

5.1 Resolve stored receipt URLs through Firebase Storage without Android media permission and add read/error regression coverage.
5.2 Add direction-locked Admin Panel horizontal swiping while preserving vertical scroll and controls.
5.3 Restore always-visible compact `+ Item` and `+ New` expense actions and verify bounded lists/keyboard behavior.
5.4 Simplify mutual-balance/net-off presentation without changing deterministic accounting or audit allocations.
5.5 Animate the first graph render, refresh palette/component feedback/stats layout, and correct adaptive icon safe-area scaling.
5.6 Audit permissions, authorization boundaries, input/data limits, release configuration, tests, emulators, and build v1.0.3.

## Phase 6 — Launcher scale and maintenance release

6.1 Increase the transparent adaptive-icon foreground to a balanced, mask-safe visual scale and synchronize Expo/native resources.
6.2 Decouple Fixed + rest/Exact amount text buffers from rounded numeric allocation state and add regression coverage for partial decimal input.
6.3 Run the focused regression, dependency, manifest, signature, and ABI checks; fix discovered regressions and build v1.0.4.

## Phase 7 — Receipt, engagement, and dashboard reliability

7.1 Remove the post-upload metadata race, harden uploader Storage access, add error/rule regressions, and preserve camera-first least-privilege permissions.
7.2 Move closed-app push delivery to pending-payment creation, harden device-token registration/refresh, and update notification policy coverage.
7.3 Put Home personal stats on one horizontal line and rebuild the launch skeleton with a clipped 45-degree left-to-right shimmer.
7.4 Add normalized guest aggregation and an expandable, clickable Admin guest-insights section with unit coverage.
7.5 Extend task creation with templates, schedule/duration presets, selectable starting member, and next-turn timing/preview without breaking legacy tasks.
7.6 Run type checks, app/Functions tests, Firebase rule emulators, dependency and Android permission inspections; fix regressions and build optimized v1.0.5.
7.7 With authenticated Firebase-owner access, create/enable the configured Storage bucket and deploy the validated Storage rules plus payment-trigger Function.

## Phase 8 — Receipt rule and sync polish maintenance

8.1 Replace receipt create authorization with UID-isolated Storage ownership while retaining strict type/size/path checks and Firestore payment authorization; move cross-user deletion cleanup to a server trigger.
8.2 Replace the solid skeleton band with a longer feathered SVG gradient at 45 degrees.
8.3 Add actual Firestore listener sync state, last-server-snapshot feedback, and listener error handling to Home.
8.4 Add rule/UI regressions, validate the Storage/Functions runtime and Android permissions, then build and inspect optimized v1.0.6.

## Phase 9 — Remove payment photos and maintenance release

9.1 Remove payment receipt capture, upload, history rendering, metadata, Storage rules/configuration, cleanup Function, camera permission, and image-processing/storage dependencies while leaving legacy payment records readable.
9.2 Tighten Firestore payment writes and regressions so new receipts cannot reappear; verify listener-based sync states and smooth chart/skeleton animation invariants.
9.3 Run type checks, tests, dependency and Android permission inspection, then build and inspect optimized v1.0.7.

## Phase 10 — Private, streamlined expense release

10.1 Map current implementation and document privacy, duplicate, and guest-history semantics.
10.2 Add tested audience/catalogue/duplicate helpers; preserve payer text and add expense notes/drafts.
10.3 Enforce owner permissions and financial audiences in store/rules; provide legacy migration; preserve accounting on deletions and reduce payment latency.
10.4 Redesign responsive Home/composer, repair DP gestures, expose admin JSON/privacy/guest controls and history notes.
10.5 Run typecheck/regressions/rules validation, inspect available Android runtime, bump version and build/verify signed APK; report deployment/device limitations.
10.6 After 10.5, coordinate a brief write pause, back up production data, migrate audiences, deploy validated rules with authenticated Firebase-owner access, and smoke-test two real accounts.

## Phase 11 — Nature theme and precision expense flow

11.1 Document the follow-up and guard creator membership from orphaning owner-only controls.
11.2 Recolor screens/components with the forest palette, semantic icons, visible navigation labels and Profile credit.
11.3 Group expense stages/category choices, preserve every numeric input, show member-level review and validate mixed allocation combinations.
11.4 Recheck privacy/sync/accounting and UI source invariants, build v1.0.9/code 10 and verify APK signature/permissions/source freshness. Carry forward the production-access/device limitations.

## Phase 15 — Premium navigation and responsive visual polish

15.1 Audit the existing navigation, top bar, floating actions, expense list, and page content widths without changing accounting or data behavior.
15.2 Replace generic action glyphs with the existing Lucide premium icon set, strengthen active/inactive navigation hierarchy, preserve accessible labels, and apply centered max-width layouts with deliberate text line heights for phone and tablet widths.
15.3 Run type checks, the full regression suite, and an Android production bundle export to catch icon, layout, or navigation regressions.

## Phase 16 — Settings-based session controls

16.1 Audit the persistent session header bar and existing room/session actions; preserve device-local view semantics and admin room-default behavior.
16.2 Add a dedicated responsive Settings screen reachable from More, move local session selection there, and include reset-to-default, sync refresh, and permission/status context without changing accounting or backend schema.
16.3 Remove the persistent session bar from main screens, update flow/guideline requirements, and validate navigation, type checks, regressions, and the Android bundle export.

## Phase 17 — Premium Settings command center

17.1 Audit existing Profile preferences and high-frequency navigation actions for duplicated state or unnecessary navigation depth.
17.2 Add responsive Settings quick-action tiles and centralize the existing Home Mode preference there, keeping role-aware Admin access and existing navigation destinations.
17.3 Update product/flow/guideline memory and validate type checks, regressions, and the Android production bundle without changing accounting or backend schema.

## Phase 18 — Action Center and navigation consistency

18.1 Audit the existing payment/task/overdue attention signals and top-bar availability across main screens; reuse live store state only.
18.2 Add a premium top-bar Action Center sheet with direct links to existing Payments, Tasks and Home workflows, and show the same top bar on Home without restoring the removed season bar.
18.3 Validate accessibility labels, type checks, regressions and the Android production bundle; keep push delivery, accounting and backend schema unchanged.

## Phase 19 — Smart dashboard insights

19.1 Audit the current Home metrics and chart data path, keeping privacy-scoped expenses and existing room/personal trend semantics.
19.2 Add a pure derived insight service/card for current-vs-previous seven-day spend, top category and largest entry; add a 7D/14D chart range control with readable labels.
19.3 Add unit coverage and validate type checks, the full regression suite and the Android production bundle without new persistence or dependencies.

## Phase 20 — Composer guidance and fast review

20.1 Audit the existing Add Expense section boundaries, scroll owner and live validation state.
20.2 Add a compact progress rail with section jump actions plus a live total/status summary; preserve draft, keyboard, save and accounting behavior.
20.3 Validate accessibility, type checks, regressions and the Android production bundle without adding persistence or dependencies.

## Phase 21 — Smart catalogue picks

21.1 Reuse the existing usage-ranked active catalogue and inspect picker constraints/selection behavior.
21.2 Add a bounded, accessible Smart picks row that toggles the same item-selection path as the full picker.
21.3 Validate selection regressions, type checks and the Android production bundle without new writes or dependencies.

## Phase 22 — History quick views

22.1 Audit the existing Expenses filter state and matching rows so presets compose rather than duplicate search logic.
22.2 Add compact quick-view presets with a live result count/total and safe clear action.
22.3 Validate filter combinations, type checks, regressions and the Android production bundle without changing stored history.

## Phase 23 — Settlement pulse

23.1 Audit the existing Payments balance/status derivations and action handlers.
23.2 Add a derived net-position pulse with one contextual shortcut to existing payment filters or direction contacts.
23.3 Validate UI states, type checks, regressions and the Android production bundle without adding payment writes.

## Phase 24 — Task spotlight

24.1 Audit task rotation card state and current-member turn derivation.
24.2 Add a derived spotlight summary and All/My turn local filter without changing rotation writes.
24.3 Validate task states, type checks, regressions and the Android production bundle.

## Phase 25 — Profile snapshot

25.1 Audit existing profile-accessible store data and identity/privacy boundaries.
25.2 Add derived personal/room/task counts below the profile identity card.
25.3 Validate empty/loading states, type checks, regressions and the Android production bundle without new writes.

## Phase 26 — Payer own-share invariant

26.1 Audit the canonical expense position/debt transfer path against the four-person multi-payer example.
26.2 Add an exact regression for ₹400 total, ₹100 per person, A ₹250 and B ₹150.
26.3 Run the full accounting, type and Android bundle checks; no UI or schema rewrite is required.

## Phase 27 — Contribution preview

27.1 Audit Add Expense's effective item shares and payer allocation state.
27.2 Add a live per-payer own-share/surplus/shortfall preview using existing calculation services.
27.3 Validate draft/typing behavior, type checks, regressions and the Android production bundle.

## Phase 28 — Member payment shortcut

28.1 Audit Member Insights modal ownership and PaymentModal initialization/retry behavior.
28.2 Add a direct preselected-member payment action without duplicating payment logic.
28.3 Validate nested modal/scroll behavior, type checks, regressions and the Android production bundle.

## Phase 29 — Existing-app hardening

29.1 Audit auth, permissions, financial writes, secrets and test coverage; synchronize authoritative docs.
29.2 Implement authenticated, rate-limited authoritative financial mutations and deny bypass through Firestore; depends on 29.1.
29.3 Repair session lifecycle and wire existing workflows to the backend; add creator permission switches/live enforcement; depends on 29.2.
29.4 Add adversarial API/rules/auth and dynamic settlement regressions; run tests, typecheck, server build, Android export and a separate release APK at the unchanged version; depends on 29.2–29.3.
29.5 Record verified results, rollout requirements and remaining device/production limitations; depends on 29.4.


## Phase 30 — Existing UI and live controls

30.1 Audit/document existing UI, accounting, notifications and runtime policy; dependencies: Phase 29 complete.
30.2 Add centralized palettes, reusable sheet gesture, safe navigation and skippable tour; depends on 30.1.
30.3 Add live global/room controls, friendly failures, room-wide settings and scheduled due reminders/badges; depends on 30.1.
30.4 Add derived expandable financial summary, clarify average, deterministic authorized CSV export; depends on 30.1 and 30.3.
30.5 Run unit/typecheck/server build, emulator policy/main-flow checks, Android production build and available device checks; fix only related regressions; depends on 30.2–30.4.
30.6 Record verification, deployment/configuration requirements and unavailable physical checks; depends on 30.5.

Phase 30 follow-up: payment search moves to the top of its scroll viewport after keyboard opening; Add Expense item search leaves room for three ranked matches. Reuse typo-tolerant search in Payments and Admin catalogue. Panels allow downward dismissal from content only when its active scroll view was at the top when the gesture started; vertical/horizontal scrolling and submitting forms retain control. Include the item picker. More also exposes live Home Mode with creator permission enforcement. Replace Admin top filter strip with overview section cards, connected previous/next navigation and section-reset scrolling. Build a final unchanged-version APK and verify available emulator/device flows; never claim unsupported devices were tested.

Phase 30 verification: UI/native-layout regressions fixed and signed APK compiled; 89 app tests, 7 Functions checks and 24 backend/rules emulator checks pass. Android 14 production launch and isolated responsive screen/gesture checks passed. See IMPLEMENTATION-NOTES-phase30.md for operator controls and exact artifact. The retained native stack fails 16 KB page-size startup; native compatibility upgrade is required before universal-device release. No production deployment occurred.

30.7 Resolve the verified 16 KB native-library incompatibility through a compatible native stack upgrade and rebuilt native slices; depends on 30.6 and exact-version documentation. Revalidate both page sizes, authentication and existing UI before a general-device release.

## Phase 31 — Missing room lookup index
31.1 Document the existing collection-group room query and required index.
31.2 Add the index manifest and Firebase CLI configuration; validate JSON and index shape after 31.1.
31.3 Give the owner exact console or CLI creation steps, including wait-until-ready and retry; production creation needs their Firebase access.
## Phase 32 — Final polish

32.1 Inspect existing architecture, financial-loading/badge/CSV/layout causes; synchronize scope and docs.
32.2 Implement coherent financial publication, loading/retry gating and correct attention/due-request derivations; depends on 32.1.
32.3 Refine TopBar Home Mode, hidden filters/table details, typography metrics/skeleton, icon-only instant tabs, settings/history, panels and seasonal UI; depends on 32.2.
32.4 Implement contextual Smart Pick and CSV reconciliation; depends on 32.1.
32.4a Add current-session summary, preserved electricity sessions and authenticated lending in the existing ledger; depends on 32.2/32.4.
32.4b Re-audit client/API/rules, isolate push tokens/migration, harden audit/input/status handling/rate limits and patch compatible security dependencies; depends on 32.4a.
32.5 Run behavioral/type/server tests, Auth/Firestore/Functions emulation, native UI/lint and signed APK/source verification; depends on 32.2–32.4b. Repair API-qualified Android theme resources and verify merged permissions if lint identifies them.
32.6 Save final APK, certificate fingerprints, release/security notes and synchronize TODO; depends on 32.5. Production rollout and 16 KB native upgrade remain separate documented work.
## Phase 33 — Refresh and action corrections
Include the requested restrained Halloween vectors in 33.2 and visual validation in 33.4.
33.1 Inspect/document native focus styling, refresh state, payment duplication and live backend availability.
33.2 Implement uniform tab selection, compact lending/removal of duplicate Pay cards and non-disruptive coherent refresh; depends on 33.1.
33.3 Correct action error classifications and verify backend deployment prerequisites/available safe repair; depends on 33.1.
33.4 Add regressions, run tests/typecheck/server/lint/native checks and compile a new signed APK; depends on 33.2–33.3.
33.5 Save artifact/results/manual blockers and update authoritative docs; depends on 33.4.

## Phase 34 — Creator controls
34.1 Inspect and document creator identity, feature restrictions and missing backend distinction.
34.2 Implement owner-protected Home Mode, direct coherent creator CSV and consistent owner/member feature policy; depends on 34.1.
34.3 Add adversarial rule/API/export regressions, run typecheck/build/tests/emulators; depends on 34.2.
34.4 Build/verify a new signed APK and prepare exact rules deployment; depends on 34.3. Production rules require explicit deployment authorization after tests.
34.5 Record artifact, rollout limits and creator-control behavior; depends on 34.4.

Phase 34 complete locally: 105 app tests, 8 Functions tests, 33 emulator checks, TypeScript/server compilation and signed Android build/lint passed. Final APK startup verified on Android 14 / 4 KB pages. See IMPLEMENTATION-NOTES-phase34.md for artifact and required live rules/backend deployment; no production changes made.


## Phase 35 — Item payment ownership
35.1 Inspect funding/settlement and document compatible schema.
35.2 Implement per-item funding input, shared accounting, API validation, display/export preservation; depends on 35.1.
35.3 Run adversarial accounting/API tests, typecheck/server/emulators; depends on 35.2.
35.4 Build signed APK, verify bundle/signature/startup and document rollout; depends on 35.3.
35.2 also includes item advanced swipe, Profile stats/groups, creator away sheet, safe startup routing and CSV repair. 35.3 adds regression coverage for these behaviors.

35.2 follow-up: repair parent-scoped sub-item defaults/selection, nested catalogue gestures and last-week contextual prioritization; clarify missing-service errors. Re-run app regressions and final build.

35.2 save follow-up: validate the selected per-item payer IDs rather than the removed global contributor selection; show the specific funding correction in Review. Deployment of tested Functions/rules/indexes is now authorized only if the existing billing plan permits it.

35.5 Deploy reviewed rules/indexes after explicit authorization and validation.
35.6 Deploy authoritative Functions when the existing plan permits; blocked by Blaze prerequisite. Never change billing without authorization.

35.4 complete: latest signed APK rebuilt after save-payer gating correction, 113 tests/typecheck pass, source/signature/lint/Android launch verified. Rules/indexes deployed; backend deployment blocked as recorded in 35.6.

## Phase 36
36.1 Inspect/docs and retry authorized backend deployment under existing plan.
36.2 Remove sub-item controls, introduce payer swipe page and first-selection policy, remove nested catalogue scroll; depends on 36.1.
36.3 Run selection/accounting regressions, typecheck, native UI checks and signed release build; depends on 36.2.
36.4 Record artifact, rollout result and known limits; depends on 36.3.

Phase 36 UI/build complete; save-service deployment remains blocked under 35.6. Exact artifact and native checks in IMPLEMENTATION-NOTES-phase36.md.

## Phase 37
37.1 Inspect Spark limitations and document authoritative schema, immediate-posting choice and compatibility.
37.2 Add canonical item/payment codec and Spark transaction adapter; route financial reads/CSV through canonical reconstruction.
37.3 Add rules for canonical amounts, actor ownership, approval transitions, atomic revisions and write limits; retain protected legacy records.
37.4 Convert remaining Cloud Function actions to supported direct operations and device reminders with truthful limitations.
37.5 Run domain and adversarial emulator tests, typecheck/build/native QA; deploy only tested rules/indexes and compile signed APK.
37.6 Record artifact, verification, free-plan limitations and migration behavior.

37.4a Fix + menu initial/lazy navigation visibility and safe-area positioning; depends on 37.2. Test route states and native appearance.

Phase 37 completed: verification and release evidence are in IMPLEMENTATION-NOTES-phase37.md. All members must install version 1.0.11 before canonical expense posting; legacy migration and the existing 16 KB native upgrade remain separate.


## Phase 38 — Item picker improvements
38.1 Inspect and document picker, gestures and ranking.
38.2 Implement staged reversible picks, validated prices and current-item bulk apply; restore bounded scrolling and unique Smart Picks. Depends on 38.1.
38.3 Run behavioral tests/typecheck, native picker/scroll checks and signed release/lint. Depends on 38.2.
38.4 Package verified APK and notes. Depends on 38.3.
