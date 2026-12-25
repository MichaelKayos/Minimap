# 41: Eine Rückmeldung zu speichern hält Minimap an und macht sie unlesbar

**What to build:** Trägt eine Rückmeldung unter `.minimap/studio/notes/` ein tief verschachteltes fremdes Feld, hält Minimap beim Ändern für Sekunden an. Danach ist die Datei so groß, dass Minimap die Rückmeldung nicht mehr lesen kann.

**Type:** bug

**Status:** needs-triage

## Was passiert

Trägt eine Rückmeldung unter `.minimap/studio/notes/` ein tief verschachteltes fremdes Feld, hält Minimap beim Ändern für Sekunden an. Danach ist die Datei so groß, dass Minimap die Rückmeldung nicht mehr lesen kann.

Es braucht eine präparierte Datei, etwa aus einem fremden Klon, und einen Klick, etwa auf „Erledigen“. Das Lesen dauert weniger als 0,1 Sekunden und nimmt die Datei an, denn fremde Felder sind erlaubt. Das Speichern meldet Erfolg.

Ursache: `patchNoteText` in `src/main/studio/note-file.ts` schreibt das ganze YAML-Dokument mit `toString` neu. `yaml` rückt jede Zeile nach ihrer Tiefe ein, die Ausgabe wächst mit Tiefe mal Zeilen. Danach prüft `readsValid` nur die Felder, nicht die Größe, und liest den riesigen Text dafür noch einmal.

## Was passieren sollte

Eine fremde Datei darf den Hauptprozess nicht anhalten, auch nicht beim Schreiben. Minimap schreibt nie eine Rückmeldung, die es danach selbst nicht mehr liest.

## Schritte zum Nachstellen

1. In einer gültigen Rückmeldung ein Feld `fremd:` ergänzen: 500-mal `[`, danach 10.000 Zeilen ` #`, eine `1` und 500-mal `]`.
2. In Minimap ihren Status ändern. Der Hauptprozess steht rund 4 Sekunden, das Speichern meldet Erfolg.
3. Die Datei ist 21 MB groß; der nächste Leseversuch endet mit `too-large`.

## Abnahmekriterien

- [ ] Ein Test stellt den Fehler nach (vor dem Fix rot) und ist nach dem Fix grün; die Schritte oben zeigen ihn nicht mehr.
  - Prüfung: standard · Test über `changeNote` · manual
- [ ] Jede Rückmeldung, die Minimap beim Lesen annimmt, ändert es in höchstens 0,5 Sekunden oder lehnt sie mit einem Grund ab, bei jeder Art von Änderung (Kommentar, Status, neu zugeordnete Ziele).
  - Prüfung: review · Zeittest an der Größengrenze über tiefe Listen und Schlüssel, Leer- und Kommentarzeilen und viele Schlüssel · manual
- [ ] Was Minimap schreibt, liegt unter der Grenze, die beim Lesen gilt. Sonst bleibt die alte Datei unverändert, und der Nutzer sieht den Grund.
  - Prüfung: review · Test knapp unter und über der Grenze · manual
- [ ] Fremde Felder, Kommentare und Zeilenenden bleiben erhalten, wie heute.
  - Prüfung: standard · `tests/unit/main/studio/note-file.test.ts` unverändert grün · manual

## Comments

25.12.2026 · Aus dem Review des Umbaus der Zielarchitektur, dort Befund KIT-23 (P1). Der Fehler steckt schon in `main` (nachgestellt auf `b26e44f0d`) und bekommt nach Entscheidung E279 ein eigenes Ticket. Im Umbau (PR #369) ist die Behebung unter dieser Kennung vorgesehen und stand am 25.12.2026 dort noch auf „offen“; vor eigener Arbeit dort nachsehen, damit sie nicht doppelt entsteht. Die Freigabe des Tickets bleibt beim Nutzer.

25.12.2026 · Selbst nachgemessen über den echten Dateiadapter: 31.209 Zeichen, 3,8 s Stillstand, `ok`, danach 21.003.215 Bytes und `too-large`. Mit 56.208 Zeichen 7,3 s, mit 750 Ebenen 16,6 s. Der Befund sah am Ende `invalid-fields`; mit Kommentarzeilen wird die Datei geschrieben. Gleiche Ursache: [reliability/17](../../reliability/issues/17-design-und-environment-schreiben-haelt-minimap-an.md) und [agent-inbox/66](../../agent-inbox/issues/66-unterhaltung-umbenennen-haelt-minimap-an.md).
