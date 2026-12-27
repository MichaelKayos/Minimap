# Triage Labels

The skills speak in terms of five canonical triage roles. This file maps those roles to the actual label strings used in this repo's issue tracker.

| Label in mattpocock/skills | Label in our tracker | Meaning                                  |
| -------------------------- | -------------------- | ---------------------------------------- |
| `needs-triage`             | `needs-triage`       | Maintainer needs to evaluate this issue  |
| `needs-info`               | `needs-info`         | Waiting on reporter for more information |
| `ready-for-agent`          | `ready-for-agent`    | Fully specified, ready for an AFK agent  |
| `ready-for-human`          | `ready-for-human`    | Requires human implementation            |
| `wontfix`                  | `wontfix`            | Will not be actioned                     |

Besides the five triage roles, a finished ticket gets `Status: resolved` (see "Closing implementation tickets" in `issue-tracker.md`). When the board closes a ticket, its previous status line stays in the frontmatter field `resolved_from`, so "Wieder öffnen" (Reopen) brings it back; without it, a reopened ticket becomes `needs-triage`.

An archived ticket gets `Status: archived`; its previous status line stays in the frontmatter field `archived_from`, so restoring brings it back. Do not work on archived tickets. An archived ticket that was `resolved` no longer blocks others; any other archived ticket still does.

A feature that is no longer pursued is sunset: its `spec.md` gets `Status: sunset` and an optional `Sunset reason:` line. Its open tickets are set to `wontfix` with a note under `## Comments`, and each keeps its previous status line in the frontmatter field `sunset_from`. Do not start new work in a sunset feature. Reviving it sets `Status: active`; with the option to restore tickets, every ticket that is still `wontfix` and has `sunset_from` gets that status back, with a note under `## Comments`, and the field is removed.

`needs-triage` and `needs-info` tickets are triaged, not built: a session started from them triages or asks for the missing details, and the board keeps them in the column of their status, whatever `stage` says. A ticket that stands in the review column ("Nachprüfen") gets a review session that checks the commit, criteria and evidence and returns a verdict. The ticket stays in review until the user decides.

When a skill mentions a role (e.g. "apply the AFK-ready triage label"), use the corresponding label string from this table.

Edit the "Label in our tracker" column to match whatever vocabulary you actually use.
