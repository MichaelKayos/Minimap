# Rückfragen in der Oberfläche statt als Meldung des Systems

Rückfragen, die zu einem Fenster gehören, zeigt die Oberfläche dieses Fensters als Dialog im Stil der App (`modal-dialog`, `simple-dialog`, DESIGN.md „Dialogs“), nicht `dialog.showMessageBox`. So halten es schon die Frage vor dem Schließen mit ungespeicherten Änderungen und die Frage vor dem Beenden einer Session (`StopQuestionDialog`); seit app-rahmen/27 auch die Frage beim Beenden der App, wenn Sessions laufen. Die Meldung des Systems sieht anders aus als die App, lässt sich in den E2E-Tests nur über einen Ersatz der Electron-API beantworten und hält dort, unbeantwortet, das Beenden der App auf.

Der Hauptprozess stellt die Frage über den IPC-Vertrag (ein Ereignis mit Nummer und Texten, eine Antwort mit Nummer) und wartet auf die Antwort (`windowQuestions` in `src/main/page/window-question.ts`). Die Frage endet immer: Schließt, stürzt oder lädt das Fenster neu, gilt sie als abgebrochen. Die Texte kommen aus dem Katalog des Hauptprozesses (`dialogs.*`) mit der Frage mit.

Die Frage beim Beenden der App gehört zu keinem bestimmten Fenster. Sie erscheint im Fenster mit dem Fokus, sonst in einem Umgebungs-Fenster, sonst in einem anderen offenen Fenster, das dafür nach vorn kommt. Gezählt werden nur Sessions in offenen Umgebungs-Fenstern; sind alle zu, etwa unter macOS, fragt die App gar nicht. Bleibt die Meldung des Systems: nur, wenn kein Fenster eine bereite Oberfläche hat (alle laden gerade neu oder sind abgestürzt). Eine Frage ohne Antwort wäre dort schlimmer als eine fremd aussehende.

Weiterhin als Meldung des Systems, Kandidaten für später: der Fehler nach „N laufende beenden“ (`quit.ts`), „Über Minimap“ (`menu.ts`), Hinweise ohne offenes Fenster (`window-notice.ts`), die abgestürzte Ansicht (`windows.ts`; dort gibt es keine Oberfläche mehr) und die Rückfrage vor dem Öffnen einer Programmdatei (`explorer/open-entry.ts`).

Entschieden am 8. Dezember 2026 (app-rahmen/27).
