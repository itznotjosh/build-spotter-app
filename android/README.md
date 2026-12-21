# Build Spotter for Android (Google Play)

This is the Android app for Build Spotter. It opens https://build-spotter.netlify.app full screen as a
Trusted Web Activity (Chrome shows the site with no address bar), so the app is always the live website:
change the site, and the app changes too. You only rebuild this project to change the app's name, icon,
version or Android settings.

- Package name: `com.buildspotter.app` (can never change after the first upload to Play)
- Opens: `https://build-spotter.netlify.app/?source=twa` (the `?source=twa` tells the site it's inside the Play app)
- Targets Android 16 (API 36), as Google Play requires; runs on Android 7 and up
- Made with Google's Bubblewrap template (`twa-manifest.json` holds its settings)

## Build the file you upload to Play (about 20 minutes the first time)

1. Install **Android Studio** (free) from developer.android.com/studio.
2. Unzip this folder somewhere permanent. In Android Studio: **File → Open** and pick the
   `build-spotter-android` folder. Let it finish "Gradle sync"; accept any prompt to install
   Android SDK 36 or other missing pieces. If it offers to upgrade the Android Gradle Plugin, you can say yes.
3. **Build → Generate Signed App Bundle or APK → Android App Bundle → Next.**
4. Under *Key store path* choose **Create new…**:
   - Save it OUTSIDE this folder, for example `Documents/build-spotter-keys/build-spotter-upload.jks`
   - Give it a strong password, *Alias* `upload`, a key password, 25+ years validity, and your name
5. Choose **release** and **Create**. The file is `app/release/app-release.aab`.
6. **Back up the .jks file and both passwords** (a password manager plus a USB stick or cloud drive).
   Every future update must be signed with this key. If you lose it, Google can reset it, but it takes days.

## After the first upload: link the app to the website (stops the address bar showing)

1. In Play Console, open the app → **Test and release → App integrity → App signing**.
2. Copy the two SHA-256 fingerprints: **App signing key certificate** and **Upload key certificate**.
3. Paste them into `public/.well-known/assetlinks.json` in the website repo (replacing the two
   `REPLACE_WITH_…` lines), commit, and let Netlify deploy.
4. Check https://build-spotter.netlify.app/.well-known/assetlinks.json shows them.
   Then reinstall the app from Play: it should open full screen with no address bar.

## Every update

Open `app/build.gradle`, raise `versionCode` by 1 (and `versionName`, e.g. 1.0.1), then repeat step 3–5
with the same key. Website-only changes don't need a new app build.

## Payments (later)

The first release sells nothing inside the app (Play allows "consumption-only" apps). Scans bought on the
website still work in the app. Selling scan packs with Stripe to US users needs Google's US alternative
billing program, which means adding the Play Billing Library to this project and reporting each sale to
Google within 24 hours. That's phase 2.

## Google Play Billing (scan packs in the app)

The app sells scan packs through Google Play. The website does the buying (Digital Goods API); this project only
passes it through (`billing` dependency, `PaymentActivity`/`PaymentService` in the manifest, and the handler in
`DelegationService.java`). If Android Studio offers a newer `com.google.androidbrowserhelper:billing` version, take it:
Google requires a recent Play Billing Library for new apps and updates.
