# VYBEMATE Security Specification (Upgraded)

## 1. Core Data Invariants
1. **Strict 18+ Eligibility & Non-Suspended Access**: Public profiles require `isAdultVerified == true` and `age >= 18 && age <= 100`. New accounts must initialize `accountStatus == 'active'` and `isAiProfile == false`.
2. **No Self-Elevation or Self-Unsuspension**: Only an authorized Admin (`isAdmin()`) may modify `accountStatus` or `suspensionReason` on `/users/{userId}` or update `/reports/{reportId}` status.
3. **Human-Only Profiles**: Users cannot register `isAiProfile == true` on `/users/{userId}`, and all `/aiProfiles/{aiId}` access is blocked by default deny.
4. **Admin Authentication & Credential Isolation**:
   - `adminConfig/status` exposes only `{ setupComplete, adminEmail, updatedAt }`.
   - `adminConfig/credentials` (salted hash) is readable and writable **only** by verified authorized admins (`isAdmin()`).
   - `isAdmin()` requires `request.auth.token.email_verified == true` and verified admin status (`exists(/admins/$(uid))` or verified `admin@vybemate.app` / `aryansingh47991@gmail.com`).
5. **No Impersonation in Moderation or Support**:
   - Admins may read `/matches/{matchId}/messages` strictly for safety moderation, and are **forbidden** from creating messages inside user match threads.
   - In `/supportThreads/{userId}/messages`, non-admin owners can only write `senderRole == 'user'`, while admins can only write `senderRole == 'support'` and `senderName == 'VYBEMATE Support'`.
6. **PII Isolation & Mutual Matching**: Preserved from v1 (`userPrivate/{uid}` owner-only; deterministic `matches/{userA}_{userB}` requiring mutual `likes`).

## 2. Adversarial Payloads Covered
- Underage profile creation (`age: 17`) -> `PERMISSION_DENIED`.
- User elevating themselves to `accountStatus: 'active'` after suspension -> `PERMISSION_DENIED`.
- Non-admin reading `adminConfig/credentials` -> `PERMISSION_DENIED`.
- Any client reading/writing `/aiProfiles/{aiId}` -> `PERMISSION_DENIED`.
- Admin attempting to send a message inside `/matches/{matchId}/messages` impersonating a user -> `PERMISSION_DENIED`.
- Admin attempting to send a support message with `senderRole: 'user'` or `senderName != 'VYBEMATE Support'` -> `PERMISSION_DENIED`.
- Unverified email claim spoofing `admin@vybemate.app` with `email_verified: false` -> `PERMISSION_DENIED`.
