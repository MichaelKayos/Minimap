---
stage: verify
---

# 36: Objekttypen und Eigenschaften ohne Code definieren

**What to build:** Designer beschreiben ein Objekt in eigenen Worten. Im Studio lassen sich benannte Eigenschaften für Text, Zahl, Datum, Status und Verweis anlegen und sortieren.

**Type:** task

**Plan:** [Entscheidungen D1, D2, D3](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Blocked by:** 02, 04, 09

**Status:** ready-for-agent

## Umsetzungsschnitt

Im Typeditor wird jeder Feldbezug durch eine stabile Kennung identifiziert. Text, Zahl, Datum, Status und Verweis bilden die erste geschlossene Typmenge. Kommagetrennte Namen aus dem Prototyp sind keine produktiven IDs. Umbenennung erhält Werte, ein verlustbehafteter Wechsel verlangt einen bestätigten Migrationsweg.

## Abnahmekriterien

- [x] Eine Kundenanfrage erhält Absender, Frist und Status. Doppelte Feldnamen, fehlende Pflichtwerte und unerlaubte Verweise werden am Feld erklärt.
  - Prüfung: standard · Fehler stehen an den betroffenen Feldern · studio
  - Beleg: test · ecs-objects.test.ts prüft Text, Datum, Status, Pflichtwerte und Querverweise. ObjectEditor.test.ts zeigt Fehler direkt bei der Eingabe. · be7dac10f
- [x] Eine Umbenennung behält die Feldkennung. Bei inkompatiblen Änderungen zeigt die Vorschau betroffene Einträge und verlangt eine Entscheidung zur Migration.
  - Prüfung: standard · Nach Umbenennung bleiben vorhandene Werte lesbar · studio
  - Beleg: test · ecs-objects.test.ts prüft den Werterhalt nach Umbenennen und die notwendige Zustimmung zum Verwerfen betroffener Werte. · be7dac10f
- [x] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Studio-Test mit zwei Objekttypen, einem Querverweis und bestehender Instanz vor der Feldänderung · studio
  - Beleg: test · Die Tests verbinden zwei Typen und prüfen bestehende Einträge vor der Änderung. In der Testumgebung einen Typ und eine Instanz gespeichert. · be7dac10f

## Comments

21.12.2026 · [CI auf be7dac10f bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50858105796), einschließlich Linux-E2E, Coverage und fallow. [Prüfprotokoll mit Nachläufen](../../studio-ecs/research/umsetzung-292.md). Lokaler Gesamtcheck auf 3bd48d156 mit „EnvironmentView.worktree-diff.test.ts · Test timed out in 5000ms“, einzeln 14/14 bestanden. Windows-E2E auf 0e508a790 mit „ticket-weiterschieben · locator.click: Timeout 30000ms exceeded“, Datei erneut 3/3 bestanden. Keine Zeitgrenze geändert. Im ersten CI-Lauf meldete studio-vergleich.e2e.mjs „Expected: focused, Received: inactive“. Die Wiederholung der betroffenen CI-Gruppen auf demselben Commit bestand. Die persönliche Abnahme bleibt offen.

21.12.2026 · 9aad5d37d und 0da893efc · Eigenschaften behalten ihre Kennungen. Prüfung fremder Dokumente, Pflichtwerte und Migrationsvorschau im gemeinsamen Schema.

21.12.2026 · Übergabe an den Autopilot. Geschlossene Feldtypen und Migrationsvorschau.
