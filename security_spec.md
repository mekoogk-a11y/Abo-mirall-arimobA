# ABU MIRAL AUTO — Security Specification & Invariants

## 1. Data Invariants
1. **PII Isolation**: Customer `users/{userId}` documents (phone, email, city) can ONLY be read or written by the owning authenticated user (`request.auth.uid == userId`) or a verified Admin.
2. **No Self-Assigned Admin Roles**: Users cannot write to `admins/{uid}` or assign themselves `role: 'admin'` on their own user profile. Admin status is determined solely by `exists(/databases/$(database)/documents/admins/$(request.auth.uid))` or verified bootstrapped owner email (`amarawadebid87@gmail.com` / `mekoogk@gmail.com`) with `request.auth.token.email_verified == true`.
3. **Catalog Integrity**: Only verified Admins can create, update, or delete `parts`, `tucsonModels`, and `siteSettings`.
4. **No Auto-Approved Trade-Ins or Imports**: Customers creating `tradeInRequests` MUST start at `status == 'pending_review'` and customers creating `importRequests` MUST start at `status == 'pending'` and `orders` at `status == 'pending'`. Only Admins can transition to quoted/approved/shipped/completed states.
5. **Owner-Scoped Queries**: Every `list` rule on PII/user-owned collections (`importRequests`, `tradeInRequests`, `orders`, `quotes`, `notifications`) strictly verifies `resource.data.userId == request.auth.uid || isAdmin()`.
6. **Temporal & ID Integrity**: All `createdAt` and `updatedAt` timestamps must match `request.time`, all document IDs match `^[a-zA-Z0-9_\-]+$`, and `createdAt`/`userId` are immutable on update.

## 2. The "Dirty Dozen" Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read of `/users/user_1`.
2. Authenticated User A attempting to read User B's `/users/user_2` profile.
3. Authenticated User A attempting to write `/users/user_1` with a ghost field `isAdmin: true` or `role: "admin"`.
4. Authenticated User A attempting to create `/admins/user_1` to escalate privileges.
5. Non-admin customer attempting to create a part in `/parts/part_99` with fake price.
6. Non-admin customer attempting to list all `/orders` without `where('userId', '==', uid)`.
7. Customer creating `/tradeInRequests/tr_1` directly with `status: "accepted"` (bypassing admin review).
8. Customer updating `/tradeInRequests/tr_1` to change `offeredCreditUsd` or `status: "completed"`.
9. Customer creating `/importRequests/imp_1` with `userId: "other_user_uid"` (identity spoofing).
10. Admin email string in token with `email_verified: false` attempting admin write (email spoofing).
11. Injecting oversized 2KB document ID `/parts/aaaa...` (ID poisoning).
12. Creating `/orders/ord_1` with a forged client timestamp (`createdAt` != `request.time`) or unknown ghost key `discountOverride: 999`.
