# 15: Überblick kürzer und genauer zugeordnet

**What to build:** `npm run ueberblick -- neu` ist kurz genug zum Lesen, und ein Vorhaben kann einzelne Tickets nennen.

**Type:** task

**Status:** needs-triage

**Blocked by:** 10

**Anforderungen:** A1

Plan: [Überblick behalten](../specs/ueberblick-behalten.md), Abschnitt „Erprobung“

## Abnahmekriterien

- [ ] Merges, die nur Doku, Tickets, CI oder Tests ändern, stehen in `neu` gesammelt in einer Zeile je Epic; `--json` nennt sie einzeln.
- [ ] `Gehört dazu` nimmt ein einzelnes Ticket oder einen Plan. Heute zählt „Der Autopilot übernimmt mehr“ die Tickets von [PR 333](https://github.com/MichaelKayos/Minimap/pull/333) nicht, weil sie im Bereich `workflows` liegen.
- [ ] `entscheidungen` nennt zu jeder Rückfrage zu „Jetzt“ in einem Satz, was zu entscheiden ist.
