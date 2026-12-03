# Impulsa Firestore Security Specification

## 1. Data Invariants
1. **Default Deny**: No read or write access is granted unless explicitly matched by a rule.
2. **PII Isolation**: User profile documents containing email and accessibility needs live under `/users/{userId}/private/profile` and are readable/writable only when `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
3. **Owner Integrity**: Every `savedStrategies` document and `feedback` record must bind its owner field (`userId` or `authorUid`) strictly to `request.auth.uid`.
4. **Admin RBAC Isolation**: Shared `/educationalResources/{resourceId}` documents can ONLY be read, listed, created, updated, or deleted by verified administrators (`isAdmin()`, requiring `email_verified == true` and either an existing `/admins/{uid}` record or the bootstrapped verified admin email `juancontrerascepeda@gmail.com`). Regular users cannot view or self-assign admin privileges on `/admins/{adminId}` or read/modify shared resources.
5. **Immutable Creation Fields & Server Timestamps**: `createdAt` and `updatedAt` must equal `request.time`. Owner/creator IDs (`uid`, `userId`, `authorUid`, `createdByUid`) cannot be mutated on update.
6. **Strict Key Allowlists & Boundary Limits**: Every document enforces `keys().hasAll(...)` and `keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update, and `.size()` limits on all strings and bounded arrays.
7. **Path ID Guarding**: Single-document operations validate `{userId}`, `{strategyId}`, `{feedbackId}`, `{adminId}`, and `{resourceId}` via `isValidId()`.
8. **Secure List Queries**: `allow list` on `/educationalResources` evaluates `isBootstrappedAdminEmail() && resource.data.createdByUid == request.auth.uid` with zero `get()` or `exists()` lookups.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated read on profile**: Anonymous GET on `/users/u1/private/profile`.
2. **Cross-user profile read (PII leak)**: Authenticated `u2` reads `/users/u1/private/profile`.
3. **Unverified email write**: Authenticated `u1` with `email_verified: false` writes `/users/u1/private/profile`.
4. **Shadow field injection on profile**: `u1` adds `isAdmin: true` to `/users/u1/private/profile`.
5. **Non-admin self-promotion**: Non-admin user `u2` tries to create `/admins/u2` with `role: 'admin'`.
6. **Admin email spoofing without verification**: User with `email == 'juancontrerascepeda@gmail.com'` and `email_verified: false` tries to create `/educationalResources/r1`.
7. **Non-admin write to educationalResources**: Verified student `u2` tries to create, update, or delete `/educationalResources/r1`.
8. **Non-admin resource scraping**: Anonymous user or non-admin student tries to get or list `/educationalResources`.
9. **Oversized string / DoW attack**: Admin or user sends a 5000-char `titulo` or >12 `tutorialSteps` in `/educationalResources`.
10. **Malformed document ID poisoning**: Targeting `/educationalResources/bad$id!with/slashes`.
11. **Mutating createdByUid/createdAt on update**: Updating `/educationalResources/r1` with a modified `createdByUid` or client-forged `updatedAt`.
12. **Reading another user's feedback**: `u2` attempts to read `/feedback/f1` owned by `u1`.
