---
stage: verify
---

# 51: Die entscheidende Zeile im Studio zeigen

**What to build:** Unter Regeln die Originalfassung oder Kopie aus denselben Daten erklären. Für die Bedienung genügen Punktwerte, Schlüssel und der optionale zweite Treffer.

**Type:** task

**Plan:** [Zielarchitektur](../../../docs/adr/0041-deklarative-entscheidungen.md) · [Umsetzungsfolge](../specs/autopilot.md#deklarative-systeme) · [Untersuchung](../research/deklarative-systeme.md)

**Blocked by:** 10, 50

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Die Reihenfolge der Bedingungen, Ergebnisse und der Rückfall entsprechen der aktiven Tabellendefinition. Jede Zeile hat einen textlichen Prüfstatus.
  - Prüfung: critical · Die gewinnende Zeile trägt eine Bezeichnung und spätere Zeilen erscheinen übersprungen · studio
  - Beleg: test · MarkingExplanation.test.ts prüft Zeilenfolge, Treffer und übersprungene Zeilen. Eine inkompatible Fassung erhält keine Erklärung. · 819066e77
- [x] Bei 95 und 64 Punkten mit Schlüssel zeigt die Kopie mit Abstand 32 eine andere Entscheidung als die Vorgabe mit 30. Das Ändern der Probe speichert nichts.
  - Prüfung: critical · Abstand 31 wird mit 32 als mehrdeutig und mit 30 als zugeordnet erklärt · studio
  - Beleg: test · Live-Profil und Komponententest zeigen für 95/64 den Abstand 31. Die Variante mit 32 ist mehrdeutig, die aktive Vorgabe mit 30 ordnet zu. · 819066e77
- [x] Einzelner Treffer, 89,9 Punkte und unzulässige Eingaben sind abgedeckt. Texte stehen auf Deutsch und Englisch zur Verfügung.
  - Prüfung: review · 89,9 ohne zweiten Treffer ergibt einen Vorschlag, leere Eingabe keine Spur · studio
  - Beleg: test · Die Probe für einen einzelnen Treffer ignoriert das verdeckte zweite Feld. Dezimalwerte, leere Eingabe und unzulässige Genauigkeit sind abgedeckt. · 819066e77

## Comments

![Die Kopie erklärt die Mehrdeutigkeit bei einem Abstand von 31](assets/51-entscheidung-erklaeren-1.png)

22.12.2026 · In #292 begonnen. Prüfung am gemeinsamen Stand.

22.12.2026 · [CI für 819066e77 bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50989514474). 24.345 Tests bestanden, 30 übersprungen. Frühere Läufe meldeten TS2379 in RuleVariants.vue, die Komplexität der Vorlage und den deutschen Textanker in model-evidence.ts. Lokal überschritt EnvironmentView.ssr.test.ts die Frist von 5.000 ms. Im Nachlauf bestanden alle 48 Tests der vier betroffenen Dateien. [Nachweise](../research/deklarative-systeme.md#prüfläufe-des-durchstichs).
