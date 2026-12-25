# Befunde: Rahmen 1 (oberflaechen-architektur/03, 04, 07, 16, 17, 73, 74, 75)

Geprüft und gegengeprüft am 25. Dezember 2026 von der Rahmen-Sitzung auf `18e676a9f`, Branch `pr-357/stand`; hier abgelegt von der Review-Sitzung. V1 und V4 hat die Review-Sitzung selbst nachgesehen, die übrigen sind übernommen. Kein P0.

**Nachprüfung durch die Review-Sitzung:** V1, B1 und B2 sind behoben mit `9c4ade255`. Die Listen haben genau 369 Zeilen; eine neue und eine gestrichene Zeile machen den Test rot. V4 ist behoben mit `b620a65c8`: Beide Wege in den Composer sind durch Tests gesichert, neue Befunde gibt es nicht.

| Kennung | Stufe | Ticket | Stelle | Befund | Behebung |
| --- | --- | --- | --- | --- | --- |
| V1 | **P1** | 17 | tests/lint/rahmen-liste.test.ts:29, :66-67 | `START = 381`, die Listen haben aber 352 Zeilen (nachgezählt auf `d1e1bb08a`). Ein neuer Import samt neuer Zeile bleibt grün; Kriterium 4 verlangt, dass die Liste nur schrumpft. Hält das Paket. | offen |
| V2 | P2 | 17 | docs/architecture.md:470, :522 | Der dritte fallow-Lauf fehlt in der Beschreibung. | offen |
| V3 | P2 | 16 | Liste der Importe, `right-sidebar` nach `session-panes` | Kam beim Merge zusätzlich zu `terminals` dazu; ein Vermerk fehlt. | offen |
| V4 | P2 | 07 | src/renderer/src/composables/use-native-references.ts:19, :42 | Ein Bereich importiert neu den Store `drag` des Rahmens. A17 will schrumpfende Listen, scharf wird die Sperre erst am Ende von Stufe 1 (Entscheidung 53), darum P2. Das Ticket nennt den Import im Kommentar. | offen |
| V5 | P2 | 17 | Module in `search`, `setup`, `start` | 31 Importe werden nicht geprüft. Laut Rahmen-Sitzung hat der Nutzer entschieden, dass die Module in die Zone kommen (Entscheidung 79). | in Arbeit, Rahmen-Sitzung |
| V6 | P2 | 16 | scripts/quality/app-frame/classes.json:127 | `use-follow-language` steht als „gemeinsam“, der einzige Importeur ist `main.ts`. | offen |
| B1 | P2 | 17 | scripts/lib/check-push.mjs:21 | `rahmen-liste` fehlt in `RULE_TESTS`; `check:push` meldet einen Verstoß also nicht. | offen |
| B2 | P2 | 17 | scripts/quality/quality.mjs:175 | `JSON.parse` ist ungesichert: Exit 1 statt 2. | offen |

**Nicht geprüft:** Verfall der Marken beim Wechsel der Umgebung mitten im Zug, Vergleich mit dem alten Stand, macOS und Windows.
