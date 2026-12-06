# Managed identity and English care workspace

NutriCare uses Auth0 Universal Login for hosted sign-in and account creation. The app does not collect or store a password. Google, email/password and passkeys are controlled in the Auth0 tenant. Passkey availability also depends on the device and browser; email is the fallback. No AI API key is required for authentication or manual clinical work.

## Connect the identity provider

1. Create an Auth0 tenant and a **Native** application named NutriCare. Use Universal Login.
2. Create an API with identifier `https://nutricare.local/api`, RS256 signing, and Allow Offline Access. Enable refresh-token rotation for the native application.
3. Enable the database/email connection and Google social connection for that application. Enable passkeys on the database connection following Auth0's hosted-login setup. Configure Google credentials for deployment; development social keys are only for testing.
4. Add `com.nutricare.auth0://YOUR_DOMAIN/android/com.nutricare/callback` to both Allowed Callback URLs and Allowed Logout URLs. Package name is `com.nutricare`. For distribution, configure verified Android App Links with the release certificate.
5. Set `AUTH0_DOMAIN`, `AUTH0_CLIENT_ID`, `AUTH0_AUDIENCE`, `CARE_ADMIN_EMAILS`, `CARE_ADMIN_ACCOUNT_ID`, and `CARE_DEFAULT_DOCTOR_ID` in the private `gateway/.env`. Client ID is public; no client secret belongs in a mobile application.
6. Run `node scripts/configure-auth.cjs`, restart the gateway and rebuild the Android APK. The application cannot sign in until this configuration is present.
7. Sign in with the designated administrator email. The backend verifies the access-token signature, issuer, audience, application and verified email, then binds the identity subject to the existing clinician account. A different identity with the same email is not silently linked.
8. Create a patient record with a different email in **Patients**. The patient uses **Create an account** in hosted login. This reserves a record; it does not send an invitation email. New self-registrations are assigned to the explicitly configured default clinician, or the only clinician in a single-clinician clinic. No client-supplied role grants administrator access.

## Workspace

Administrators have an independent dashboard, review queue, patient directory, plan review, health records, meal reviews and food catalog. Patients retain their personal tracking tabs and clinical care screens. UI and newly requested analyses use English. Existing patient-entered notes and previously saved analyses are not translated or overwritten.

Personal on-device data is scoped to the signed-in care account. Old unassigned data is retained but never automatically exposed to a new login. Logout clears local managed credentials; subsequent authorization requests fresh authentication. Mobile secrets and refresh tokens use the SDK credentials manager. Legacy server access tokens remain available for existing local integrations until that account is linked; linking removes its legacy token.

## Validation and pending external setup

Run `npm run test:real` and `npm run typecheck`. Identity tests use signed synthetic JWTs and a fixture user-info response; they do not prove Google or passkey login in a real tenant. Live sign-in, callback, email verification, refresh-token renewal and device passkey enrollment must be tested after tenant setup. The current checkout contains Android only; no iOS project was present, so iOS native configuration is not delivered.
