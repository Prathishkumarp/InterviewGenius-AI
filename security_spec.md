# Security Specification: InterviewGenius AI

## 1. Data Invariants
1. **User Profile Isolation (`users/{userId}`)**: A user profile document can only be read, created, updated, or deleted by the authenticated owner whose `request.auth.uid == userId`. User listing (`list`) is strictly forbidden to prevent PII enumeration. `uid`, `email`, and `createdAt` are immutable after creation.
2. **Interview Ownership & State Integrity (`interviews/{interviewId}`)**: An interview document must specify `userId == request.auth.uid` on creation, `interviewId == interviewId` (path variable), and valid server timestamps (`startedAt == request.time`, `updatedAt == request.time`). Only the owner may read, list (`resource.data.userId == request.auth.uid`), update, or delete their interviews. Once an interview reaches a terminal state (`status == 'completed'` or `status == 'abandoned'`), further updates are blocked by terminal state locking.
3. **Response Relational Sync (`interviews/{interviewId}/responses/{responseId}`)**: A response cannot exist without an existing parent interview in `/interviews/{interviewId}` owned by `request.auth.uid` (verified via `get()` Master Gate on `get`, `create`, `delete`). `responseId` must match the document path, `interviewId` must match the parent path, and `userId` must match `request.auth.uid`. Responses are immutable once written (`allow update: if false`). List queries enforce `resource.data.userId == request.auth.uid` without `get()` lookups.
4. **Improvement Plan Isolation (`improvementPlans/{userId}`)**: Each user's improvement plan is stored at `/improvementPlans/{userId}` and can only be accessed or modified by `request.auth.uid == userId`. List queries are forbidden.
5. **Bounded Payloads & Strict Schemas**: Every document write validates exact allowed keys (`keys().hasOnly(...)` and `keys().hasAll(...)`), data types, numeric bounds (`0..100` for scores), string `.size()` limits, bounded array sizes, and regex-validated IDs (`^[a-zA-Z0-9_\\-]+$`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Profile Read**: Anonymous request reading `/users/user_abc` -> `PERMISSION_DENIED`.
2. **Cross-User PII Access**: User A (`uid_A`) attempting `get` on `/users/uid_B` -> `PERMISSION_DENIED`.
3. **User Collection Enumeration**: Authenticated user attempting `list` on `/users` -> `PERMISSION_DENIED`.
4. **Identity Spoofing on Interview Create**: User A creating `/interviews/int_1` with `userId: "uid_B"` -> `PERMISSION_DENIED`.
5. **Shadow / Ghost Field Injection**: User A creating `/users/uid_A` with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
6. **Immutable Field Tampering**: User A updating `/users/uid_A` attempting to alter `createdAt` or `email` -> `PERMISSION_DENIED`.
7. **Post-Completion Score Tampering (Terminal State Bypass)**: User A updating `/interviews/int_1` when `status == 'completed'` to raise `overallScore` from `62` to `99` -> `PERMISSION_DENIED`.
8. **Orphaned Response Write (Master Gate Bypass)**: User A writing `/interviews/nonexistent_int/responses/resp_1` -> `PERMISSION_DENIED`.
9. **Cross-Owner Response Injection**: User A writing `/interviews/int_owned_by_B/responses/resp_1` -> `PERMISSION_DENIED`.
10. **Path Variable ID Poisoning**: Creating `/interviews/bad$id..with..slashes` -> `PERMISSION_DENIED`.
11. **Denial-of-Wallet Oversized String**: Submitting a response with a 50,000-character `answer` (> 8000 limit) or 30 `skills` (> 25 limit) -> `PERMISSION_DENIED`.
12. **Client-Delegated List Scraping**: User A querying `/interviews` without `where('userId', '==', 'uid_A')` -> `PERMISSION_DENIED`.
