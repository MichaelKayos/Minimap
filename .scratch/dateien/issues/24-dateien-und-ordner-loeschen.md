# 24: Dateien und Ordner im Explorer löschen

**What to build:** Im Explorer lassen sich Dateien und Ordner löschen, einzeln oder als Mehrfachauswahl, über das Kontextmenü „Löschen…“ oder die Entf-Taste. Gelöscht wird in den Papierkorb des Systems, nach einer Bestätigung, die offene Dateien, ungespeicherte Änderungen und heikle Ordner (`.git`, `.minimap`) eigens nennt. Heute bietet das Kontextmenü (`src/main/explorer/context-menu.ts`) nur Einfügen, Daneben öffnen, Mit Standard-App öffnen, Im Ordner zeigen und Pfad kopieren; Mehrfachauswahl gibt es noch nicht.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Im Baum lassen sich mehrere Einträge auswählen: Strg-Klick (macOS: Cmd-Klick) schaltet einzelne um, Umschalt-Klick wählt einen Bereich, Umschalt+Pfeiltasten erweitern per Tastatur. Ein einfacher Klick und Öffnen verhalten sich wie bisher.
- [ ] Das Kontextmenü eines Eintrags hat „Löschen…“; ist der Eintrag Teil der Auswahl, gilt es für die ganze Auswahl, sonst nur für ihn. Entf (macOS: Cmd+Rücktaste) löscht die Auswahl, wenn der Baum den Fokus hat; in Eingabefeldern und Editor nicht.
- [ ] Eine Bestätigung nennt, was gelöscht wird (bei vielen Einträgen die ersten und die Anzahl), und dass es in den Papierkorb geht. Esc oder Abbrechen löscht nichts. Liegen ausgewählte Einträge in einem ebenfalls ausgewählten Ordner, zählen nur die Ordner.
- [ ] Gelöscht wird mit `shell.trashItem`. Scheitert das, weil kein Papierkorb verfügbar ist, fragt eine zweite Bestätigung ausdrücklich nach endgültigem Löschen; ohne Ja bleibt der Eintrag. Andere Fehler (gesperrt, keine Rechte) zeigen je Eintrag eine Meldung; die übrigen werden trotzdem gelöscht.
- [ ] Sind betroffene Dateien in Minimap offen (auch in einem gelöschten Ordner), nennt die Bestätigung sie, und nach dem Löschen schließen ihre Vorschauen/Reiter. Hat eine ungespeicherte Änderungen, ist der Knopf „Trotzdem löschen“ statt „Löschen“ und die Bestätigung sagt, dass die Änderungen verloren gehen.
- [ ] Der geöffnete Ordner selbst lässt sich nicht löschen (kein Menüpunkt, Entf tut nichts). Ein Verweis (Symlink/Junction) wird nur als Verweis entfernt, nie sein Ziel; nichts außerhalb des geöffneten Ordners wird gelöscht.
- [ ] `.git` und `.minimap` (an der Wurzel des Ordners) lassen sich löschen, aber die Bestätigung zeigt dafür eine eigene, deutliche Warnung, was verloren geht.
- [ ] Der Baum zeigt die Änderung sofort (wie heute bei Änderungen von außen); die Auswahl wird danach geleert, der Fokus geht auf den nächsten Eintrag.
- [ ] Texte auf Deutsch und Englisch; die Bestätigung ist per Tastatur bedienbar und für Screenreader beschriftet.
- [ ] Unit-Tests für das Zusammenfassen der Auswahl, den Schutz von Wurzel und Verweisen und die Fehlerfälle; ein E2E-Fall löscht eine Datei per Kontextmenü und zwei per Mehrfachauswahl und Entf.

## Entscheidungen

- **Art des Löschens (Frage 1):** In den Papierkorb des Systems (`shell.trashItem`), nach kurzer Bestätigung. Ist der Papierkorb nicht verfügbar (etwa auf einem Netzlaufwerk), fragt Minimap eigens nach, bevor es endgültig löscht.
- **Auslöser (Frage 2):** Kontextmenü „Löschen…“ und die Entf-Taste (macOS: Cmd+Rücktaste) auf der Auswahl im Baum. Dazu kommt Mehrfachauswahl im Explorer (Strg/Cmd-Klick, Umschalt-Klick, auch per Tastatur); gelöscht wird dann die ganze Auswahl mit einer Bestätigung. Liegen ausgewählte Einträge in einem ebenfalls ausgewählten Ordner, zählen nur die Ordner.
- **Offene Dateien (Frage 3):** Die Bestätigung nennt betroffene offene Dateien (auch in gelöschten Ordnern). Nach dem Löschen schließen ihre Vorschauen/Reiter. Hat eine davon ungespeicherte Änderungen, braucht es einen eigenen Klick „Trotzdem löschen“; die Änderungen gehen verloren (sie lagen nur im Speicher, der Papierkorb hat sie nicht).
- **Geschützte Einträge (Frage 4):** Der geöffnete Ordner selbst ist nicht löschbar; Verweise nach draußen werden nur als Verweis entfernt. `.git` und `.minimap` sind löschbar, aber mit einer zusätzlichen Warnung in der Bestätigung.

## Comments

- Abstimmen mit session-templates/08 (Branch `claude/session-templates-79dba4`, PR #22): fügt „Neue Session mit Datei…“ ins selbe Kontextmenü (`src/main/explorer/context-menu.ts`) ein. Mit Mehrfachauswahl muss 08 festlegen, was der Punkt bei mehreren ausgewählten Dateien tut.
