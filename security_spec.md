# Security Specification for MedVault

## 1. Data Invariants
- A user document must have a `uid` that exactly matches the document ID.
- The `role` must be one of: 'patient', 'doctor', 'lab'.
- The `email` must be valid.
- `createdAt` must be a server timestamp.

## 2. The "Dirty Dozen" Payloads (Rejected)
1. Creating a user with a different `uid` than `auth.uid`.
2. Updating someone else's user document.
3. Changing `role` after creation (Immutability).
4. Changing `createdAt` after creation.
5. Creating a user with an invalid role (e.g., 'admin').
6. Deleting a user document (Users cannot delete themselves in this phase).
7. Reading the entire `users` collection (List without filter).
8. Injecting extra fields (Ghost Fields).
9. Setting `name` string > 256 characters.
10. Setting `email` without verification (If verification is enforced).
11. Spoofing `uid` in the payload but targeting another doc.
12. Attempting to write to a non-existent path.

## 3. Test Runner (Conceptual)
`firestore.rules.test.ts` would verify these scenarios.
