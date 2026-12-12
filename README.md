# BillTurn

BillTurn tracks shared room expenses, individual shares, outstanding dues, payment approvals and rotating tasks. The Android app is built with Expo, React Native, TypeScript and Firebase.

[Download the latest Android release](https://github.com/CraftoGamerz/BillTurn/releases/latest)

## Rooms and invitations

Use Google to sign up or sign in. Open **More → My rooms** to switch, create, join, or share a room. The star marks the default for this account on the current device. Clear it to use the last room. Switching keeps membership in the other rooms.

Shared invites open a GitHub Pages landing page at https://craftogamerz.github.io/BillTurn/ with the code in the URL fragment. Share the code only with people you want to invite. The page opens BillTurn on Android or lets the recipient copy the code and install the app. Confirm the invite inside BillTurn.

## Getting updates

Install v1.0.13 manually if you have an earlier build. Starting with v1.0.15, BillTurn checks GitHub when opened or brought back from the background. **Later** dismisses the prompt for this visit. Disable automatic checks or check manually in **Settings → App updates**. Older versions may require a manual check.

Choose **Update** to download the APK. Android may ask you to allow installs from BillTurn. Return to BillTurn and tap **Install**, then confirm the Android prompt. The installer checks the APK digest, application ID, version and signing certificate. Keep the original signing key for every update.

## Publishing an update

1. Increase the semantic version in app.json, package.json, package-lock.json and android/app/build.gradle. Increase the Android version code in both app.json and Gradle. Update the version assertions in tests/releaseSafety.test.js.
2. Run the checks below and build a signed APK. Verify the certificate matches the previous public release.
3. Push the changes to main and create a **draft** GitHub Release. For version 1.0.14, use tag `v1.0.14` and attach `BillTurn-v1.0.14.apk`. Write the user-facing changes in the release body as short bullet points.
4. Review the APK and notes, then publish as the latest stable release. Drafts, prereleases and ordinary commits do not trigger alerts. The app expects the GitHub asset SHA-256 digest.

## Local development

Use Node, JDK 17 and the Android SDK. Install dependencies with `npm ci` and `npm ci --prefix functions`. Supply your own Firebase Android client files at google-services.json and android/app/google-services.json. Configure your Firebase project and Google OAuth client in src/services/firebase.ts and app.json. Register the signing certificate with your project.

Run `npm run typecheck` and `npm test`. For release builds supply android/keystore.properties with storeFile, storePassword, keyAlias and keyPassword. Keep signing materials outside Git. Run `gradlew.bat :app:assembleRelease` from android on Windows. Never publish a debug-signed build.

See [the project plan](IMPLEMENTATION_PLAN.md) and [backend documentation](BACKEND_STRUCTURE.md) for the data model and rollout constraints.

## Setup, updates and account access

Settings and Profile have separate actions for the public download link and a private room invite. A shared room code allows a signed-in recipient to request entry. Settings can replay the tour.

After opening v1.0.17, Android schedules a daily network check when automatic checks and update alerts are enabled. Android notification permission is required. Timing depends on the device. Android can defer the job while offline, power restricted or force stopped. The check uses GitHub release metadata and never installs an APK in the background.

Under **Settings → Account & access**, only the creator can permanently remove a non-owner. Use temporary deactivation in Admin if you intend to restore access. Permanent removal prevents the same BillTurn user ID from rejoining. Settle payments and reassign tasks first.

**Delete my BillTurn account** is also available on the signed-in room chooser. Active room creators must resolve ownership before deletion. After Google verification, room profiles are replaced by inactive former-member records, push tokens are removed, and the Firebase login is deleted. The Google account is unchanged. Shared expense, payment, task and audit history, including original identifiers and any names in historical text, remains. Cleanup runs in batches. If interrupted, retry from Settings or the room chooser.
