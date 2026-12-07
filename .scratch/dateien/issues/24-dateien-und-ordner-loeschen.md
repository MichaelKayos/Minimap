---
stage: verify
---

# 24: Dateien und Ordner im Explorer löschen

**What to build:** Im Explorer lassen sich Dateien und Ordner löschen, einzeln oder als Mehrfachauswahl, über das Kontextmenü „Löschen…“ oder die Entf-Taste. Gelöscht wird in den Papierkorb des Systems, nach einer Bestätigung, die offene Dateien, ungespeicherte Änderungen und heikle Ordner (`.git`, `.minimap`) eigens nennt. Heute bietet das Kontextmenü (`src/main/explorer/context-menu.ts`) nur Einfügen, Daneben öffnen, Mit Standard-App öffnen, Im Ordner zeigen und Pfad kopieren; Mehrfachauswahl gibt es noch nicht.

**Type:** task

**Status:** claimed

## Abnahmekriterien

- [x] Im Baum lassen sich mehrere Einträge auswählen: Strg-Klick (macOS: Cmd-Klick) schaltet einzelne um, Umschalt-Klick wählt einen Bereich, Umschalt+Pfeiltasten erweitern per Tastatur. Ein einfacher Klick und Öffnen verhalten sich wie bisher.
- [x] Das Kontextmenü eines Eintrags hat „Löschen…“; ist der Eintrag Teil der Auswahl, gilt es für die ganze Auswahl, sonst nur für ihn. Entf (macOS: Cmd+Rücktaste) löscht die Auswahl, wenn der Baum den Fokus hat; in Eingabefeldern und Editor nicht.
- [x] Eine Bestätigung nennt, was gelöscht wird (bei vielen Einträgen die ersten und die Anzahl), und dass es in den Papierkorb geht. Esc oder Abbrechen löscht nichts. Liegen ausgewählte Einträge in einem ebenfalls ausgewählten Ordner, zählen nur die Ordner.
- [x] Gelöscht wird mit `shell.trashItem`. Scheitert das, weil kein Papierkorb verfügbar ist, fragt eine zweite Bestätigung ausdrücklich nach endgültigem Löschen; ohne Ja bleibt der Eintrag. Andere Fehler (gesperrt, keine Rechte) zeigen je Eintrag eine Meldung; die übrigen werden trotzdem gelöscht.
- [x] Sind betroffene Dateien in Minimap offen (auch in einem gelöschten Ordner), nennt die Bestätigung sie, und nach dem Löschen schließen ihre Vorschauen/Reiter. Hat eine ungespeicherte Änderungen, ist der Knopf „Trotzdem löschen“ statt „Löschen“ und die Bestätigung sagt, dass die Änderungen verloren gehen.
- [x] Der geöffnete Ordner selbst lässt sich nicht löschen (kein Menüpunkt, Entf tut nichts). Ein Verweis (Symlink/Junction) wird nur als Verweis entfernt, nie sein Ziel; nichts außerhalb des geöffneten Ordners wird gelöscht.
- [x] `.git` und `.minimap` (an der Wurzel des Ordners) lassen sich löschen, aber die Bestätigung zeigt dafür eine eigene, deutliche Warnung, was verloren geht.
- [x] Der Baum zeigt die Änderung sofort (wie heute bei Änderungen von außen); die Auswahl wird danach geleert, der Fokus geht auf den nächsten Eintrag.
- [x] Texte auf Deutsch und Englisch; die Bestätigung ist per Tastatur bedienbar und für Screenreader beschriftet.
- [x] Unit-Tests für das Zusammenfassen der Auswahl, den Schutz von Wurzel und Verweisen und die Fehlerfälle; ein E2E-Fall löscht eine Datei per Kontextmenü und zwei per Mehrfachauswahl und Entf.

## Entscheidungen

- **Art des Löschens (Frage 1):** In den Papierkorb des Systems (`shell.trashItem`), nach kurzer Bestätigung. Ist der Papierkorb nicht verfügbar (etwa auf einem Netzlaufwerk), fragt Minimap eigens nach, bevor es endgültig löscht.
- **Auslöser (Frage 2):** Kontextmenü „Löschen…“ und die Entf-Taste (macOS: Cmd+Rücktaste) auf der Auswahl im Baum. Dazu kommt Mehrfachauswahl im Explorer (Strg/Cmd-Klick, Umschalt-Klick, auch per Tastatur); gelöscht wird dann die ganze Auswahl mit einer Bestätigung. Liegen ausgewählte Einträge in einem ebenfalls ausgewählten Ordner, zählen nur die Ordner.
- **Offene Dateien (Frage 3):** Die Bestätigung nennt betroffene offene Dateien (auch in gelöschten Ordnern). Nach dem Löschen schließen ihre Vorschauen/Reiter. Hat eine davon ungespeicherte Änderungen, braucht es einen eigenen Klick „Trotzdem löschen“; die Änderungen gehen verloren (sie lagen nur im Speicher, der Papierkorb hat sie nicht).
- **Geschützte Einträge (Frage 4):** Der geöffnete Ordner selbst ist nicht löschbar; Verweise nach draußen werden nur als Verweis entfernt. `.git` und `.minimap` sind löschbar, aber mit einer zusätzlichen Warnung in der Bestätigung.

