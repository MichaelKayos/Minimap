# 17: DESIGN.md umbenennen und ENVIRONMENT.md speichern hält Minimap an

**What to build:** Trägt eine `DESIGN.md` oder `ENVIRONMENT.md` einen tief verschachtelten Kopf, hält Minimap beim Importieren, Duplizieren oder Speichern für Sekunden an. Danach ist die `ENVIRONMENT.md` 21 Millionen Zeichen groß, und Minimap kann sie nicht mehr lesen.

**Type:** bug

**Status:** needs-triage

## Was passiert

Trägt eine `DESIGN.md` oder `ENVIRONMENT.md` einen tief verschachtelten Kopf, hält Minimap beim Importieren, Duplizieren oder Speichern für Sekunden an. Danach ist die `ENVIRONMENT.md` 21 Millionen Zeichen groß, und Minimap kann sie nicht mehr lesen.

Es braucht eine präparierte Datei, etwa aus einem fremden Klon, und einen Klick. Das Lesen selbst dauert weniger als 0,1 Sekunden und nimmt die Datei an. Schon die Vorschau der Änderungen an `ENVIRONMENT.md` rechnet den ganzen neuen Text.

Ursache: `renamedDocument` in `src/main/studio/design-system-text.ts` und `editedYaml` in `src/shared/environment-file/edit.ts` schreiben das ganze YAML-Dokument mit `toString` neu, auch wenn sich nur ein Feld ändert. `yaml` rückt dabei jede Zeile nach ihrer Tiefe ein, die Ausgabe wächst mit Tiefe mal Zeilen. Vor dem Schreiben prüft niemand die Größe, obwohl beim Lesen eine Grenze gilt (512.000 Bytes und 32 KB Kopf).

## Was passieren sollte

Eine fremde Datei darf den Hauptprozess nicht anhalten, auch nicht beim Schreiben. Minimap schreibt nie eine Datei, die es danach selbst nicht mehr liest.

## Schritte zum Nachstellen

1. Eine `ENVIRONMENT.md` mit `version: 1` und einem Feld `fremd:` anlegen: 500-mal `[`, danach 10.000 Zeilen ` #`, eine `1` und 500-mal `]` (31.000 Zeichen).
2. In Minimap den Namen des Projekts setzen und speichern. Der Hauptprozess steht rund 3,5 Sekunden, das Speichern meldet Erfolg.
3. Die Datei ist 21 MB groß; der nächste Leseversuch endet mit `too-large`.
4. Eine `DESIGN.md` mit demselben Feld, 60.000 Zeichen und ohne `name` als Designsystem importieren: 7 Sekunden, mit 750 Ebenen 16.

## Abnahmekriterien

- [ ] Ein Test stellt den Fehler nach (vor dem Fix rot) und ist nach dem Fix grün; die Schritte oben zeigen ihn nicht mehr.
  - Prüfung: standard · Test mit beiden Dateien · manual
- [ ] Jede Datei, die Minimap beim Lesen annimmt, schreibt es in höchstens 0,5 Sekunden zurück oder lehnt sie mit einem Grund ab: beim Importieren und Duplizieren einer `DESIGN.md`, bei Vorschau und Speichern der `ENVIRONMENT.md`.
  - Prüfung: review · Zeittest an der Größengrenze über tiefe Listen und Schlüssel, Leer- und Kommentarzeilen und viele Schlüssel · manual
- [ ] Was Minimap schreibt, liegt unter der Grenze, die beim Lesen derselben Datei gilt, und liest sich danach wieder. Sonst bleibt die alte Datei unverändert, und der Nutzer sieht den Grund.
  - Prüfung: review · Test für beide Dateien knapp unter und über der Grenze · manual
- [ ] Unbekannte Felder, Kommentare, Reihenfolge, BOM und Zeilenenden bleiben erhalten, wie heute.
  - Prüfung: standard · Vorhandene Tests beider Dateien unverändert grün · manual

## Comments

25.12.2026 · Aus dem Review des Umbaus der Zielarchitektur, dort Befund KIT-15 (Rest, P1). Der Fehler steckt schon in `main` (nachgestellt auf `b26e44f0d`) und bekommt nach Entscheidung E279 ein eigenes Ticket. Im Umbau (PR #369) ist die Behebung unter dieser Kennung vorgesehen und stand am 25.12.2026 dort noch auf „offen“; vor eigener Arbeit dort nachsehen, damit sie nicht doppelt entsteht. Die Freigabe des Tickets bleibt beim Nutzer.

25.12.2026 · Selbst nachgemessen über den echten Dateiadapter: `ENVIRONMENT.md` mit 31.030 Zeichen, 3,5 s Stillstand, `ok`, danach 21.003.040 Bytes und `too-large`. Der Befund nennt, das Ergebnis werde verworfen; auf `main` wird es geschrieben. `renameDesignText`: 56.025 Zeichen und 500 Ebenen 6,8 s, 61.526 Zeichen und 750 Ebenen 15,6 s, Ausgabe 62 Mio. Zeichen. Gleiche Ursache in anderen Dateien: [design-studio/41](../../design-studio/issues/41-rueckmeldung-speichern-haelt-minimap-an.md) und [agent-inbox/66](../../agent-inbox/issues/66-unterhaltung-umbenennen-haelt-minimap-an.md); eine gemeinsame Behebung bietet sich an.
