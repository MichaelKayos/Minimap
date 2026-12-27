---
stage: verify
---

# 11: Eingebaute Entscheidung über Markierungen ausführen

**What to build:** Die Entscheidung über Kandidaten aus src/shared/studio/reanchor.ts wird als erste eingebaute Definition über das Register ausgeführt. Diagramm und Lauf lesen dieselbe Regel.

**Type:** task

**Plan:** [Entscheidungen D6, D10](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Blocked by:** 08, 10

**Status:** ready-for-agent

## Umsetzungsschnitt

Nur decide in src/shared/studio/reanchor.ts auf die registrierte Standardregel umstellen. Die Prüfung bestätigter Ziele, Kollisionsbehandlung und markerBoxes bleiben an ihrem bisherigen Ort. Die bisherige Entscheidung dient ausschließlich als Testorakel.

## Abnahmekriterien

- [x] Alle bisherigen Fälle einschließlich fehlendem Schlüssel, Mehrdeutigkeit, Bestätigung und Gruppenkollision behalten ihr Ergebnis. Die Anzeige verborgener Ziele bleibt korrekt.
  - Prüfung: critical · Alt- und Neuregel liefern in allen Referenzfällen denselben Zustand · manual
  - Beleg: test · reanchor.test.ts prüft die bisherigen Regeln für Schlüssel, Vorschläge, bestätigte Ziele, Kollisionen und verborgene Elemente. · be7dac10f
- [x] 95 und 65 mit Schlüssel ergibt Zuordnung, 95 und 66 ergibt Mehrdeutigkeit. Änderungen am aktiven Graphen erreichen die echte Studio-Ansicht.
  - Prüfung: critical · Der Grenzfall 65 gegenüber 66 wechselt sichtbar das Ergebnis · manual
  - Beleg: manuell · Die Vergleichstabelle in der Live-App zeigte bei 95 und 65 eine Zuordnung und bei 95 und 66 Mehrdeutigkeit. Die aktive Auswahl stammt aus dem Profil der Umgebung. · be7dac10f
- [x] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Bestehende Tests reanchor.test.ts und anchoring.node.test.ts plus Integrationsfall mit geänderter Fassung · manual
  - Beleg: test · product-model.test.ts prüft die geänderte Auswahl und den Rückweg. Der Abstand stammt aus derselben registrierten Definition wie die Zielentscheidung. · be7dac10f

## Comments

21.12.2026 · [CI auf be7dac10f bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50858105796), einschließlich Linux-E2E, Coverage und fallow. [Prüfprotokoll mit Nachläufen](../../studio-ecs/research/umsetzung-292.md). Lokaler Gesamtcheck auf 3bd48d156 mit „EnvironmentView.worktree-diff.test.ts · Test timed out in 5000ms“, einzeln 14/14 bestanden. Windows-E2E auf 0e508a790 mit „ticket-weiterschieben · locator.click: Timeout 30000ms exceeded“, Datei erneut 3/3 bestanden. Keine Zeitgrenze geändert. Im ersten CI-Lauf meldete studio-vergleich.e2e.mjs „Expected: focused, Received: inactive“. Die Wiederholung der betroffenen CI-Gruppen auf demselben Commit bestand. Die persönliche Abnahme bleibt offen.

21.12.2026 · 0b90690d5 · Das Register liefert die Schwellen für Vorschau und echte Zielentscheidung. Bestätigungen, Gruppenbehandlung und verborgene Ziele verwenden weiter die bisherigen Pfade.

21.12.2026 · Übergabe an den Autopilot. Grenzfälle der bestehenden Produktregel liegen vor.
