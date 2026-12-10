# Security Specification — AI Shorts Studio

## 1. Data Invariants
1. A user can only read or update their own `/users/{userId}` document (PII isolation) unless they are an authenticated verified Admin (`ds979896@gmail.com` or `/admins/{uid}`).
2. Regular users cannot self-assign `role: "admin"` on registration or escalate their own `role` or `credits` on update.
3. A `/projects/{projectId}` document must have `ownerId == request.auth.uid` on create and `ownerId` is strictly immutable on update.
4. Subcollection documents under `/projects/{projectId}/characters/{characterId}` and `/projects/{projectId}/scenes/{sceneId}` enforce the Master Gate: the parent `/projects/{projectId}` document MUST exist and belong to `request.auth.uid` (or caller is Admin).
5. All document IDs (`projectId`, `characterId`, `sceneId`, `logId`, `userId`, `configId`) must match `^[a-zA-Z0-9_\-]+$` and be `<= 128` characters.
6. All `createdAt` and `updatedAt` timestamps must equal `request.time`; `createdAt` is immutable on update.
7. Every string field is bounded by its exact blueprint `maxLength`. Shadow/ghost fields are blocked via `hasOnly()`.
8. `/admin_config/{configId}` and `/admins/{adminId}` are writable strictly by Admins.
9. `allow list` queries strictly enforce `resource.data.ownerId == request.auth.uid || isAdmin()` so no client can scrape other users' projects or logs.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Self-Admin Registration**: `POST /users/{uid}` with `role: "admin"` by non-admin user.
2. **Credit Inflation Update**: `PATCH /users/{uid}` changing `credits` from 100 to 999999 as regular user.
3. **Cross-User PII Read**: `GET /users/{otherUid}` as a non-admin signed-in user.
4. **Shadow Field Injection**: `POST /projects/{id}` containing extra ghost key `isUnlimited: true`.
5. **Owner Spoofing**: `POST /projects/{id}` with `ownerId: "victim_uid"` while signed in as `"attacker_uid"`.
6. **Immutable Field Tampering**: `PATCH /projects/{id}` modifying `ownerId` or `createdAt`.
7. **Orphaned Scene Write**: `POST /projects/nonexistent/scenes/s1` where parent project does not exist.
8. **Cross-Tenant Character Write**: `POST /projects/{victimProjectId}/characters/c1` by attacker.
9. **ID Poisoning**: `POST /projects/../../evil$id` with invalid characters or >128 chars.
10. **Oversized Payload (DoW)**: `POST /projects/{id}` with `rawStory` > 12000 characters.
11. **Backdated Timestamp Spoofing**: `POST /projects/{id}` with client-supplied `createdAt` != `request.time`.
12. **Unverified Admin Email Spoof**: Request with `email == "ds979896@gmail.com"` but `email_verified == false`.
