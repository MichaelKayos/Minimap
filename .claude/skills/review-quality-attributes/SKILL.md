---
name: review-quality-attributes
description: Independent read-only review of a plan or change against its quality requirements (ISO/IEC 25010), with a threat look at security, plus performance, reliability, data safety, accessibility and maintainability. Use before an architecture gate, before release, for a security fix, or when asked for a security or performance review ("Sicherheitsreview", "Performance prüfen", "Qualitätsanforderungen", "NFR").
---

# Review quality attributes

`integration-review` asks whether the parts work together, `code-review` whether the code is right. This review asks whether the change is safe, fast and robust enough for its stated limits.

## Contract

| | |
|---|---|
| Trigger | Gate G5, G9 or G10; a security fix; a change to rights, stored data, processes or foreign input |
| Preconditions | A plan, or a commit range that builds |
| Required input | Path of the plan or commit range, mode `plan` or `aenderung` |
| Optional input | Quality requirements (IDs), measurements, earlier findings |
| Tools | Code search, `git diff`, read-only commands, existing measurements |
| Allowed | Read and measure. Not: edit, publish an exploitable detail, attack foreign systems |
| Output | A verdict per attribute that applies, findings P0 to P2 with evidence |
| Artifacts | None in the repository; the caller records the result |
| Quality | Each finding has file:line or a measurement and a failure scenario; attributes that do not apply are named |
| Stop | A vulnerability in a published version: stop the report, tell the user privately, continue with `analyze-incident` |
| On failure | Something cannot be measured here: say so, never estimate it as passed |
| Verification | Reproduce or trace every P0 from input to effect |
| Next | Back to the build with P0 or P1, otherwise the gate |

The author of a change does not run this on it: use a fresh read-only subagent.

## Look at

| Attribute | In Minimap |
|---|---|
| Security | Which foreign input arrives (files, transcripts, web pages, agent output, extensions), where does it reach a path, process, HTML or IPC call? Rights checked in the main process, not only in the UI? Secrets in logs, exports, tickets? New dependencies |
| Reliability | Interrupted write, two windows, two processes on one session, restart in the middle, missing Git or network. Unknown outcome stays unknown |
| Data safety | Migration, way back, newer file versions, files changed outside the app |
| Performance | Many sessions, large transcripts and folders; work at rest; entry budget (`npm run budget`) |
| Interaction capability | Keyboard, status as a word, contrast, narrow panes, both languages |
| Compatibility and flexibility | Windows, macOS, Linux; several providers; restraint toward foreign configuration (ADR 0028, 0035) |
| Maintainability | Layer rules, `npm run quality:change`, tests at the lowest layer |

In mode `plan` ask whether the design has an answer and a limit for each that applies; in mode `aenderung` whether the code and its tests show it.

## Report

One line per attribute: `erfüllt`, `nicht erfüllt`, `nicht geprüft` or `trifft nicht zu`, with evidence. Then the findings as in `review-plan`.

Done when: every row above has one of the four words and no `erfüllt` lacks evidence.
