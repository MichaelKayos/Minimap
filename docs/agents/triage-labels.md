# Triage Labels

The skills speak in terms of five canonical triage roles. This file maps those roles to the actual label strings used in this repo's issue tracker.

| Label in mattpocock/skills | Label in our tracker | Meaning                                  |
| -------------------------- | -------------------- | ---------------------------------------- |
| `needs-triage`             | `needs-triage`       | Maintainer needs to evaluate this issue  |
| `needs-info`               | `needs-info`         | Waiting on reporter for more information |
| `ready-for-agent`          | `ready-for-agent`    | Fully specified, ready for an AFK agent  |
| `ready-for-human`          | `ready-for-human`    | Requires human implementation            |
| `wontfix`                  | `wontfix`            | Will not be actioned                     |

Besides the five triage roles, a finished ticket gets `Status: resolved` (see "Closing implementation tickets" in `issue-tracker.md`).

An archived ticket gets `Status: archived`; its previous status line stays in the frontmatter field `archived_from`, so restoring brings it back. Do not work on archived tickets. An archived ticket that was `resolved` no longer blocks others; any other archived ticket still does.

A feature that is no longer pursued is sunset: its `spec.md` gets `Status: sunset` and an optional `Sunset reason:` line. Its open tickets are set to `wontfix` with a note under `## Comments`. Do not start new work in a sunset feature. Reviving it sets `Status: active`.

When a skill mentions a role (e.g. "apply the AFK-ready triage label"), use the corresponding label string from this table.

Edit the "Label in our tracker" column to match whatever vocabulary you actually use.
