# Buri Tabadi Firestore Security Specification

## 1. Data Invariants
1. **Default Deny**: All unmatched paths in Firestore are denied for both read and write (`match /{document=**} { allow read, write: if false; }`).
2. **Singleton Schedule Public Read**: Customers (unauthenticated or authenticated) may `get` only `/storeConfig/schedule` (which contains zero PII). Collection `list` on `/storeConfig` is strictly denied to prevent scraping.
3. **Verified Admin Only Writes**: Only a verified admin (`request.auth != null && request.auth.token.email_verified == true` and either matching the bootstrapped owner email `khiethuuich@gmail.com` or existing in `/admins/{uid}`) may `create` or `update` `/storeConfig/schedule`. Deletion of `/storeConfig/schedule` is denied.
4. **Strict Schema & Size Bounds (Anti-Update-Gap / Anti-Shadow-Field)**:
   - Incoming writes must contain ONLY `['mode', 'closeAtMs', 'batchLabel', 'closedMessage', 'updatedBy', 'updatedAt']` and ALL 6 required keys.
   - `mode` must be one of `'always_open'`, `'timed'`, `'manual_closed'`.
   - `closeAtMs` must be an integer/number `>= 0` (and `> 0` when `mode == 'timed'`).
   - `batchLabel` must be a string with `1 <= size <= 120`.
   - `closedMessage` must be a string with `size <= 500`.
   - `updatedBy` must equal `request.auth.uid`, match `^[a-zA-Z0-9_\-]+$`, and have `size <= 128`.
   - `updatedAt` must equal `request.time` (server timestamp enforced).
5. **Admin Registry Protection**: `/admins/{adminId}` forbids all client writes (`create`, `update`, `delete`) and `list`; only a signed-in verified user may `get` their own `/admins/{uid}` document.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Be Denied)
1. **Unauthenticated Write**: Anonymous client tries to `update` `/storeConfig/schedule` to extend `closeAtMs`.
2. **Non-Admin Authenticated Write**: Regular Google user (`customer@example.com`, `email_verified: true`) tries to `update` `/storeConfig/schedule`.
3. **Email Spoofing (`email_verified: false`)**: Attacker with `email: "khiethuuich@gmail.com"` and `email_verified: false` attempts to write `/storeConfig/schedule`.
4. **Shadow / Ghost Field Injection**: Verified admin sends an extra field `isSuperAdmin: true` in `/storeConfig/schedule`.
5. **Invalid Document ID Poisoning**: Verified admin attempts to write `/storeConfig/other_doc` or a 200-char ID with invalid characters (`../hack`).
6. **Invalid Mode Enum**: Verified admin sends `mode: "unlocked_forever"`.
7. **Timed Mode Without Valid Close Time**: Verified admin sends `mode: "timed"` with `closeAtMs: 0` or negative `-100`.
8. **Value Poisoning (Type Mismatch)**: Verified admin sends `closeAtMs: "tomorrow"` (string instead of number) or `batchLabel: 12345`.
9. **Oversized String Resource Exhaustion**: Verified admin sends `closedMessage` with 501+ characters or `batchLabel` with 121+ characters.
10. **Identity Spoofing (`updatedBy`)**: Verified admin sets `updatedBy: "someone_else_uid"` instead of `request.auth.uid`.
11. **Client Timestamp Tampering**: Verified admin sends a forged client timestamp for `updatedAt` instead of `request.time`.
12. **Self-Assigned Admin Escalation & Collection Scraping**: Regular user attempts `create` on `/admins/{theirUid}` with `{ role: "admin" }` or `list` on `/storeConfig` / `/admins`.
