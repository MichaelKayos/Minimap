---
stage: verify
---

# 68: M15 · Externe Änderungen in beide Richtungen abgleichen

**What to build:** Gemeinsame Basis, lokale Fassung und Datei bei Import und Export vergleichen.

**Type:** task

**Blocked by:** 67

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Umbenannte und verschobene Einträge anhand der Kennungen zuordnen. Fehlende oder doppelte Kennungen und unbekannte Formate führen zu manueller Prüfung ohne Überschreiben.
- [x] Zwei Konflikte gleichzeitig zeigen. Keine Vorauswahl. Lokale Fassung, Kombination und Dateifassung gleich gewichten. Kombinationsfeld nur nach Auswahl zeigen. Ohne vollständige Entscheidung bleibt Bestätigung gesperrt.
- [x] Abbruch und veraltete Vorschau erhalten beide Fassungen und offene Entwürfe. Bestätigung wirkt nur in gewählter Richtung. Eigener Export erscheint nicht als fremder Import.
- [x] Externe Texte dürfen weder Rechte noch Werkzeugaufrufe oder Bindungen erzeugen. Entfernen eines inzwischen privaten Abschnitts separat und ohne Offenlegung bestätigen.

## Comments

Welle 4 · [Plan und Prüfumfang](../specs/m15-plan.md) · [Produktregel](../spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände) · [D04, D15, D23, D26, D27, D44](../specs/m15-entscheidungen.md) · Dachkriterien 39.44, 39.45

Für die Prüfung betroffene Regressionstests und Ergebnisse im Ticket festhalten. Es gelten die gemeinsamen Prüfschritte im Plan.

17.12.2026 · Vom Nutzer zur Umsetzung freigegeben (implement-feature, Branch `feature/m15-arbeitsstaende`). Ablauf und Wellen: [Lauf](../specs/m15-lauf.md).

18.12.2026 · Gebaut in Welle 10 (fb8921d61 bis b09742ed4, Merge des Feature-Branchs 3b238d33e, Merge 18a8f9c8f), Prüfung am Ende. Kein Schemaschritt (Basis als Prüfsummen in `exchanges`). Zuordnung nur über IDs; Verschieben zwischen Abschnitten und umbenannte Überschriften werden nicht importiert (dokumentiert). Offen: 72 leert Austausch- und Abgleich-Stores im Renderer beim Löschen nicht.

18.12.2026 · Gesamtprüfung: Nacharbeit: 9b19bf99f (gewählte Dateifassung eines abgewählten Abschnitts bleibt in der Datei, P1-1, `exchange-compare.test.ts`; Austausch je Datei nacheinander, S-69), 1266df31d (Format ohne Casts). Alle Kriterien belegt. Offen außerhalb der Kriterien: Minimap bietet beim Fokussieren keine Übernahme an (S-41, Dachkriterium 39.44). Grenzen: eine Abgleichsvorschau ohne Einträge setzt umbenannte Überschriften und Ableitungsblöcke zurück; importierte Einträge erhalten eine neue lokale ID. Von Hand: Austausch-Stores im Renderer nach dem Löschen. Häkchen nach Spec-Review (fünf Teilprüfungen, 718bbb74e..438737fe3), Fallprüfung [S-01–S-80](../specs/m15-pruefung-ergebnis.md) und den Tests der Nacharbeit; geprüft bei 3f24f64d6 auf ausgelastetem Rechner: `quality:change` grün; `npm run check` 17.020 von 17.124 Tests grün, die übrigen einzeln wiederholt grün bis auf 7 Lint-Regeltests, die beim Start von ESLint an ihrer 30-s-Grenze scheitern; E2E einzeln wiederholt grün, nachdem `worktree-im-blick` dem neuen Rückweg folgt (3cf894f3f). Maßgeblich ist der CI-Lauf des Pull-Request-Commits. Die Nacharbeit hat kein unabhängiger Prüfer nachgeprüft.

19.12.2026 · Nacharbeit H zu S-41 (5429559da), teilweise: Beim Fokus des Fensters und beim Öffnen des Markdown-Reiters liest Minimap leise die Vorschau. Hat sich die Datei geändert, bietet die Ansicht „Änderungen übernehmen“ an; der Knopf führt in die Vorschau mit Bestätigung, ohne Bestätigung bleibt der lokale Stand unverändert. Für `manual` und `protected` gibt es kein Angebot. Tests: `WorkContextExchange.test.ts`, `work-context-exchange.node.test.ts`. Offen: Das Angebot gibt es nur, solange der Markdown-Reiter eingehängt ist. Dachkriterium 39.44 bleibt damit unabgehakt. Alle Kriterien dieses Tickets bleiben abgehakt, das Ticket bleibt in der Prüfspalte. Lokal grün: Typprüfung, ESLint und die betroffenen Unit-Tests (Stand f01a09bbf, nach dem Merge von origin/main); einzelne Tests scheiterten unter Last und liefen mit längerem Timeout grün. Maßgeblich ist der CI-Lauf des Pull-Request-Commits.
