# 54: Datei ändert sich außerhalb, während sie offen ist

**What to build:** Sessions ändern Dateien, während sie in der App offen sind. Die Vorschau sieht schon zweimal je Sekunde nach der Datei. Ohne eigene ungespeicherte Änderungen lädt der Editor den neuen Stand still nach. Mit eigenen Änderungen überschreibt die App nichts still, weder den Editor noch die Datei: Ein Hinweis sagt, dass die Datei außerhalb geändert wurde, und lässt wählen. Bezug: [Spezifikation](../spec.md) Abschnitt 8.2.

**Blocked by:** 52 (Textdatei direkt in der Vorschau bearbeiten und speichern)

**Status:** ready-for-agent

- [ ] Ohne `*`: Eine Änderung von außen erscheint wie bisher von selbst; Schreibmarke und Scrollstand bleiben möglichst stehen
- [ ] Mit `*`: Der Editor behält den eigenen Text; ein Hinweis „Die Datei wurde außerhalb geändert.“ bietet „Neu laden“ (eigene Änderungen verwerfen) und „Meine Fassung behalten“
- [ ] Speichern über einen Stand, der sich seit dem Laden außerhalb geändert hat, fragt nach, statt still zu überschreiben
- [ ] Die eigene Speicherung löst keinen Hinweis „außerhalb geändert“ aus
- [ ] Wird die Datei gelöscht oder umbenannt, während sie offen ist: ohne `*` wie bisher „Diese Datei gibt es nicht (mehr).“; mit `*` bleibt der Text im Editor, ein Hinweis nennt das, und Speichern legt die Datei an ihrem Pfad neu an
- [ ] Wird die Datei außerhalb so geändert, dass sie kein bearbeitbarer Text mehr ist (zu groß, kein UTF-8), gehen ungespeicherte Änderungen nicht still verloren
- [ ] Spezifikation (8.2) nennt die Regeln
- [ ] Unit-Tests für die Entscheidung „still nachladen / Hinweis / Rückfrage beim Speichern“; E2E-Test: Datei mit `*` offen, Datei von außen ändern, Hinweis erscheint, beide Wahlen tun das Erwartete
