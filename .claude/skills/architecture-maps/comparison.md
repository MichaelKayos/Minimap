# Comparison map

## Soll

Take the section "Zielarchitektur" of `docs/architecture.md`, and the tables in the same file that say which tool checks which rule. When the section is missing or `drift.mjs` of [target-architecture](../target-architecture/SKILL.md) reports changes, run that skill first.

## Ist

Run these side by side from the checkout:

```bash
node <skill>/measure.mjs                                                    # size, imports, change frequency, files near the limit
npx fallow architecture --boundaries
npx fallow architecture --boundaries --config .fallowrc.main.jsonc
```

Read `eslint-suppressions.json` and `tests/lint/core-glieder-erlaubt.ts` for the granted exceptions. Then collect candidates from the open tickets of the areas `architecture`, `prozesse-und-zusammenbau`, `vertrag-und-ipc`, `oberflaechen-architektur`, `kern-und-ports`, `daten-und-persistenz`, `geteilte-domaene` and `erweiterungen`, and from the last file in `docs/review/`.

**Check every candidate in the code.** Unticked criteria are often built already, and ticked tickets may wait for acceptance. A ticket is the link beside a hotzone; the evidence is the file. Tell the user which tickets turned out stale.

What the tools check and pass is met: say that first. The hotzones are mostly where no tool looks. The import matrix of `measure.mjs` uses coarser zones than fallow, so it shows weight, never violations.

## Hotzones

Give each hotzone one kind, with its own colour, shape and word:

| Kind | Meaning |
| --- | --- |
| **Abweichung** | the code contradicts the target |
| **Fehlt noch** | the target is not reached yet |
| **Druckstelle** | the rule is met, with little room left |

Keep measures apart: a count of commits, of importers and of lines each stands for itself, without a combined score. Many commits are no defect; in a collecting file they show how often parallel work meets.

Aim for eight to twelve. Merge those that share a fix.

## Page

1. The verdict, then "Womit anfangen": three hotzones, ordered by possible harm to users first, then by how much work each unblocks.
2. The layers, each box with its Soll and its Ist, hotzone numbers in the box they belong to.
3. A table: kind, place, Soll with source, Ist with number and file, ticket or "keins".
4. Bars for the most changed files, numbers pointing back to the hotzones.

Complete when each hotzone appears in the picture and the table with the same number, and each has been seen in the code at the named commit.