## Comments

- Abstimmen mit session-templates/08 (Branch `claude/session-templates-79dba4`, PR #22): fügt „Neue Session mit Datei…“ ins selbe Kontextmenü (`src/main/explorer/context-menu.ts`) ein. Mit Mehrfachauswahl muss 08 festlegen, was der Punkt bei mehreren ausgewählten Dateien tut.
- Umgesetzt (Branch `claude/explorer-delete-3598d9`): Mehrfachauswahl in `FileExplorer.vue`, Ablauf in `stores/deleting.ts`, Löschen im Hauptprozess in `src/main/explorer/delete.ts`, reine Logik (Zusammenfassen, Fokus, Bereich) in `src/shared/explorer-delete.ts`. Im Kontextmenü kommt nur ein Trenner und „Löschen …“ am Ende dazu; der Menüpunkt schickt den Pfad zurück, was gelöscht wird, entscheidet die Oberfläche (wie „In Session einfügen“). Das sollte sich mit session-templates/08 einfach zusammenführen lassen.
- Abweichung: Die Bestätigung ist die Rückfrage im Fenster (`AskDialog`, wie „Speichern, Verwerfen, Abbrechen“), kein Dialog des Systems: Nur die Oberfläche kennt offene Dateien und ungespeicherte Änderungen, und sie ist im E2E bedienbar. `AskDialog` kann dafür jetzt eine eigene Warnung (`warning`) und einen vorgewählten Knopf (`defaultId`). Bei `.git`/`.minimap`, Ungespeichertem und beim endgültigen Löschen ist „Abbrechen“ vorgewählt.
- „Kein Papierkorb“ wird nicht am Fehlertext erkannt (der ist je System anders und nicht belegt): Fehler, die nach Sperre oder fehlenden Rechten aussehen (EACCES, EPERM, EBUSY, „access is denied“, „locked“ …), gelten als Fehler mit Meldung; jeder andere Fehler von `shell.trashItem` führt zur zweiten Rückfrage „Endgültig löschen“. Ein Irrtum kostet so nur eine Rückfrage, nie Daten. Mehrere Fehler stehen in einem Hinweis, eine Zeile je Eintrag.
- Geprüft: `npm run check` (1453 Tests grün); Unit-Tests `src/shared/explorer-delete.test.ts` und `src/main/explorer/delete.test.ts` (auch mit echten Junctions unter Windows: Ziel bleibt erhalten, beim Papierkorb und beim endgültigen Löschen). Von Hand mit echtem `shell.trashItem` unter Windows: Eine Junction nach außen und ein Ordner mit Junction gehen nur als Verweis in den Papierkorb, das Ziel bleibt. E2E (Windows): neuer Fall „löscht über „Löschen …“ im Menü und eine Mehrfachauswahl mit Entf …“ (Menü, Esc, Fokus danach, Umschalt-Klick, Umschalt+Pfeil, Strg-Klick, Entf, offene Vorschau schließt, „Trotzdem löschen“ bei Ungespeichertem) und die ganze Stufe `fake` (134 Fälle, nach Anpassen der erwarteten Menüeinträge im Fall „Daneben öffnen“ grün).
- Nicht geprüft: macOS (Cmd-Klick, Cmd+Rücktaste) nur über den Code, nicht auf einem Mac; die zweite Rückfrage ohne Papierkorb und die Warnung für `.git`/`.minimap` nur über Unit-Tests der Logik, nicht im E2E. Das E2E legt seine Testdateien wirklich in den Papierkorb.
- Grenze: Eine Canvas mit ungespeicherten Änderungen meldet ihren Zustand nur über ihre eigene Rückfrage, nicht über `isDirty`. Die Bestätigung nennt sie als offene Datei, aber nicht als ungespeichert, und ihre Ansicht schließt ohne Rückfrage.
