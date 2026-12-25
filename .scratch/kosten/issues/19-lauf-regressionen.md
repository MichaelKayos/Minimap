---
references: ["docs/harness-details.md",".scratch/kosten/issues/12-kennzahlen-je-session.md"]
---

# 19: Kosten- und Laufzeitanstiege bei vergleichbaren Aufträgen erkennen

**What to build:** Vergleiche wiederkehrende Läufe anhand eines ausgewählten Referenzstands über die vorhandenen Kosten- und Laufmetriken.

**Type:** task

**Status:** needs-triage

**Priorität:** P1

## Abnahmekriterien

- [ ] Modell, Zeitraum, Stichprobengröße und Referenz sind sichtbar. Absolute und relative Abweichungen führen zu den verglichenen Zügen.
- [ ] Schätzungen bleiben von gemeldeten Preisen getrennt. Fehlende Messungen und eine Basis von null erzeugen keine irreführenden Prozentwerte.
- [ ] Konfigurierbare Schwellen markieren den Anstieg als Wort. Tests decken Modellwechsel, Ausreißer und überlappende Aufrufe ab.

## Comments
