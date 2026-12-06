# NutriCare Android 1.6.0

## Build and validate

Use Node.js 22, JDK 17 and the Android SDK. Install the project dependencies with `npm ci`; install gateway dependencies with `npm ci --prefix gateway`. Public Auth0 application identifiers are in `src/services/auth0.config.json`; no client secret belongs in the application. To connect another tenant, follow [MANAGED_AUTH_SETUP.md](MANAGED_AUTH_SETUP.md).

```sh
npm run typecheck
npm run test:real
cd android
./gradlew --max-workers=2 :app:assembleRelease
```

The APK is written to `android/app/build/outputs/apk/release/app-release.apk`. On a small-memory host, close the emulator during builds and limit Metro workers with a local Gradle init script. Build artifacts, dependency folders and private environment files are excluded from Git.

The direct-install APK uses the same standard Android debug signing certificate as previous project builds so it can update those installations. It is not a Play Store production-signed distribution. A store release needs a separately protected production signing key.

## Cloud gateway

The Worker entry point and Durable Object migration are in `gateway/cloudflare/`. Deploy with Wrangler using `gateway/cloudflare/wrangler.jsonc`. Configure server-only authentication, clinician bindings, storage and AI provider values through Cloudflare secrets. Keep existing secrets when updating an established deployment; do not reset clinical storage. Local configuration examples are in `gateway/.env.example`. Real `.env`, `.dev.vars`, local Wrangler state, encrypted patient records and access credentials must not be committed.

## Changes in this release

- Managed authentication and independent clinician review / patient care screens.
- Patient directory with review categories and clinical records, lab images, medication and dietary inputs.
- Recipe planning from available products, stock substitutions, shopping quantities, links and budget constraints.
- Clinician approval gate, versioned plans and consistent server / PDF nutrition calculations.
- Approval updates while the patient plan page is active, foreground refresh and pull-to-refresh. No-op profile/medication saves and stock refresh preserve approval; actual clinical changes require new approval.
- On-device CameraX / ML Kit joint detection and skeleton overlay for squats and push-ups. Temporal movement rules count completed correct and flagged attempts with confirmation/error tones. Tracking loss and pause cancel incomplete attempts. Camera frames are not recorded or uploaded by this feature.

## Validation and limits

Before publication: 86 Node tests, TypeScript checking, 25 standalone Java pose-rule checks, Android release compilation and APK signature verification passed. A real bundled-model instrumentation smoke test detected 33 landmarks in a real photo and did not count a static pose as a repetition. Native camera controls and zero-count behavior without a visible person were checked in an Android emulator. A synthetic patient plan was approved in the clinician app and the same approved version was displayed after normal patient login against the deployed server.

The optional instrumentation smoke test `PoseDetectorSmokeTest` requires a locally supplied, appropriately licensed full-body squat image named `android/app/src/androidTest/assets/qa-pose.jpg`. This image is intentionally excluded from source publication. Use `:app:assembleReleaseAndroidTest`, install both APKs, then run `com.nutricare.test/androidx.test.runner.AndroidJUnitRunner` with the test class `com.nutricare.PoseDetectorSmokeTest`.

Real-person movement accuracy and audible feedback on a physical phone remain unvalidated. Single-camera joint angles estimate form and do not provide clinical validation. Synthetic plan approvals were workflow tests, not clinical prescriptions. No patient records, API keys or personal test-account passwords are included in this repository or release.
