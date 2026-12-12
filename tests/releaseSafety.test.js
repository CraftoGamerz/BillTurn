const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), 'utf8');

test('payment photos, camera access, and Storage dependencies are removed', () => {
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  const appConfig = JSON.parse(read('app.json'));
  const packageJson = JSON.parse(read('package.json'));
  const paymentModal = read('src/components/PaymentModal.tsx');
  const paymentsScreen = read('src/screens/PaymentsScreen.tsx');
  const firebaseConfig = JSON.parse(read('firebase.json'));
  const notificationFunction = read('functions/index.js');
  const rules = read('firestore.rules');

  // The manifest explicitly removes transitive legacy permissions at merge time;
  // only removal directives may mention these permission names.
  assert.doesNotMatch(manifest, /<uses-permission[^>]+(?:CAMERA|READ_MEDIA_IMAGES|READ_EXTERNAL_STORAGE|WRITE_EXTERNAL_STORAGE)(?![^>]+tools:node=["']remove["'])/);
  assert.equal(appConfig.expo.plugins.some((plugin) => Array.isArray(plugin) && plugin[0] === 'expo-image-picker'), false);
  assert.equal(packageJson.dependencies['expo-image-picker'], undefined);
  assert.equal(packageJson.dependencies['expo-image-manipulator'], undefined);
  assert.equal(packageJson.dependencies['expo-file-system'], '18.0.12', 'File System is used only for authorized CSV export');
  assert.equal(packageJson.dependencies['@react-native-firebase/storage'], undefined);
  assert.equal(firebaseConfig.storage, undefined);
  assert.equal(fs.existsSync(path.join(root, 'storage.rules')), false);
  assert.equal(fs.existsSync(path.join(root, 'src/services/receiptPhotoService.ts')), false);
  assert.equal(fs.existsSync(path.join(root, 'src/services/storageImageService.ts')), false);
  // AsyncStorage persists retry identity locally; it is not Firebase Storage.
  assert.doesNotMatch(paymentModal, /receiptPhoto|Camera|Take photo|image-picker|@react-native-firebase\/storage|storageModule|Cloud Storage/);
  assert.doesNotMatch(paymentsScreen, /p\.receipt|Payment photo|storagePath/);
  assert.doesNotMatch(notificationFunction, /cleanupPaymentReceipt|onDocumentDeleted|admin\.storage/);
  assert.match(rules, /match \/payments\/\{paymentId\}[^]*?validSparkPayment/);
});

test('profile-photo viewer stays smooth without payment Storage integration', () => {
  const viewer = read('src/components/ZoomableImageModal.tsx');
  assert.match(viewer, /Gesture\.Simultaneous/);
  assert.match(viewer, /withSpring/);
  assert.doesNotMatch(viewer, /storagePath|resolveStorageImageUrl|Cloud Storage/);
});

test('closed-app payment push is driven by pending payment creation', () => {
  const notificationFunction = read('functions/index.js');
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  assert.match(notificationFunction, /rooms\/\{roomId\}\/payments\/\{paymentId\}/);
  assert.doesNotMatch(notificationFunction, /auditLogs\/\{logId\}/);
  assert.match(read('functions/ledgerNotifications.js'), /source\.toMemberId/);
  assert.match(manifest, /default_notification_channel_id/);
  assert.match(manifest, /payment-requests/);
});

test('Home warns when offline and leaves live sync time in Settings', () => {
  const home = read('src/screens/HomeScreen.tsx');
  const store = read('src/store/useBillTurnStore.ts');
  assert.match(home, /syncStatus/);
  assert.match(home, /Offline · Showing saved balances/);
  assert.doesNotMatch(home, /latestCreatedAt|latestSyncLabel|syncBadge|lastSyncedAt|<Activity /);
  assert.match(store, /includeMetadataChanges: true/);
  assert.match(store, /lastSyncedAt/);
  assert.match(store, /markSyncError/);
  const skeleton = read('src/components/RootSkeleton.tsx');
  assert.match(skeleton, /duration: 1900/);
  assert.match(skeleton, /rotate:\s*'45deg'/);
  assert.match(skeleton, /LinearGradient/);
});

test('compact expense controls and direction-locked admin swipe remain available', () => {
  const expense = read('src/screens/AddExpenseScreen.tsx');
  const admin = read('src/screens/AdminScreen.tsx');
  assert.match(expense, />Item<\/Text>/);
  assert.match(expense, />New item<\/Text>/);
  assert.match(admin, /activeOffsetX/);
  assert.match(admin, /failOffsetY/);
});

test('adaptive icon uses a padded alpha foreground and bumped release version', () => {
  const appConfig = JSON.parse(read('app.json'));
  assert.equal(appConfig.expo.version, '1.0.15');
  assert.equal(appConfig.expo.android.versionCode, 16);
  assert.equal(appConfig.expo.android.adaptiveIcon.foregroundImage, './assets/adaptive-icon-safe.png');
  const icon = fs.readFileSync(path.join(root, 'assets/adaptive-icon-safe.png'));
  assert.equal(icon.subarray(1, 4).toString('ascii'), 'PNG');
  assert.equal(icon[25], 6, 'adaptive foreground must remain RGBA, not a baked background');
});
test('midnight theme retains readable core text/action contrast and subtle creator credit', () => {
  const luminance = hex => {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return r * 0.2126 + g * 0.7152 + b * 0.0722;
  };
  for (const [foreground, background] of [['#F5F7FF', '#080D1C'], ['#B0BDD7', '#121B32'], ['#9BAAC8', '#1B2743'], ['#C4BCFF', '#121B32'], ['#FFFFFF', '#4F46C8'], ['#FFFFFF', '#5B4FDB']]) {
    const ratio = (Math.max(luminance(foreground), luminance(background)) + 0.05) / (Math.min(luminance(foreground), luminance(background)) + 0.05);
    assert.ok(ratio >= 4.5, `${foreground}/${background}: ${ratio}`);
  }
  assert.match(read('src/screens/ProfileScreen.tsx'), /Created by COC FUN/);
  assert.match(read('src/components/AnimatedTabBar.tsx'), /accessibilityLabel=\{label\}/);
  assert.match(read('src/screens/AddExpenseScreen.tsx'), /ExpenseReview/);
  assert.match(read('src/screens/AddExpenseScreen.tsx'), /catalogCategory/);
  assert.match(read('src/components/MoneyField.tsx'), /focused\.current/);
  assert.match(read('src/components/ZoomableImageModal.tsx'), /GestureHandlerRootView/);
});

test('native warnings use explicit dark themes and no forest identity remains', () => {
  const styles = read('android/app/src/main/res/values/styles.xml');
  assert.match(styles, /parent="Theme.AppCompat.NoActionBar"/);
  assert.match(styles, /name="alertDialogTheme">@style\/BillTurnAlertDialog/);
  assert.match(styles, /name="BillTurnAlertDialog" parent="Theme.AppCompat.Dialog.Alert"/);
  assert.match(styles, /name="android:datePickerDialogTheme">@style\/BillTurnDatePicker/);
  assert.doesNotMatch(styles, /Theme\.AppCompat\.Light|@android:color\/black/);
  assert.doesNotMatch(read('src/screens/HomeScreen.tsx') + read('src/components/TopBar.tsx'), /\bLeaf\b|\bSprout\b|#08140F|#11271E/);
});

test('member layouts separate actions and pad avatar rail; both item pickers share ranking', () => {
  const home = read('src/screens/HomeScreen.tsx');
  const admin = read('src/screens/AdminScreen.tsx');
  const expense = read('src/screens/AddExpenseScreen.tsx');
  assert.match(home, /removeClippedSubviews=\{false\}/);
  assert.match(home, /memberAvatars:.*paddingHorizontal: 12/);
  assert.doesNotMatch(home, /memberAvatar:.*marginLeft: -/);
  assert.match(admin, /memberActions:.*flexWrap: 'wrap'/);
  assert.match(admin, /memberAction:.*minHeight: 44/);
  assert.match(admin, /memberCardRow:\s*\{\s*flexDirection: 'column'/);
  assert.match(expense, /rankCatalogueByUsage\(foodCatalog, expenseHistory\)/);
  assert.match(expense, /foodCatalog=\{availableFoods\}/);
  assert.match(expense, /rankedFoods\.filter.*isActive.*lockedCategories/);
});
