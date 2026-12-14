# Security Specification & Payload-First TDD (`security_spec.md`)

## 1. Data Invariants
1. **Strict Owner Isolation (PII & Clinical Notes)**: Every user document (`/users/{userId}`) and subcollection (`/tasks`, `/brainDumps`, `/dailyLogs`, `/shiftPatients`) is readable and writable exclusively by `request.auth.uid == userId` with `request.auth.token.email_verified == true`.
2. **Master Gate Relational Integrity**: Subcollection documents cannot be orphaned or created under another user's path; `ownerId` must equal `userId` and `request.auth.uid`, and parent `/users/{userId}` must exist.
3. **Immutable Ownership & Timestamps**: `uid`, `ownerId`, and `createdAt` are immutable after creation. `createdAt` and `updatedAt` must equal `request.time` (server timestamps).
4. **No Shadow Fields / Size Bounding**: Every entity validates exact `hasAll` / `hasOnly` keys, string `.size()` bounds, integer range bounds, and bounded arrays (`substeps.size() <= 10`, `completedSubsteps.size() <= 10`, `shiftDays.size() <= 7`).
5. **No Patient PII in Shift Slots**: `/shiftPatients` documents enforce short anonymous slot labels (`<= 40` chars) and strictly typed boolean checklists.
6. **Verified Accounts Only**: All write operations mandate `request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-Tenant Read**: User B attempts `get(/users/userA/tasks/task1)` -> `PERMISSION_DENIED`.
2. **Blanket User List**: Any signed-in user attempts `list(/users)` -> `PERMISSION_DENIED`.
3. **Cross-Tenant List**: User B attempts `list(/users/userA/dailyLogs)` -> `PERMISSION_DENIED`.
4. **Owner Spoofing on Create**: User A creates `/users/userA/tasks/t1` with `ownerId: "userB"` -> `PERMISSION_DENIED`.
5. **Shadow / Ghost Field Injection**: User A creates `/users/userA` with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
6. **Unverified Email Spoofing**: User A with `email_verified: false` writes `/users/userA/brainDumps/d1` -> `PERMISSION_DENIED`.
7. **Timestamp Forgery**: User A creates task with `createdAt: Timestamp(2020-01-01)` instead of `request.time` -> `PERMISSION_DENIED`.
8. **Immutable Field Mutation**: User A updates task trying to change `ownerId` or `createdAt` -> `PERMISSION_DENIED`.
9. **ID Poisoning**: User A writes `/users/userA/tasks/invalid..id$$$` -> `PERMISSION_DENIED`.
10. **Denial-of-Wallet String Overflow**: User A writes a 5,000-char task `title` (limit 200) -> `PERMISSION_DENIED`.
11. **Unbounded Array Injection**: User A creates task with 25 `substeps` (limit 10) or non-string array item -> `PERMISSION_DENIED`.
12. **Terminal State / Invalid Enum Poisoning**: User A sets `energyCheckIn: "manic"` or `moodMetrics.energy: 99` -> `PERMISSION_DENIED`.
