# 66: Eine Unterhaltung umzubenennen hält Minimap an

**What to build:** Trägt die Datei einer Unterhaltung ein tief verschachteltes fremdes Feld, hält Minimap beim Umbenennen, Archivieren oder Wiederöffnen für Sekunden an und lehnt die Änderung dann als zu groß ab.

**Type:** bug

**Status:** needs-triage

## Was passiert

Trägt die Datei einer Unterhaltung ein tief verschachteltes fremdes Feld, hält Minimap beim Umbenennen, Archivieren oder Wiederöffnen für Sekunden an und lehnt die Änderung dann als zu groß ab.

Es braucht eine präparierte `thread.md` unter `.minimap/chats/`, etwa aus einem fremden Klon, und einen Klick. Das Lesen dauert weniger als 0,1 Sekunden und nimmt die Datei an, denn fremde Felder sind erlaubt. Die Datei bleibt unverändert, aber die Unterhaltung lässt sich nie umbenennen oder archivieren, und jeder Versuch hält alle Fenster an.

Ursache: `updateThreadMetadata` in `src/main/agent-inbox/thread-writer.ts` schreibt für ein einzelnes Feld das ganze YAML-Dokument neu. `yaml` rückt jede Zeile nach ihrer Tiefe ein, die Ausgabe wächst mit Tiefe mal Zeilen. `fits` prüft die Größe erst, wenn der Text schon gebaut ist.

## Was passieren sollte

Eine fremde Datei darf den Hauptprozess nicht anhalten, auch nicht beim Schreiben. Titel und Zustand einer lesbaren Unterhaltung lassen sich ändern, ohne den Rest neu zu schreiben.

## Schritte zum Nachstellen

1. In der `thread.md` einer Unterhaltung ein Feld `fremd:` ergänzen: 500-mal `[`, danach 18.000 Zeilen ` #`, eine `1` und 500-mal `]` (56.000 Zeichen, unter der Grenze von 65.536 Bytes).
2. Die Unterhaltung in Minimap umbenennen.
3. Der Hauptprozess steht rund 6 Sekunden, danach kommt `too-large`.

## Abnahmekriterien

- [ ] Ein Test stellt den Fehler nach (vor dem Fix rot) und ist nach dem Fix grün; die Schritte oben zeigen ihn nicht mehr.
  - Prüfung: standard · Test über `createInboxThreadWriter` · manual
- [ ] Für jede Unterhaltung, die Minimap beim Lesen annimmt, ist Umbenennen, Archivieren und Wiederöffnen in höchstens 0,5 Sekunden fertig oder mit einem Grund abgelehnt.
  - Prüfung: review · Zeittest an der Grenze von 65.536 Bytes über tiefe Listen und Schlüssel, Leer- und Kommentarzeilen und viele Schlüssel · manual
- [ ] Was Minimap schreibt, liegt unter der Grenze, die beim Lesen gilt; bei einer Ablehnung bleibt die Datei bytegleich.
  - Prüfung: standard · Test knapp unter und über der Grenze · manual
- [ ] Fremde Felder, Kommentare und der Text der Unterhaltung bleiben erhalten, wie heute.
  - Prüfung: standard · `tests/unit/main/agent-inbox/thread-writer.test.ts` unverändert grün · manual

## Comments

25.12.2026 · Aus dem Review des Umbaus der Zielarchitektur, dort Befund KIT-24 (P1). Der Fehler steckt schon in `main` (nachgestellt auf `b26e44f0d`) und bekommt nach Entscheidung E279 ein eigenes Ticket. Im Umbau (PR #369) ist die Behebung unter dieser Kennung vorgesehen und stand am 25.12.2026 dort noch auf „offen“; vor eigener Arbeit dort nachsehen, damit sie nicht doppelt entsteht. Die Freigabe des Tickets bleibt beim Nutzer.

25.12.2026 · Selbst nachgemessen mit nachgebautem Dateiport: 56.197 Zeichen, Lesen 0,04 s, Umbenennen 6,5 s, dann `too-large`, nichts geschrieben. Gleiche Ursache: [reliability/17](../../reliability/issues/17-design-und-environment-schreiben-haelt-minimap-an.md) und [design-studio/41](../../design-studio/issues/41-rueckmeldung-speichern-haelt-minimap-an.md).
