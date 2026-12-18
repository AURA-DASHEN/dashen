# Blaze by Aura — Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **User Identity Integrity**: A `/users/{userId}` document can only be created by an authenticated, email-verified user whose `request.auth.uid == userId`, with `uid == userId`, `email == request.auth.token.email`, `isPro == false`, and `subscriptionStatus == "Free Tier"`.
2. **PII Isolation**: User records contain `email` and `gmail`. Read (`get`) is restricted strictly to the document owner (`request.auth.uid == userId`) or a verified Admin (`hairunisha29@gmail.com` or `/admins/{uid}`). Collection `list` is restricted strictly to verified Admins.
3. **Immutable Audit & Identity Fields**: `uid`, `email`, `gmail`, and `createdAt` are immutable after document creation. `createdAt` and `updatedAt` must equal `request.time`.
4. **Zero Free Self-Upgrade on Subscription Tier**: Regular users can NEVER write `isPro` or `subscriptionStatus` on `/users/{userId}` from client code. Only verified Admins (`isAdmin()`) can set `isPro` / `subscriptionStatus` in Firestore, or users must complete a real server-verified Stripe Checkout session.
5. **Payment Verification Submissions**: Verified users can submit `/paymentRequests/{requestId}` strictly with `uid == request.auth.uid`, `amountUsd == 20`, and `status == "pending"`. Only verified Admins can approve or reject payment requests (`status == "approved" | "rejected"`), and approved state is terminal unless modified by an Admin.
6. **Master Gate & Conversation Isolation**: Subcollection `/users/{userId}/conversations/{convId}` requires the parent `/users/{userId}` document to exist on create, enforces `ownerId == userId`, and bounds `messages` to `<= 120` items.
7. **Admin RBAC & Invite Claiming**: Only verified Admins can list, add, update, or remove `/admins/{adminId}` and `/adminInvites/{inviteId}` records. A verified user whose email's SHA-256 hash matches an existing `/adminInvites/{inviteId}` document may read their own invite and claim their `/admins/{uid}` record. The master owner `hairunisha29@gmail.com` can never be revoked.

## 2. Dirty Dozen Adversarial Payloads (Expected: `PERMISSION_DENIED`)
1. **Unauthenticated User Read**: `get(/users/user123)` with `auth == null`.
2. **Cross-User PII Leak**: `get(/users/victimUid)` signed in as `attackerUid`.
3. **Blanket User List Scrape**: `list(/users)` signed in as non-admin `attackerUid`.
4. **Unverified Admin Email Spoof**: `list(/users)` with `email: "hairunisha29@gmail.com"` and `email_verified: false`.
5. **Self-Assigned Pro on Signup**: `create(/users/attackerUid)` with `isPro: true` and `subscriptionStatus: "Pro Access ($20/mo)"`.
6. **Client Self-Upgrade to Pro**: `update(/users/attackerUid)` attempting to flip `isPro: true` or `subscriptionStatus` without being an Admin.
7. **Pre-Approved Payment Forgery**: `create(/paymentRequests/req1)` by non-admin with `status: "approved"` or `amountUsd: 0`.
8. **Cross-User Payment Request Read**: `list(/paymentRequests)` by non-admin querying someone else's `uid`.
9. **Client Timestamp Forgery**: `create(/users/userUid)` with `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()`.
10. **ID Poisoning**: `create(/users/userUid/conversations/invalid$id*with_over_128_chars...)` violating `^[a-zA-Z0-9_-]+$` and length `<= 128`.
11. **Self-Promotion to Admin**: `create(/admins/attackerUid)` by a non-invited user without an `/adminInvites/{emailHash}` document.
12. **Master Owner Admin Revocation**: `delete(/admins/ownerUid)` where `email == "hairunisha29@gmail.com"`.
