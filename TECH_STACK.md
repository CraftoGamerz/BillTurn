# BillTurn Technical Stack

## Phase 51 — Daily spending, Winter and update policy

BillTurn 1.0.19 code 20. Existing React Native, Reanimated, SVG, GitHub Releases and installer. No new dependency or Firebase changes.

## Phase 50 — Repayments, repeated items, Settings and history

Use existing settlement event replay and device clock.

Use existing Spark transaction, Firestore rules and picker state. Keep Firebase Spark without paid services. Verify against emulator before rollout.

BillTurn 1.0.18 code 19. Existing Reanimated and Android system document picker via the React Native bridge. No new packages.

Derive roster from the existing member snapshot, with no extra reads.

## Phase 49 — Setup and access

BillTurn 1.0.17 code 18. Android JobScheduler on API 24+, existing Google reauthentication, Firebase Auth and Firestore. Use existing icons, animations, sharing and keyboard events.

## Phase 48 — Launcher badge

BillTurn 1.0.16 Android code 17. Use Android NotificationManager and expose the existing Expo Notifications dependency me.leolin:ShortcutBadger:1.1.22 for legacy launcher counters.

## Phase 47 — Update prompt

BillTurn 1.0.15 Android code 16. Existing React Native AppState, ScrollView, safe areas and Android installer. No new packages.

## Phase 46 — Rooms and invitations

BillTurn 1.0.14 Android code 15. Existing Google/Firebase auth, collectionGroup members index, AsyncStorage, native Linking and Share. GitHub Pages on main /docs for invite fallback, custom Android billturn://join/CODE. No new packages.

Use local snapshot indexes and weakly keyed stylesheet reuse with existing TypeScript and React Native.

## Phase 45 — GitHub updates

BillTurn 1.0.13 Android 14 (versionCode), existing Expo FileSystem, Kotlin React Native bridge and AndroidX FileProvider. GitHub Releases for CraftoGamerz/BillTurn, main branch. No token in app.

Manual GitHub Actions workflow on main, with gh CLI and sha256sum. Signing keys stay local.

## Phase 44 — Minimal interface

Reuse installed Lucide React Native, theme helpers, Reanimated and signed Android build. No new dependencies.

## Phase 43 — Color and motion release

Use the existing Reanimated, React Navigation and Android Gradle release toolchain. Keep current signing configuration and version.

## Phase 42 — Ledger and daily-use improvements

Reuse native Firestore transactions and rules, Expo Notifications, Lucide, SVG and existing animation components. No dependency or Firebase plan change.

## Runtime and frontend

- Current source-configured Android release: BillTurn 1.0.12 (`versionCode 13`); verify a built APK separately before describing it as a released artifact.

- Expo SDK 52.0.49; React Native 0.76.9; React 18.3.1; TypeScript 5.9.3.
- Android compile/target SDK 34; Java 17–21 compatible Gradle toolchain (v1.0.10 built with JDK 17); Node 20 for Firebase Functions.
- Zustand 5.0.14; AsyncStorage 1.23.1.
- React Navigation 7.3.15, native-stack 7.18.7, material-top-tabs 7.6.14; Pager View 6.5.1.
- Gesture Handler 2.20.2; Reanimated 3.16.7 (pinned for the RN 0.76 native toolchain); Screens 4.4.0; Safe Area 4.12.0; SVG 15.8.0.
- Keyboard Aware Scroll View 0.9.5; Lucide React Native 0.475.0.
- Expo File System 18.0.12 and Notifications 0.29.14. Payment-photo picker/manipulation packages are intentionally absent.

## Backend and deployment

- Firebase Auth, Cloud Firestore, and Cloud Messaging via React Native Firebase 21.14.0. BillTurn does not use Cloud Storage.
- Firebase Functions 6.1.0 and Admin SDK 13.0.2, Node 20 runtime.
- FCM token registration and a payment-only Firestore trigger are present in the codebase. The trigger has not been deployed on the current Spark-compatible runtime; do not claim remote push delivery. Current unpaid reminders are device-local Expo Notifications scheduled from the last synchronized dues snapshot.
- Android release APK uses R8/resource shrinking and ARMv7/ARM64 ABI filters. Local release verification uses `assembleRelease`, `aapt`, and `apksigner`.
- Reanimated release slices are bundled under `android/app/src/main/jniLibs`; the app Gradle hook skips only its duplicate CMake/Prefab tasks to avoid the host AGP 8.6 temporary-Prefab CXX1210 failure while keeping the rest of the native build enabled.
- Android minimum SDK 24 and target SDK 34. Historical APK entries below retain their build-specific version numbers and are not the current source-configured release.

## Testing

- Phase 14 validation: 61 app tests, 13 Firestore emulator tests, TypeScript and Android Hermes export. This source is newer than the v1.0.10 APK below; no new APK/version was produced for Phases 13–14. See IMPLEMENTATION-NOTES-phase14.md for test commands, known native/production limits and rollout sequencing.

