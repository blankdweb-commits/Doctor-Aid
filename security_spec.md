# Security Specification & Threat Model

## Data Invariants
1. **Owner-Bound Requests**: Every document in `/accessRequests/{requestId}` has `requestId == data.uid == request.auth.uid` and `data.email == request.auth.token.email` with `email_verified == true`.
2. **Mandatory Pending Start**: Users can only create requests with `status == "pending"` and cannot set `reviewedBy`.
3. **Admin-Only Approval**: Only the verified admin (`blankdweb@gmail.com` with `email_verified == true` or a document in `/admins/{uid}`) may transition `status` to `"approved"` or `"rejected"` or list all users' requests.
4. **PII Isolation**: Only the owning user and the verified admin can read `/accessRequests/{requestId}` or fetch the associated media files.
5. **Server Timestamps & Strict Keys**: `createdAt` and `updatedAt` must equal `request.time`; `hasAll` + `hasOnly` + `affectedKeys().hasOnly()` block shadow fields.

## The "Dirty Dozen" Payloads (All Must Fail with PERMISSION_DENIED)
1. Unauthenticated read or create on `/accessRequests/{uid}`.
2. Unverified email (`email_verified: false`) even if `email == "blankdweb@gmail.com"`.
3. Creating `/accessRequests/{otherUid}` with another user's UID.
4. Self-approving on create (`status: "approved"`).
5. Injecting a ghost field (`isAdmin: true` or `extra: "x"`) on create or update.
6. Non-admin updating their own `status` from `"pending"` to `"approved"`.
7. Non-admin reading (`get` or `list`) another user's `/accessRequests/{otherUid}`.
8. Non-admin creating or modifying `/admins/{uid}`.
9. Spoofing `createdAt` or `updatedAt` with a client timestamp instead of `request.time`.
10. Oversized `name` (>100 chars), `info` (>500 chars), or invalid `photoUrl`/`recordingUrl` path.
11. Mutating immutable `uid`, `email`, or `createdAt` on update.
12. Non-admin deleting an access request or updating an already `"approved"` request.
