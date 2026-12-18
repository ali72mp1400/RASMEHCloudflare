# RASMEH 1.2 — Release gates

This branch is an integration/staging branch. It must not deploy to the production Worker until every gate below is satisfied.

## Verified locally from the 1.2.0 package

- The package contains Worker source, migrations 0001–0004, README, and automated tests.
- `npm test`: 15 tests passed, 0 failed.
- Migration 0004 is additive: it adds password hash fields, sessions, and a separate staff table. It does not drop existing school data.
- The API foundation includes password hashing (PBKDF2-SHA256), hashed session-token storage, login/logout/me endpoints, role checks, and staff endpoints.

## Production blockers

1. The Android v1.1 client still uses the shared API-token configuration and has no personal-login/session integration.
2. The Android client has no real API CRUD or synchronization for students and records; its Cloud card only probes health/bootstrap.
3. Student data is currently stored as one localStorage array. A safe multi-device sync protocol needs stable local IDs, idempotent upserts, revisions, tombstones, retry queue, and conflict handling before any sync is enabled.
4. The Android source includes a one-time legacy cleanup that removes the `students` localStorage key when its marker is absent. This must be reviewed against existing installations before a new APK is distributed.
5. Real Bale/Rubika delivery is not implemented and cannot be called connected without official credentials and an end-to-end delivery test.
6. Android release signing requires the repository's existing signing secrets; secrets must never be copied into source or chat.

## Release policy

- Do not set `REQUIRE_USER_AUTH=true` until the Android client supports user sessions.
- Do not apply production migrations or deploy from this staging branch.
- Do not overwrite or delete the existing Android app's local data during upgrades.
- Keep production D1 data; schema changes must be additive and tested on a disposable database first.
- Release only after Android build, install/upgrade, login, CRUD, multi-device sync, backup/restore, and permission acceptance tests pass.

## Current status

Backend 1.2.0 is a tested staging foundation, not a finished production release. The APK has not been built or signed, and no production Worker or D1 changes are authorized by this document.