- Node built-in test runner through tsx 4.23.12; 49 application/policy regressions (including 48 mixed-allocation scenarios and 5 catalogue-ranking checks), 5 real Firestore emulator integration checks, and 3 Functions policy checks.
- Type safety: `tsc --noEmit`.
- Security compatibility: Firestore rules and the payment-notification Function are validated locally when the host emulator runtime is available; payment creation has no Storage dependency.
- Android smoke inspection: merged manifest, APK badging/ABIs/signature; physical interaction testing when an ADB device is present.
- Verified release artifact: `dist/BillTurn-v1.0.10-release.apk` (16,895,729 bytes; SHA-256 `37175C9556532F0323881E73B44784D37FD499D5D85EE6F60386D305FC08EFB7`). APK permissions include network, notifications, vibration, wake/boot, FCM and transitive launcher-badge/install-referrer permissions; no camera or media-library permissions. APK v2 signature and alignment pass; all 58 bundled app source files match the current source, and native dark-dialog styles are present in the packaged resources.

## Compatibility policy

Phase 14 retains all locked versions. Uses existing Firestore transactions, Gesture Handler, AsyncStorage, Zustand and pure cent-based helpers. Optional grouping/utility/payment policy fields require updated Firestore rules before rollout. No new backend service or package.

Phase 13 uses existing Firestore transactions, AsyncStorage drafts, React memoization and local search helpers; no new dependencies. Request receipts and edit-window rules need deployment before new client writes; legacy records remain readable.

v1.0.10/code 11 retains the locked dependencies and backend schema. Theme changes use native AppCompat resources and existing icons; popularity is a pure client-side derivation with unit coverage.

v1.0.9 nature follow-up retains all installed dependencies and existing accounting schema, using native styles and existing Lucide icons. Target versionCode 10.

v1.0.8 retains the locked native/dependency stack. Release target: 1.0.8 / versionCode 9. Audience migration uses the existing Functions firebase-admin SDK; no new runtime library.

`package-lock.json` is the exact dependency lock. Upgrades require typecheck, unit tests, emulator validation, and an Android release rebuild.

Safe transitive overrides pin patched `nanoid`, `postcss`, `tar`, `uuid`, and XML parser releases. The remaining npm findings are confined to Metro's build-time `image-size` chain; npm offers only a breaking React Native 0.86 migration and no fixed `image-size` release for this compatible Expo 52 stack. Production assets are trusted PNG/JPEG, never untrusted ICNS/JXL/HEIF build inputs.

## Phase 29 authority boundary

Keep exact package-lock versions. Firebase Functions v2 HTTPS onRequest + Admin Auth verification and Firestore transactions implement the financial API. Existing TypeScript 5.9.3 compiles only pure shared accounting/validation and functions/server.ts into functions/lib via tsconfig.server.json; no native modules in server output. Existing global fetch/AbortController handle native HTTPS with Firebase getIdToken. Node built-in tests + tsx, authenticated Firestore emulator REST tests and Admin transaction integration tests validate boundaries. Firebase predeploy runs the shared server build.

Phase 29 local validation uses Node 24.15.0 (the installed emulator host), JDK 17 for the Android Gradle 8.10.2 release build, and Android build-tools 34.0.0 for APK inspection. Functions remain configured for deployment on Node 20; the emulator warns about this host/runtime difference. No dependency upgrades. Auth, Functions and Firestore emulator ports are explicitly localhost 9099, 5001 and 8080.

Phase 29 verified artifact: `dist/hardening-phase29/BillTurn-v1.0.10-phase29.apk`, 16,938,225 bytes, SHA-256 `4C40CC084A30FB5BD660C89F405D55F2F12272068957BFE4F2619172FE3CE8CC`. 80 app tests, 21 emulator checks, 7 Functions checks, TypeScript, server compilation and native release build passed. All 66 packaged app sources match the workspace; v2 signature and alignment verified. See IMPLEMENTATION-NOTES-phase29.md for coordinated backend rollout and device limits.


## Phase 30 — Existing UI and live controls

Retain locked Expo 52 / React Native / Reanimated / Gesture Handler versions. SmartBottomPanel uses UI-thread Reanimated shared values and top-aware Gesture.Pan. Theme palettes live in one module with reactive style/color adapters. Use already-installed Expo File System 18.0.12 (declare direct dependency) and Android Storage Access Framework to save CSV; RN Share text fallback on other platforms. Scheduled Firebase Functions v2 + Admin Messaging compute reminders; no local recurring debt timers. Node tests cover pure models, local Firestore/Auth/Functions emulators cover policy enforcement. Native/device flow testing only when runtime available.

Phase 30 validation excludes generated bundles and isolated QA fixtures from application typechecking; malformed feature flag values fail closed consistently with rules.

Phase 30 verification: UI/native-layout regressions fixed and signed APK compiled; 89 app tests, 7 Functions checks and 24 backend/rules emulator checks pass. Android 14 production launch and isolated responsive screen/gesture checks passed. See IMPLEMENTATION-NOTES-phase30.md for operator controls and exact artifact. The retained native stack fails 16 KB page-size startup; native compatibility upgrade is required before universal-device release. No production deployment occurred.

