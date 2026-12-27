---
stage: verify
---

# 59: Import-Plan aus fremden Anforderungen

**What to build:** Eine reine Funktion liest Markdown-Dateien mit Frontmatter und eine Zuordnung (Typ → Epic, Feature, Ticket oder nichts; Status → Triage-Status) und rechnet daraus den Import-Plan mit Epics, Features, Tickets und Zählern, ohne zu schreiben ([Spec](../specs/anforderungen-importieren.md), Entscheidungen 2 bis 7 und 10).

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Die Funktion liefert je gefundenem Typ und je gefundenem Ticket-Status die Anzahl, mit der Vorbelegung aus Entscheidung 3 und 4.
  - Prüfung: standard · Zähler und Vorbelegung stimmen für die Fixture · manual
  - Beleg: test · tests/unit/shared/workflow/import/survey.test.ts, fixture.test.ts grün · ff7d7d2fc
- [x] Der Elternteil wird über `[[Name]]`, `[[Name|Text]]` und einfachen Text aufgelöst, unabhängig vom Ordner der Datei.
  - Prüfung: standard · Unit-Test je Form · manual
  - Beleg: test · tests/unit/shared/workflow/import/links.test.ts, plan.test.ts grün · ff7d7d2fc
- [x] Ein Ticket unter einem Ticket landet im Feature des obersten Ticket-Vorfahren mit Verweis „Teil von #NN“; ein Feature unter Feature oder Ticket im nächsten Epic darüber.
  - Prüfung: standard · Unit-Test mit vierter Stufe · manual
  - Beleg: test · plan.test.ts (vierte Stufe, Feature unter Ticket), fixture.test.ts grün · ff7d7d2fc
- [x] Tickets ohne Feature kommen ins Feature „Ohne Feature“; nicht gefundene Elternteile und doppelte Namen stehen als eigene Zähler mit Dateiliste im Plan, nichts fällt still weg.
  - Prüfung: standard · Summe aller Zähler gleich Zahl der Dateien · manual
  - Beleg: test · fixture.test.ts und plan.property.test.ts: Summe der Zähler = Zahl der Dateien · ff7d7d2fc
- [x] Tickets sind je Feature nach `order` nummeriert, sonst nach Titel; Ordnernamen und Epic-IDs kollidieren nicht mit vorhandenen, gleiche Epics werden wiederverwendet; schon importierte Quelldateien (`imported_from`) werden übersprungen.
  - Prüfung: standard · Unit-Test mit vorhandenem Basisordner · manual
  - Beleg: test · plan.test.ts, existing.test.ts, import-existing.test.ts grün · ff7d7d2fc
- [x] Ungültige Frontmatter wird mit Valibot gelesen und fällt auf Vorgaben zurück; der Plan ist ein Ergebnis mit `reason` aus einer geschlossenen Menge, nie eine Ausnahme.
  - Prüfung: standard · Property-Test mit zufälliger Frontmatter · manual
  - Beleg: test · plan.property.test.ts (zufällige Frontmatter), mapping.test.ts grün · ff7d7d2fc
- [x] Eine erfundene Fixture unter `fixtures/workflow-board/import/` hat die Form echter Quellen (mehrere Typen je Stufe, Typen ohne Ziel, Dateien ohne Typ, vierte Stufe, verwaiste und doppelte Namen, leerer Status) und enthält keine Kundendaten.
  - Prüfung: review · Inhalt der Fixture gelesen · manual
  - Beleg: manuell · fixtures/workflow-board/import/ gelesen: erfundene Stadtbibliothek, keine echten Namen; Standards-Review ohne Fund
- [x] Der Plan für 700 Dateien steht unter einer Sekunde.
  - Prüfung: standard · Test mit erzeugten Dateien · manual
  - Beleg: test · plan.load.test.ts: 700 Dateien unter 1 s; Probelauf mit echtem Vault (683 Dateien) 0,8 s · ff7d7d2fc

## Comments

- 18.12.2026: gebaut in Welle 1 (1ae62a160, 8d8b65785, e8d7b8179), Prüfung am Ende. `counts` zählt Dateien je Ausgang, nicht geplante Objekte.

- 19.12.2026: gebaut in Welle 1, Review-Funde behoben (Worker für Übersicht und Plan, invalid-frontmatter, source_id). Prüfung: `npm run check:fast` (nur bekannte Last-Flakes und EPERM in extension-trust), `npm run quality:change` Exit 0, CI grün in PR #122 (Lauf 50436480510, ff7d7d2fc). Von Hand prüfen: Import eines echten Vaults im Dialog, Teil-Import und erneuter Import.
