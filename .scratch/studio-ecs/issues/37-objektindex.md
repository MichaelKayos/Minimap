---
stage: verify
---

# 37: Index und Detailseite automatisch erzeugen

**What to build:** Jeder eingebaute, importierte oder selbst angelegte Objekttyp erhält dieselbe Detailseite mit Index der tatsächlich vorhandenen und erlaubten Instanzen.

**Type:** task

**Plan:** [Entscheidungen D1, D2](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Blocked by:** 03, 36

**Status:** ready-for-agent

## Umsetzungsschnitt

Aus den registrierten Schemas jedes Typs dieselbe lesende Index- und Detailansicht erzeugen. Zuordnung nach Typ und Umgebung. Bei Rechteentzug Treffer, Zähler und Verlauf neu berechnen. Sortierung bei gleichem Titel stabil über ID. Neue Typen sind ohne zusätzliche Modulkodierung indexierbar.

## Abnahmekriterien

- [x] Ein leerer Index bietet Anlegen an. Suche, Filter und Sortierung finden einen Eintrag unter 1.000 Objekten. Der Rückweg stellt Auswahl und Position wieder her.
  - Prüfung: standard · Die Suche findet den erwarteten Eintrag und erhält den Filter · studio
  - Beleg: test · ObjectEditor.test.ts prüft leere Listen und die Suche unter 1000 Einträgen mit Rückkehr zum Filter. · be7dac10f
- [x] Detailansicht und Index zeigen dieselbe Revision. Ein Rechtewechsel entfernt die gesperrte Instanz auch aus Suche, Zählung und Verlauf.
  - Prüfung: standard · Nach Widerruf bleibt kein Rückschluss über die Anzahl · studio
  - Beleg: test · BuiltInIndex.test.ts prüft die Originalrevision, die leere Ansicht nach Entzug und verspätete Ergebnisse beim Umgebungswechsel. · be7dac10f
- [x] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Test mit zwei Umgebungen, gleichen Namen, leerem Index und Rechtewechsel während der Anzeige · studio
  - Beleg: manuell · Nach erneutem Öffnen erschien der gespeicherte Testeintrag mit seiner Fassung im Index. Die eingebauten Quellen bleiben lesend. · be7dac10f

## Comments

21.12.2026 · [CI auf be7dac10f bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50858105796), einschließlich Linux-E2E, Coverage und fallow. [Prüfprotokoll mit Nachläufen](../../studio-ecs/research/umsetzung-292.md). Lokaler Gesamtcheck auf 3bd48d156 mit „EnvironmentView.worktree-diff.test.ts · Test timed out in 5000ms“, einzeln 14/14 bestanden. Windows-E2E auf 0e508a790 mit „ticket-weiterschieben · locator.click: Timeout 30000ms exceeded“, Datei erneut 3/3 bestanden. Keine Zeitgrenze geändert. Im ersten CI-Lauf meldete studio-vergleich.e2e.mjs „Expected: focused, Received: inactive“. Die Wiederholung der betroffenen CI-Gruppen auf demselben Commit bestand. Die persönliche Abnahme bleibt offen.

21.12.2026 · 945f90d5e · Der Index filtert aus zugelassenen Instanzen. Test mit 1000 Einträgen und Rechteentzug. Das gemeinsame Schreibrecht über den Operationskatalog gehört zu 38.

21.12.2026 · Übergabe an den Autopilot. Index aus freigegebenen Typen und Daten.
