---
name: analyze-incident
description: Handles a production defect from the first report to the root cause - effect and severity, containment, reproduction, cause, the choice between fix, withdrawal and regular ticket, and afterwards the follow-ups that keep it from returning. Use for a critical bug in a published version, a vulnerability, data loss, or for a root cause analysis ("Produktionsfehler", "Hotfix", "Incident", "Ursachenanalyse", "Postmortem").
---

# Analyze an incident

Limit the harm first, then understand, then fix. The cause is a condition in product or process, never a person.

## Contract

| | |
|---|---|
| Trigger | A defect that harms users of a published version |
| Preconditions | A report with at least symptom and version |
| Required input | Report, issue or bug ticket; mode `analyse` or `nachbereitung` |
| Optional input | Logs, steps, affected systems |
| Tools | Code search, Git, tests, `live-check`; `mattpocock-skills:diagnosing-bugs` when installed |
| Allowed | Create and extend the bug ticket; probes in a throwaway worktree and test folder. Not: fix it here, touch the user's sessions or data, publish details of a vulnerability |
| Output | Severity, effect, containment, cause with proof, recommendation beheben, zurueckziehen or normal |
| Artifacts | The `bug` ticket; follow-up tickets with `needs-triage` |
| Quality | The cause explains every symptom, and removing it removes the symptom |
| Stop | An unpublished vulnerability: no ticket, commit or issue that others can read. Use a file Git ignores (`docs/research/`, check with `git check-ignore`) in place of the ticket, report to the user, who names the private channel |
| On failure | Not reproducible: write down what was tried and what would be needed; do not guess a cause |
| Verification | A failing test or a repeatable step list, before the fix |
| Next | `implement-ticket` on `beheben`, withdrawal by a person, or `intake-work` |

## Mode analyse

1. **Effect:** who, which version and system, what is lost, since when, is there a way around? Severity: critical (data, security, does not start), high (main path broken), otherwise regular.
2. **Containment:** what users can do now, whether the release should be withdrawn. Propose it before searching for the cause.
3. **Reproduce:** the smallest steps on the published version, then as a failing test.
4. **Cause:** follow it to the change that brought it in (`git log -S`, `git bisect`) and ask why no gate caught it.
5. **Recommend:** `beheben` with the smallest safe fix, `zurueckziehen`, or `normal`, with the risk of each.

Done when: the ticket (or the ignored file that stands in for it) holds effect, steps, cause (or "unbekannt" with what was tried) and the recommendation.

## Mode nachbereitung

After the fix or withdrawal, within the same run: catch up on every gate the hotfix skipped and record it; search for the same pattern elsewhere; name the check that would have caught it at the lowest layer. At most three follow-ups, each a ticket with a checkable criterion.

Done when: skipped gates are caught up or have a ticket, and the cause can no longer pass unnoticed.
