# 79: `sessions.start` startet eine direkte Terminal-Session ohne Fenster

**What to build:** Der Start einer direkten Terminal-Session öffnet die PTY im Kern statt an der Seite eines Fensters; damit startet sie jeder Aufrufer mit `control`, auch ohne Fenster, und `no-window` entfällt für diesen Start.

**Type:** task

**Blocked by:** 76, 77, agenten-zugriff/47

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 5 · Entscheidungen 92, 100, 117, 177

**Anforderungen:** A4, A8, A11, A24

E117: „Solange die PTY an der Seite des Fensters hängt, antwortet `sessions.start` für Terminal-Sessions ohne Fenster mit `no-window`.“ Mit 77 hängt sie nicht mehr dort. System-Shells bleiben beim Fenster (Nebenfrage T1 der [Einordnung](../../architecture/research/einordnung/b-terminal-shell.md)); wer ohne Fenster die Sperre des PTY-Helfers aufhebt, ist nicht entschieden (Nebenfrage T2), darum antwortet der Start dann nur mit einem Grund.

**Baut auf:** Pull Request #358 (Remote Control), seit dem 24. Dezember in `main`

## Abnahmekriterien

- [ ] `sessions.start` öffnet die PTY einer direkten Terminal-Session im Kern (77) für jeden Aufrufer mit `control`, mit und ohne Fenster; der Grund `no-window` aus 76 entfällt für diesen Start.
  - Prüfung: standard · Test im Zusammenbau ohne Fenster, je Art von Aufrufer · manual
- [ ] Der Start aus dem Fenster (`shell.startAgent`) geht denselben Weg: erst der Start im Kern, dann hängt sich das Fenster an. Für den Nutzer ändert sich nichts.
  - Prüfung: standard · Bestehende E2E des Starts laufen; die betroffenen E2E-Journeys · manual
- [ ] Terminal-Sessions bleiben uneingeschränkt (A8): Befehlszeile, Umgebungsvariablen und Art des Prozessbaums sind dieselben wie beim Start aus dem Fenster; kein Schalter begrenzt Werkzeuge, Rechte oder MCP der CLI. Ohne Fenster startet die PTY mit 100 mal 30 Zeichen wie heute, bis ein Fenster seine Größe meldet.
  - Prüfung: critical · Test vergleicht den `PtySpawnRequest` mit und ohne Fenster · manual
- [ ] Nie zwei Schreiber: Der Start reserviert den Schreiber im Register vor dem ersten `await`. Ein Aufrufer, der nicht `owner` ist, teilt den Ordner nie mit einem anderen Schreiber (`attended: false`); ein zweiter Start in denselben Ordner antwortet mit einem geschlossenen Grund.
  - Prüfung: critical · Test mit zwei gleichzeitigen Starts · manual
- [ ] Kein Aufrufer außer dem Fenster schreibt danach in die laufende Session (E92): Der erste Prompt ist ein Argument des Starts, weitere Eingabe gibt es nur aus einem angehängten Fenster.
  - Prüfung: critical · Test je Art von Aufrufer: kein Weg in die PTY · manual
- [ ] Ist der PTY-Helfer unter Windows gesperrt (`restartBlocked`), antwortet `sessions.start` mit einem geschlossenen Grund, und nichts startet. Die Sperre hebt weiter nur „Neu verbinden“ im Fenster auf (`terminal.reconnect`).
  - Prüfung: standard · Test mit gesperrtem Helfer aus `tests/fakes/` · manual
- [ ] Ohne Fenster: eine direkte Terminal-Session starten, in `sessions.list` sehen, mit `sessions.end` beenden; danach lebt kein Prozess von ihr.
  - Prüfung: standard · E2E gegen `minimap serve --folder` mit dem Fake-Anbieter; die betroffenen E2E-Journeys · manual

## Comments
