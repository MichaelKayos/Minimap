---
name: release-readiness
description: Prepares and checks a release decision - scope since the last release, traces, open defects, quality and platform runs, migration and way back, support and monitoring, plus a draft of the release notes; and afterwards checks the built draft. Starts and publishes nothing. Use before a beta or release ("Release vorbereiten", "können wir veröffentlichen", "Release Notes", "Go/No-Go", "Release-Entwurf prüfen").
---

# Check release readiness

You prepare the decision; a person takes it, starts the packages and publishes (`docs/howto/beta-release.md`).

## Contract

| | |
|---|---|
| Trigger | Accepted changes on `main` that should reach users |
| Preconditions | The commit is on `main` |
| Required input | Mode `bereitschaft` with the commit, or `entwurf` with the draft release |
| Optional input | Plans in the release, last release |
| Tools | Git, `gh` read-only, `npm run wertstrom:spur`, the release howto |
| Allowed | Read; write the note draft and the gate row in the plans. Not: start workflows, tag, publish, edit the GitHub draft. The work is already on `main`: edit on a branch of its own from `origin/main` (`start-pr`) and offer the pull request |
| Output | Recommendation freigeben, nacharbeit or verschieben, risks, note draft |
| Artifacts | `## Gates` row G10 in each plan of the release; notes as text for the person |
| Quality | Every point has evidence on exactly this commit; notes name benefits and known limits |
| Stop | A red required check, data loss risk without a way back, an open vulnerability: recommend against it |
| On failure | GitHub does not answer: mark the points `nicht geprüft`; that is not a pass |
| Verification | Download, checksum and provenance of at least one package in mode `entwurf` |
| Next | The person publishes, then `monitor-release` |

## Mode bereitschaft

1. **Scope:** `git log <last tag>..<commit>` and the pull requests in it. Which plans and tickets are in, what is half done, what is hidden?
2. **Proof:** `CI grün` on the commit, the latest nightly run for macOS and Windows, `trace-value` per plan, open `bug` tickets and nightly issues with their effect on users.
3. **Risk:** migrations and way back, changed rights, breaking changes (`docs/breaking-changes.md`), new dependencies, missing signature. For a risky release a fresh `review-quality-attributes` run.
4. **Operation:** how users report errors, who looks when, what counts as an incident, how the release is withdrawn.
5. **Notes:** what is new for users, what is fixed, what is known not to work, in the language and form of the release howto.

Done when: each of the five has `erfüllt`, `nicht erfüllt` or `nicht geprüft` with evidence, and the recommendation follows from them.

## Mode entwurf

Follow "Entwurf prüfen" in `docs/howto/beta-release.md`: packages present, checksums and provenance recomputed, text names missing systems. Ask before downloading. Starting the package on a clean machine is the person's part; say what they should look at.

Done when: every package in the draft is checked or named as not checked.
