# Domain Docs

How the engineering skills should consume this repo's domain documentation when exploring the codebase.

## Before exploring, read these

- **`GLOSSARY.md`** at the repo root, or
- **`GLOSSARY-MAP.md`** at the repo root if it exists: it points at one `GLOSSARY.md` per context. Read each one relevant to the topic.
- **`docs/adr/`**: read ADRs that touch the area you're about to work in. In multi-context repos, also check `src/<context>/docs/adr/` for context-scoped decisions.

If any of these files don't exist, **proceed silently**. Don't flag their absence; don't suggest creating them upfront. The `/domain-modeling` skill (reached via `/grill-with-docs` and `/improve-codebase-architecture`) creates them lazily when terms or decisions actually get resolved.

## File structure

Single-context repo (most repos):

```
/
├── GLOSSARY.md
├── docs/adr/
│   ├── 0001-event-sourced-orders.md
│   └── 0002-postgres-for-write-model.md
└── src/
```

Multi-context repo (presence of `GLOSSARY-MAP.md` at the root):

```
/
├── GLOSSARY-MAP.md
├── docs/adr/                          ← system-wide decisions
└── src/
    ├── ordering/
    │   ├── GLOSSARY.md
    │   └── docs/adr/                  ← context-specific decisions
    └── billing/
        ├── GLOSSARY.md
        └── docs/adr/
```

## Use the glossary's vocabulary

When your output names a domain concept (in an issue title, a refactor proposal, a hypothesis, a test name), use the term as defined in `GLOSSARY.md`. Don't drift to synonyms the glossary explicitly avoids.

If the concept you need isn't in the glossary yet, that's a signal: either you're inventing language the project doesn't use (reconsider) or there's a real gap (note it for `/domain-modeling`).

## Flag ADR conflicts

If your output contradicts an existing ADR, surface it explicitly rather than silently overriding:

> _Contradicts ADR-0007 (event-sourced orders), but worth reopening because…_

## ADR numbers

A branch gives its ADR a number in two steps: while the branch is in work it takes the next free number under `docs/adr/`; right before the merge, after bringing in `origin/main`, it checks that the number is still free. If another branch took it, the branch that merges later renumbers its file and every reference to it (links, paths, mentions in code, tickets and docs). `tests/lint/adr-nummern.test.ts` fails on a number shared by two files (beyond the known exceptions) and on a link to an ADR file that no longer exists; it runs in `npm run check:push` and in CI, for docs-only pull requests too. A bare mention ("ADR NNNN") of the old number can't be detected, because the number now belongs to the other ADR: after renumbering, go through `git grep -nE "ADR[ -]<old number>"` in the files your branch changed.

## Fixtures

Was eine zweite Implementierung (etwa ein Rust-Backend mit `cargo test`) lesen soll, liegt unter `fixtures/<Bereich>/` im Wurzelordner, außerhalb von `src/` (testing/22): Aufzeichnungen der CLI, Tabellen mit Fällen und erwartete Werte als JSON, je Bereich ein Ordner (`claude-cli`, `claude-data`, `files`, `platform`, `sessions`, `workflow-changes` und so fort). Erwartete Werte stehen als Daten daneben, bei Aufzeichnungen in `expected/`. Unter `src/**/fixtures` darf nichts liegen; `tests/lint/fixtures-ort.test.ts` prüft das.
