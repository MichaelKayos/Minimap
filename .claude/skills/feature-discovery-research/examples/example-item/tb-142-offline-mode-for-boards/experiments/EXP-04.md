---
id: EXP-04
type: experiment
title: Is the snapshot deleted when access is revoked while the device is offline?
status: proposed
assumptions:
  - A-04
assumption_kind: ethical
method: spike
success_criterion: In 10 runs on Android and 10 on iOS, after an admin removes a user from the workspace while the device is offline, the app deletes the snapshot of that workspace on reconnect before any of its boards is shown
iteration: ITER-01
requires_po_review: true
outcome: not-run
evidence:
  - E-001
  - E-013
tags:
  - fictional-example
---

> Proposal — requires product-owner review. Not an approved experiment.

# EXP-04: Is the snapshot deleted when access is revoked while the device is offline?

## Assumptions tested

- A-04 [hypothesis] Cached board data on lost devices does not expose confidential boards — importance high, evidence level some (E-001, E-013): encrypted and deleted at sign-out; deletion after remote revocation [unknown]

## Method

Time-boxed spike with test builds of the released app on one Android and one iOS device. Per run: sign in, open three boards so they are in the snapshot, take the device offline, remove the user from the workspace in the admin console, reconnect, open the app; record whether any board of that workspace is shown and whether the snapshot files still exist.

## Success criterion

- Success: in 10 runs on Android and 10 on iOS, the snapshot of the workspace is deleted on reconnect before any of its boards is shown.
- Failure: any run in which a board of the workspace is shown after reconnecting, or the snapshot files remain. A-04 is then contradicted for remote revocation, and key risks become blocking for a user-visible offline cache until revocation is handled.
- Inconclusive: fewer than 10 runs on a platform, or no test build for iOS.

## Sample

The app at the commit of the iteration that runs it; one Android and one iOS device; a test workspace with an admin account.

## Timeline

Time box of two working days for one engineer; before STORY-01 is released, since its non-functional criterion depends on it.

## Result

Not run yet.

## Ethical check

Not needed: test accounts and test data only.

## Decision impact

- If the criterion is met: A-04 rises to strong; STORY-01's revocation criterion is met as built.
- If it fails: the first slice needs revocation handling before release; the recommendation moves to `reshape` until it is designed.
- If it is inconclusive: rerun with the missing platform before STORY-01 is released.
