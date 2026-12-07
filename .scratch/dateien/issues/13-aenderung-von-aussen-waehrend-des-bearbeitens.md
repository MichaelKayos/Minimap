# 13: Datei ändert sich außerhalb, während sie offen ist

**Früher:** `session-app/54`

**What to build:** Sessions ändern Dateien, während sie in der App offen sind. Die Vorschau sieht schon zweimal je Sekunde nach der Datei. Ohne eigene ungespeicherte Änderungen lädt der Editor den neuen Stand still nach. Mit eigenen Änderungen überschreibt die App nichts still, weder den Editor noch die Datei: Ein Hinweis sagt, dass die Datei außerhalb geändert wurde, und lässt wählen. Bezug: [Spezifikation](../../sessions/specs/session-app.md) Abschnitt 8.2.

**Blocked by:** 11 (Textdatei direkt in der Vorschau bearbeiten und speichern)

**Status:** resolved

- [x] Ohne `*`: Eine Änderung von außen erscheint wie bisher von selbst; Schreibmarke und Scrollstand bleiben möglichst stehen
- [x] Mit `*`: Der Editor behält den eigenen Text; ein Hinweis „Die Datei wurde außerhalb geändert.“ bietet „Neu laden“ (eigene Änderungen verwerfen) und „Meine Fassung behalten“
- [x] Speichern über einen Stand, der sich seit dem Laden außerhalb geändert hat, fragt nach, statt still zu überschreiben
- [x] Die eigene Speicherung löst keinen Hinweis „außerhalb geändert“ aus
- [x] Wird die Datei gelöscht oder umbenannt, während sie offen ist: ohne `*` wie bisher „Diese Datei gibt es nicht (mehr).“; mit `*` bleibt der Text im Editor, ein Hinweis nennt das, und Speichern legt die Datei an ihrem Pfad neu an
- [x] Wird die Datei außerhalb so geändert, dass sie kein bearbeitbarer Text mehr ist (zu groß, kein UTF-8), gehen ungespeicherte Änderungen nicht still verloren
- [x] Spezifikation (8.2) nennt die Regeln
- [x] Unit-Tests für die Entscheidung „still nachladen / Hinweis / Rückfrage beim Speichern“; E2E-Test: Datei mit `*` offen, Datei von außen ändern, Hinweis erscheint, beide Wahlen tun das Erwartete

- Die Entscheidung liegt in `src/renderer/src/preview/edit-model.ts` (reine Logik, Unit-getestet): still nachladen, Hinweis, Rückfrage beim Speichern. Ob sich die Datei geändert hat, entscheidet der Inhalt (Hash), nicht der Zeitstempel. Ändert sich die Datei außen zu genau dem Text im Editor, gibt es keinen Hinweis.
- „Meine Fassung behalten“ übernimmt den Stand der Datei als bekannt: Das folgende Speichern überschreibt ohne weitere Rückfrage. Ist die Datei zu etwas Unbearbeitbarem geworden, bleibt der Stand unbekannt, und Speichern fragt nach („Überschreiben“).
- Die eigene Speicherung löst keinen Hinweis aus: Das Ergebnis des Speicherns liefert den neuen Hash, und ein Stand, der während des Speicherns eintrifft, wird erst danach bewertet.
- Schreibmarke und Scrollstand bei stillem Nachladen: Die Auswahl wird gemerkt und auf die neue Länge begrenzt wiederhergestellt. Das ist nicht automatisch geprüft; der Scrollstand bleibt, weil das Textfeld im selben Scrollbereich liegt. Das Nachladen setzt den Undo-Verlauf des Textfelds zurück.
- E2E: still nachladen, Hinweis mit beiden Wahlen, Rückfrage beim Speichern (Abbrechen/Überschreiben), kein Hinweis nach eigener Speicherung, Löschen mit `*` und Neuanlegen, zu großer Stand.
- E2E ergänzt (2026-12-04): „behält beim stillen Nachladen Auswahl und Scrollstand“ prüft Auswahl und Scrollstand und die Begrenzung der Auswahl, wenn der Text kürzer wird.
