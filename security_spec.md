# Buri Tabadi Firestore Security Specification

## 1. Data Invariants
1. **Default Deny**: All unmatched paths in Firestore are denied for both read and write (`match /{document=**} { allow read, write: if false; }`).
2. **Singleton Public Storefront Config Read**: Customers (unauthenticated or authenticated) may `get` only `/storeConfig/schedule` and `/storeConfig/activeCatalog` (zero PII). Collection `list` on `/storeConfig` is strictly denied.
3. **Verified Admin Only Writes**: Only a verified admin (`request.auth != null && request.auth.token.email_verified == true` and either matching a bootstrapped owner email `myduyenn.0202@gmail.com` / `khiethuuich@gmail.com` or existing in `/admins/{uid}`) may mutate `/storeConfig/*`, `/catalogLibrary/*`, or `/adminVault/*`.
4. **Admin-Only Private Vault PII Isolation (`/adminVault/{itemId}`)**:
   - Contains customer PII (`customerName`, `customerContact`), order details, private notes, and HTTPS bill image/Drive URLs.
   - `get`, `list`, `create`, `update`, and `delete` are **strictly restricted to verified admins (`isVerifiedUser() && isAdmin()`)**.
   - Public users and non-admin signed-in users are denied ALL read and write access.
   - `list` enforces `request.query.limit <= 100`.
   - `imageUrl` and `billDriveUrl` must be empty `""` or strictly start with `https://` (blocking `javascript:` and raw `data:` blobs).
   - `itemId`, `createdBy`, and `createdAt` are immutable after creation; `updatedBy == request.auth.uid` and `updatedAt == request.time`.
5. **Strict Schema & Size Bounds (Anti-Update-Gap / Anti-Shadow-Field)**:
   - Every entity enforces `hasAll` + `hasOnly`, strict `.size()` caps on every string, numeric range checks, and server timestamps (`request.time`).
6. **Admin Registry Protection**: `/admins/{adminId}` forbids all client writes (`create`, `update`, `delete`) and `list`; only a signed-in verified user may `get` their own `/admins/{uid}` document.
7. **Public Community Chat (`/chatMessages/{messageId}`)**:
   - Anyone may `get`, bounded `list` (`request.query.limit <= 100`), and `create` strictly validated plain-text messages using a display nickname (`senderName` 1–40 chars, `text` 1–600 chars, optional reply metadata, `createdAt == request.time`).
   - Non-admins cannot spoof `isAdmin: true`; only verified admins (`isAdmin()`) may set `isAdmin: true`.
   - `update` is strictly denied (messages are immutable); `delete` is strictly restricted to verified admins (`isVerifiedUser() && isAdmin()`).

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Be Denied)
1. **Unauthenticated Write**: Anonymous client tries to `update` `/storeConfig/schedule` or `create`/`get`/`list` `/adminVault/*`.
2. **Non-Admin Authenticated Access**: Regular verified Google user (`customer@example.com`) tries to `get`, `list`, `create`, or `update` `/adminVault/{itemId}` or `/storeConfig/schedule`.
3. **Email Spoofing (`email_verified: false`)**: Attacker with admin email and `email_verified: false` attempts to read or write `/adminVault` or `/storeConfig/schedule`.
4. **Shadow / Ghost Field Injection**: Verified admin sends an extra field `isSuperAdmin: true` in `/storeConfig/schedule` or `/adminVault/{itemId}`.
5. **Invalid Document ID Poisoning**: Verified admin attempts to write `/storeConfig/other_doc` or an invalid path ID (`../hack`, > 128 chars).
6. **Invalid Enum Values**: Verified admin sends invalid `mode` (`unlocked_forever`), invalid `category`, or invalid vault `status`.
7. **Timed Mode Without Valid Close Time**: Verified admin sends `mode: "timed"` with `closeAtMs: 0` or negative `-100`.
8. **Value Poisoning & Unsafe URL Schemes**: Verified admin sends `javascript:alert(1)` or `data:image/png;base64,...` in `imageUrl` / `billDriveUrl`, or wrong types (`closeAtMs: "tomorrow"`).
9. **Oversized String Resource Exhaustion**: Verified admin sends `closedMessage` > 500 chars or `note` > 1500 chars.
10. **Identity Spoofing (`updatedBy` / `createdBy` / `isAdmin`)**: Verified admin sets `updatedBy` or `createdBy` to someone else's UID, or a public chat sender sets `isAdmin: true`.
11. **Client Timestamp Tampering & Immutability Bypass**: Verified admin sends forged `updatedAt != request.time` or tries to mutate immutable `createdAt`/`createdBy`/`itemId`, or anyone attempts to `update` `/chatMessages/{messageId}`.
12. **Self-Assigned Admin Escalation & Collection Scraping**: Regular user attempts `create` on `/admins/{theirUid}`, `list` on `/storeConfig` / `/admins`, unbounded `list` (`limit > 100`) on `/adminVault` or `/chatMessages`, or non-admin `delete` on `/chatMessages/{messageId}`.
