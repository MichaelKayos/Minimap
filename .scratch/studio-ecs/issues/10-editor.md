---
stage: verify
---

# 10: Regelgraph visuell bearbeiten

**What to build:** Ein Graph zeigt typisierte Anschlüsse und Ergebniswege. Nutzer können Bausteine verbinden, trennen, ergänzen, entfernen und als wiederverwendbare Gruppe speichern.

**Type:** task

**Plan:** [Entscheidungen D1, D3, D10](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Blocked by:** 08, 09, 36

**Status:** ready-for-agent

## Umsetzungsschnitt

Vue-Flow und vorhandene Canvas-Bedienung wiederverwenden. Der Prüffall verbindet Titel, Verweis und Status, gruppiert die Auswahl und öffnet sie nach dem Speichern erneut. Nur deklarative Bausteine zulassen. Fachliche Gleichheit ignoriert Position und Zoom.

## Abnahmekriterien

- [x] Eine neue Prüfung entsteht aus Titel, Zielverweis und Status ohne Code. Unverträgliche Typen und unbeschränkte Zyklen zeigen vor dem Start den konkreten Fehler.
  - Prüfung: standard · Die ungültige Kante bleibt mit Fehler am Anschluss markiert · studio
  - Beleg: test · ecs-graph.test.ts prüft Typfehler und Rückkanten. Die Simulation startet nur mit vollständigem Pfad. · be7dac10f
- [x] Tastatur und Listenansicht erreichen dieselben Bearbeitungen. Ein verschobener Knoten ändert keine fachliche Revision.
  - Prüfung: standard · Der Tastaturweg führt zu derselben gespeicherten Gruppe · studio
  - Beleg: test · RuleEditor.test.ts bearbeitet die Liste, trennt und verbindet und öffnet die gesicherte Gruppe. Positionen liegen außerhalb des fachlichen Graphen. · be7dac10f
- [x] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Studio-Test mit eigenem Prüfauftrag, ungültiger Kante, Gruppierung, Rücknahme und erneutem Öffnen · studio
  - Beleg: test · RuleEditor.test.ts und RuleVariants.test.ts decken Einfügen, Rücknahme, Gruppenauswahl und Wiedereinfügen ab. Die Prüfung umfasst lineare Ketten. · be7dac10f

## Comments

21.12.2026 · [CI auf be7dac10f bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50858105796), einschließlich Linux-E2E, Coverage und fallow. [Prüfprotokoll mit Nachläufen](../../studio-ecs/research/umsetzung-292.md). Lokaler Gesamtcheck auf 3bd48d156 mit „EnvironmentView.worktree-diff.test.ts · Test timed out in 5000ms“, einzeln 14/14 bestanden. Windows-E2E auf 0e508a790 mit „ticket-weiterschieben · locator.click: Timeout 30000ms exceeded“, Datei erneut 3/3 bestanden. Keine Zeitgrenze geändert. Im ersten CI-Lauf meldete studio-vergleich.e2e.mjs „Expected: focused, Received: inactive“. Die Wiederholung der betroffenen CI-Gruppen auf demselben Commit bestand. Die persönliche Abnahme bleibt offen.

21.12.2026 · 3581faa04 und 909d15093 · Der Editor unterstützt lineare Prüfketten per Graph und Liste. Gruppen sind im Projekt speicherbar. Freie Testgraphen haben keine produktiven Wirkungen.

21.12.2026 · Übergabe an den Autopilot. Schema aus 36, vorhandene Canvas-Bedienung.
