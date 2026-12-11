---
id: PB-YYYYMMDD-NN
type: product-baseline
title: Product baseline YYYY-MM-DD
status: draft
run: "[[RUN-YYYYMMDD-NN]]"
inspected_on: YYYY-MM-DD
repository: https://example.com/org/repo
branch: main
commit: unknown
release: unknown
release_basis: tagged-release
previous_baseline: none
prs_considered: []
sources_inspected:
  - README.md
sources_unavailable: []
tags: []
---

# PB-YYYYMMDD-NN Product baseline YYYY-MM-DD

## Repository

- [fact] Repository, branch, commit and latest release as inspected on the date above.
- [fact] Release basis tagged-release: the repository has release tags.
- [fact] Without releases: `release: none`, and the basis is default-branch only with evidence that users get the default branch (for example a deploy on every merge to main), else tagged-release.

## Sources inspected

- [fact] README.md at the commit above.

## Sources unavailable

- [unknown] Source, reason (no access, not found, not authorized).

## Pull requests considered

- [fact] PR reference as in `prs_considered` (`#123 open`, `#118 merged 2026-12-01`), title, capabilities touched.

## Product changes since the previous baseline

- [fact] Capability, previous release status, new release status, basis.

## Capability status

| Capability | Release status | Basis | Evidence |
|---|---|---|---|
| [[CAP-NNNN]] | unverified | Not yet inspected | [[EV-NNNN]] |

## Known limitations

- [fact] ...

## Positioning and value proposition

- [fact] As stated in product documentation; stated positioning, not market reality.

## Audiences and personas

- [hypothesis] [[SEG-NNNN]] ...

## Business model

- [fact] Pricing, licensing and distribution as documented.

## Vision and strategy documents

- [fact] ...
