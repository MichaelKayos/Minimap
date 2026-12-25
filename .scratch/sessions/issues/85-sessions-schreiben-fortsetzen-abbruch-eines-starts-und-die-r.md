# 85: Sessions schreiben: Fortsetzen, Abbruch eines Starts und die Routen des Fensters

**What to build:** Das Fenster startet, beendet und benennt Sessions über dieselben Handler wie jeder andere Aufrufer; Fortsetzen ist `sessions.start` mit der Kennung der Session.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, workflow-board/68, 84, 73

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 75, 76, 92, 100, 114, 115, 146, 97, 107

**Anforderungen:** A2, A4, A11, A24

Einträge (9): `sessions.resume`, `sessions.stop`, `sessions.rename`, `native.rename`, `native.open`, `native.resume`, `native.close`, `newSession.start`, `newSession.cancel`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/b-sessions.md), Gruppe SS1. `sessions.start`, `end` und `rename` baut 73. Dieses Ticket baut nur den Rest: Fortsetzen, das Argument für eine laufende Session, den Abbruch und die Routen des Fensters auf diesen Handlern (`native.open`, `native.rename`, `native.close` und `newSession.start` fallen auf sie). Als Strom antwortet der Fortschritt (`sessions.progress`). Der Zweig `terminal` mit `connection` von `newSession.start` (Start-Terminal im Fenster) und das Anhängen nach dem Fortsetzen (`terminal.attach`) bleiben beim Fenster. Ohne `request` nimmt `newSession.start` die gemerkte Wahl, mit `request` merkt sich die App die Wahl. Den direkten Start (`shell.startAgent`) bauen 76 und 79.

**Wartet auf:** Pull Request #333 (Autopiloten) in `main` (E143; #358 ist seit dem 24. Dezember in `main`): #333 baut in `src/main/sessions/resume.ts` das Fortsetzen einer gestoppten Hintergrund-Session mit Auftrag (`resumeWithPrompt`), der Handler hinter `sessions.start` mit Kennung; #358 zieht `startNative` nach `src/main/sessions/start-native.ts`.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation verlangt `control` im Ordner der Wirkung; ein Fehler antwortet mit einem geschlossenen Grund, und nichts bleibt halb geschrieben.
  - Prüfung: critical · Test je Art von Aufrufer; Test mit einem Abbruch mitten im Schreiben · manual
- [ ] Was heute nur als Ereignis antwortet, antwortet als Ergebnis oder als Strom mit Momentaufnahme; ein Paar aus Beobachten und Abbestellen wird ein Strom.
  - Prüfung: standard · Test je betroffener Operation · manual
- [ ] `sessions.start` nimmt die Kennung einer Session und setzt sie fort (E114): `sessions.resume` und `native.resume` fallen darauf. Läuft die Session schon irgendwo, antwortet der Aufruf mit einem geschlossenen Grund (`elsewhere`), und kein zweiter Prozess startet.
  - Prüfung: critical · Test je Art: beendete Session fortsetzen; laufende Session wird abgewiesen · manual
- [ ] `sessions.end` nimmt ein Argument „auch eine laufende beenden“; ohne es antwortet sie für eine laufende Session mit einem geschlossenen Grund. Die Rückfrage (`sessions.stop-question`, `sessions.answerStop`) bleibt beim Fenster, das danach mit dem Argument ruft.
  - Prüfung: critical · Test mit und ohne Argument; die bestehenden Tests der Rückfrage laufen · manual
- [ ] Eine Terminal-Session benennt nur das Fenster um, weil die Route `/rename` in das laufende Terminal tippt (E115): `minimap-agent` und `external` bekommen dort `not-owner`; eine native Session benennt jeder Aufrufer mit `control` um. Ein laufendes `sessions.start` lässt sich abbrechen, danach bleibt keine Session und keine Reservierung; `newSession.cancel` wird kein eigener Eintrag.
  - Prüfung: critical · Test je Art von Aufrufer und Session; Test: Abbruch während des Starts · manual

## Comments
