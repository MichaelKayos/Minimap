# 15: Aufräumen im Verlauf

**What to build:** Die Ausgabe eines gescheiterten Starts wird nur einmal gespeichert, und ein Nachtrag im Verlauf liest die Datei nicht jedes Mal neu.

**Type:** task

**Blocked by:** 07

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Q70.

## Abnahmekriterien

- [ ] Die Ausgabe eines gescheiterten Starts steht an einer Stelle (Fehlstart-Einträge oder Verlauf), die andere verweist darauf.
- [ ] Ein Nachtrag im Verlauf schreibt ohne erneutes Einlesen der ganzen Datei, solange der Stand im Speicher gilt.
- [ ] Unit-Tests.

## Comments
