# What the factory learned

One line per change. Read in the preflight; fill in the last column at the next run. The first run is the target architecture of Minimap (#369, #357, December 2026); its details are in `.scratch/architecture/specs/baubericht.md`.

| Date | What happened | Change | Should show in | Effect |
| --- | --- | --- | --- | --- |
| 2026-12-25 | Push to the main repository refused after setup | Real push in the preflight, transfer package without access | no late change of plan | open |
| 2026-12-25 | Two writers failed on their worktree, about 224,000 tokens without code | Throwaway writer in the preflight | failed writers | open |
| 2026-12-25 | The main session built, merged, decided and wrote this skill; four deliveries lay unread for up to five minutes | The Art-Director neither builds nor merges | merge to verdict | open |
| 2026-12-25 | CI saw no built code for 90 minutes because open findings held the push | The test bench runs with open findings; only the pull request is gated | found where | open |
| 2026-12-25 | 58 type errors and 22 static findings surfaced after the merge | Checks on the merged state | found where | open |
| 2026-12-25 | Two bundles started in two sessions; a list of owners appeared later | Run files with one writer each, owner named with the finding | done twice | open |
| 2026-12-25 | 93 messages in 80 minutes repeated the state | Messages carry only commit and request | messages per package | open |
| 2026-12-25 | The user asked for titles, then for an overview | Titles at the start, computed status page | user had to ask | the page showed packages only; the user missed the whole and a summary |
| 2026-12-25 | A large pull request landed in `main` and collided unnoticed for about 20 minutes | `main` is checked after every package | conflicts per merge | open |
| 2026-12-25 | 15 release checks ran on a commit with a known P0 | Final releases only without P0 and P1 and with green CI | rework | open |
| 2026-12-25 | The first status page said „6 of 9 packages checked“ while 28 of 304 tickets were built | Control room: summary, whole undertaking in tickets, what the user must do, buttons to decide and steer | user had to ask | open |
| 2026-12-25 | Talks with the user held building and merging, because one session did all three | Own build session, own merge department for all pull requests, Art-Director only leads | merge to verdict, idle | open |
| 2026-12-25 | A package was merged minutes before review said „not yet“; three sessions sent deliveries to one busy merger | One merge queue with one owner; fixes in re-check wait for the verdict | rework | open |
