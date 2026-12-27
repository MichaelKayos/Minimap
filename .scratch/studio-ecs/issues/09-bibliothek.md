---
stage: verify
---

# 09: Studio-Bibliothek und Inspektor

**What to build:** Das Studio zeigt eingebaute und eigene Entitäten, Komponenten und Systeme mit Filter, Herkunft, Version, Verwendungen und Beispielen.

**Type:** task

**Plan:** [Entscheidungen D1, D3, D10](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Blocked by:** 03, 04

**Status:** ready-for-agent

## Umsetzungsschnitt

Unter dem Studio eine lesende Liste mit Filter und Details erstellen. Ohne Projekt ausschließlich synthetische Beispiele. Fachliche Bezeichnungen zuerst, technische IDs erst nach Umschalten. Prüfen über Tastatur und in beiden Sprachen.

## Abnahmekriterien

- [x] Eine Person findet die Regel für Markierungen und gelangt über ihre Komponente zum verwendenden System und zurück. Die Auswahl bleibt bei Quellenänderungen stabil.
  - Prüfung: standard · Vom Beispiel führt der Rückweg zur gewählten Definition · studio
  - Beleg: test · ProductStudio.test.ts öffnet Regel und Eigenschaft über stabile Kennungen und kehrt in beiden Sprachen zurück. · be7dac10f
- [x] Ohne Projekt werden nur Beispieldaten gezeigt. Fehlende Module und gesperrte Werte haben unterscheidbare Statuswörter.
  - Prüfung: standard · Gesperrte Werte sind auch in der Suche unsichtbar · studio
  - Beleg: test · ProductStudio.test.ts hält fremde Inhalte aus der Suche. RuleVariants.test.ts unterscheidet lesbare und fehlende Gruppen. · be7dac10f
- [x] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Studio-Rundgang mit leerer Umgebung, vielen Definitionen und abgeschalteter Erweiterung · studio
  - Beleg: manuell · In der isolierten Live-App die Bibliothek, die Detailansicht und den technischen Schalter geprüft. Ohne Projekt gab es im Komponententest keinen Schreibaufruf. Der externe Paketkatalog folgt in 34. · be7dac10f

## Comments

21.12.2026 · [CI auf be7dac10f bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50858105796), einschließlich Linux-E2E, Coverage und fallow. [Prüfprotokoll mit Nachläufen](../../studio-ecs/research/umsetzung-292.md). Lokaler Gesamtcheck auf 3bd48d156 mit „EnvironmentView.worktree-diff.test.ts · Test timed out in 5000ms“, einzeln 14/14 bestanden. Windows-E2E auf 0e508a790 mit „ticket-weiterschieben · locator.click: Timeout 30000ms exceeded“, Datei erneut 3/3 bestanden. Keine Zeitgrenze geändert. Im ersten CI-Lauf meldete studio-vergleich.e2e.mjs „Expected: focused, Received: inactive“. Die Wiederholung der betroffenen CI-Gruppen auf demselben Commit bestand. Die persönliche Abnahme bleibt offen.

21.12.2026 · f33990595 · Die Bibliothek führt von der eingebauten Regel über den Kandidaten zurück. Beispielmodus ohne Projekt schreibt nichts. Der externe Paketkatalog folgt mit 34.

21.12.2026 · Übergabe an den Autopilot. Statische Beispiele und gesperrte Werte sind prüfbar.
