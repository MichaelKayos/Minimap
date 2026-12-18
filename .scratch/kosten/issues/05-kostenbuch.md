# 05: Lokales Kostenbuch

**What to build:** Minimap hält die Summen je Session in einem lokalen Kostenbuch fest. Die Zahlen bleiben, wenn Claude Code alte Transkripte löscht, und die App muss beim Start nicht alles neu lesen.

**Type:** task

**Blocked by:** 02

**Status:** needs-triage

## Abnahmekriterien

- [ ] Je Umgebung eine Datei im Benutzerdatenordner. Sie hält je Session die Summen aus 02 (je Modell, je Art, je Tag), den Stand des Lesens (Datei, Größe, Position) und die zuletzt bekannten Tickets.
- [ ] Ein Transkript, das verschwindet, lässt seine Summen im Kostenbuch stehen, mit der Markierung „Transkript gelöscht“. Ein Transkript, das wieder erscheint oder wächst, wird ab der gespeicherten Stelle weitergelesen.
- [ ] Beim Öffnen des Ordners liest Minimap nur, was seit dem letzten Stand dazugekommen ist. Wie lange der erste volle Lauf über alle Transkripte dauert, ist gemessen und unter Comments vermerkt.
- [ ] Geschrieben wird atomar über den gemeinsamen Textschreiber (vgl. `architecture/25`), in einem versionierten Format. Eine kaputte Datei wird neu aufgebaut, soweit die Transkripte noch da sind, und es gibt einen Hinweis.
- [ ] Unit-Tests für Weiterlesen, gelöschte Transkripte und kaputte Dateien.

## Comments
