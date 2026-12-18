# 121: Budget für Start und Beenden

**Früher:** `architecture/121`

**What to build:** Misst im E2E auf der Fake-Stufe die Zeit bis zum ersten Bild und die Zeit fürs Beenden und hält beides als Leistungsvertrag mit Budget = Median + 50 %, das nur sinken darf.

**Type:** task

**Status:** ready-for-agent

Plan: [12-Factor](../specs/twelve-factor.md), [docs/twelve-factor.md](../../../docs/twelve-factor.md).

## Abnahmekriterien

- [ ] Messung über mindestens zehn Läufe; Zahlen und Rechner unter Comments notiert.
- [ ] Ein Überschreiten lässt die E2E-Stufe scheitern; ein Senken ist eine bewusste Änderung der Zahl.
- [ ] `docs/electron-testing.md` nennt den Vertrag.

## Comments