Phase 31 Firestore indexes are provisioned by Firebase CLI from `firestore.indexes.json`; deployment requires an authenticated project owner. Emulator query success does not prove that the production index exists.
## Phase 32 — Compatibility and validation
Latest typography/skeleton/theme/navigation refinements use existing RN/Reanimated/SVG only. Normal palette mapping is intentionally no longer an identity mapping of the old midnight colors.
Security dependency pins: Functions overrides proxy-addr 2.0.8, @grpc/grpc-js 1.14.6, @fastify/busboy 3.2.2, qs 6.16.0 and uuid 11.1.1; root shell-quote 1.12.0, @grpc/grpc-js 1.14.6, brace-expansion 1.1.21/2.1.7, compression 1.8.2, fast-uri 3.1.8, js-yaml 3.15.2/4.3.2, source-map-js 1.2.2 and undici 6.28.1. Fresh installs and targeted audits completed; final Android verification remains required. Do not force incompatible Expo/React Native downgrades suggested by npm audit.
Security uses Firestore transactions for distributed financial rate limits and server-only notification leases; no password/OTP/AI/payment gateway exists. Google/Firebase SDK auth/provider quotas remain in control. Native Android release requires HTTPS, backup disabled and no server/signing secrets in Metro source graph.
Follow-up uses existing Firestore/Functions, typed canonical ledger, AsyncStorage and Reanimated/SVG only; no new dependencies. Test lending authority, idempotency, carry-forward/netting, theme rules and nested gesture eligibility.
Keep package-lock versions. React Native/TypeScript checks apply (there is no Flutter project). Stable financial reads bracket server expense/payment queries with room financialRevision reads and verify identity/permission generation before publishing atomically. Existing Reanimated shared values animate sheets/backdrop; no additional package. Pure tests plus Firestore/Auth/Functions emulators and Android release/available emulator QA are required.

## Phase 33 — Existing stack
Halloween refinement uses existing react-native-svg, no bitmap assets or dependencies.
No dependency/native stack changes. Use existing RN/Reanimated views, Zustand coherent snapshot state and authenticated HTTPS API. Backend availability is a deployment prerequisite; 404 is confirmed independently of app authentication. Apply strict typed error codes/status so network, missing service, permission and domain validation are distinct.

## Phase 34 — Creator controls
Use existing Firebase SDK transactions/security rules and canonical CSV builder. No new API key, server secret, dependency or financial-write fallback. CSV brackets fresh bounded expense/payment/member/session/audit reads with room revision/default/member authorization snapshots; rules independently protect every query.


## Phase 35 — Item payment ownership
Use the existing material-top-tabs lazy mounting option (zero adjacent preloads) to avoid constructing every financial screen on startup. Retain mounted tabs after first use and instant selection animation settings.
Use existing TypeScript shared accounting, native inputs and Firebase financial API. Optional ExpenseItem.payerAllocations extends stored schema without a dependency upgrade.
Reuse AsyncStorage for identity-scoped navigation/read markers, Firestore cache for room metadata and existing native StorageAccessFramework for CSV. No new packages.

Phase 35 rollout: Firestore rules/indexes published to billturn-007 on 11 October 2026. Existing Spark-plan project cannot deploy Cloud Functions until owner upgrades to Blaze; backend code remains prepared/tested locally.

Phase 36 reuses existing React Native PanResponder, existing outer keyboard-aware scrolling and shared pure TypeScript selection policy; no dependency changes.

## Phase 37 — Firebase Spark runtime (supersedes Functions-only writes)
Use immediate authenticated Firestore posting on the existing free project. No new hosted backend, billing upgrade or creator approval step. Financial writes must have strict database rules, atomic revision and per-user write throttles. Store each new expense item as a bounded canonical money record (integer-cent participant shares and payer amounts); reconstruct the existing grouped Expense model on reads. Raw item presentation metadata is not authoritative for balances. Retain legacy records and their accounting, never silently rewrite them. Payments store immutable transfer facts with recipient-controlled approval; allocation plans are derived from approved facts, not writable payment status/allocation totals. Owner settings and global pauses remain enforced. Existing reminders use local device scheduling; no claim of server push delivery while every device is offline. Document/test Spark quotas and bounded item participant counts.

37.2 uses the existing native Firestore SDK integer serializer and transaction APIs. No paid backend or new dependency. Expo Notifications schedules a single repeating local three-day reminder from last verified dues, cancelled at settlement/logout/disable. It cannot discover remote changes while the device is offline. SourceJson is never a trusted monetary input. Tested limits and release results are recorded in phase37 notes.


## Phase 38 — Item picker improvements
Reuse existing React Native 0.76.9 / Expo 52, tracked PanelScrollView and TypeScript helpers. No dependencies added. Release 1.0.12 / Android code 13.
