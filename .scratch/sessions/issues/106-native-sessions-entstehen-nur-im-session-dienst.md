# 106: Native Sessions entstehen nur im Session-Dienst

**What to build:** Jede native Session legt derselbe Weg im Session-Dienst an, gleich ob sie aus dem Fenster, vom Handy, aus CLI oder MCP, aus einer Abzweigung, Übergabe, Unter-Session, Post, Automation oder einem Workflow kommt.

**Type:** task

**Blocked by:** 105

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 5, [Paket 20](../../architecture/pakete/20-session-kern-zielbild.md) Schritt 2 · Entscheidungen 367, 381, 383

**Anforderungen:** A3, A9, A24

Heute legen neun Stellen native Sessions an: über `open` oder `openLinked` in `src/main/sessions/native-sessions.ts` und danach jede mit eigenem Aufräumen. `session-start.ts`, `workflow-native-delivery.ts` und `catalog-session-commands.ts` schließen und löschen eine leere Session selbst, `native-team.ts` merkt sich stattdessen einen Fehler am Verweis.

`open`, `fork` und `openLinked` werden Helfer des Dienstes. Das Fenster ruft ihn über `sessions.start` (Art `owner`). Der leere Chat beim Öffnen bleibt bis 112 möglich, geht aber schon durch den Dienst.

Den Ablauf eines Starts beschreibt der Entwurf [Session-Dienst](../../architecture/specs/session-dienst.md). Umgestellt wird je Aufrufer in einem eigenen Commit, und der alte Weg geht im selben Commit: zuerst Handy und Katalog, die schon hinter dem Tor liegen, dann das Fenster, dann die Starts aus dem Kern. Der Grund eines gescheiterten Kindes steht heute am leeren Kind (`parentLink.failure`) und geht künftig an den Aufrufer; die Teamansicht ist darauf zu prüfen.

## Abnahmekriterien

- [ ] Der Dienst hat einen Weg „nativ anlegen“ mit Ordner, Anbieter und Konto, Herkunft, optionalem Verweis und optionalem Auftrag. `openBound` ruft nur noch er.
  - Prüfung: critical · Die Einträge zu nativen Starts in der Liste aus 103 sind weg; Regeltest · manual
- [ ] Das Aufräumen steht einmal: Nimmt der Anbieter den Auftrag sicher nicht an, bleibt keine Session, kein Eintrag und kein Gespräch bei ihm. Ist der Ausgang ungewiss, bleibt die Session.
  - Prüfung: critical · Test je Aufrufer mit sicherer Ablehnung, mit Fehler nach der Übergabe und mit gescheitertem Speichern · manual
- [ ] Der Eintrag „starting“ ist mit Ergebnis gespeichert (`commit`, 105), bevor etwas an den Anbieter geht; scheitert das, startet nichts. Neben den Zeilen steht je Lauf Prozessnummer und Startzeit, wie bei `turnOwners`, unter eigenem Schlüssel; `format` bleibt 1.
  - Prüfung: critical · Test mit gescheitertem Speichern; Test: Beleg nach Neustart lesbar, ältere App bewahrt ihn · manual
- [ ] Der Schreiber ist vor dem ersten `await` reserviert. Zwei gleichzeitige Starts mit derselben Anfragekennung ergeben eine Session.
  - Prüfung: critical · Test mit zwei gleichzeitigen Aufrufen je Gesicht · manual
- [ ] Wer den Ordner teilen darf, bleibt je Aufrufer wie heute: nur eine Handlung am Fenster (`attended`).
  - Prüfung: critical · Test je Aufrufer mit belegtem Ordner · manual
- [ ] Fenster kann, was der alte Weg konnte: Ordner teilen, Anhänge, Arbeitsstand und Blick des Fensters.
  - Prüfung: critical · Test je Punkt, alter und neuer Weg verglichen · manual
- [ ] Handy kann, was der alte Weg konnte: Rechte des Geräts bis kurz vor der Übergabe, Profil („Nur lesen“, „Mit Freigabe“, E329), der genannte Branch nach einem gescheiterten Start und das Wiedererkennen eines Aufrufs (`alreadyStarted`).
  - Prüfung: critical · Bestehende Tests unter `tests/unit/main/device-sessions/` laufen; Test über die Art `device` · manual
- [ ] Katalog kann, was der alte Weg konnte: `source`, Worktree, Pull Request und das Wiedererkennen eines Aufrufs (`previous`). Das Feld aus 104 ersetzt `catalogStart`, das heute beim Ende verloren geht.
  - Prüfung: critical · Test je Punkt über CLI und MCP, auch nach dem Ende der Session · manual
- [ ] Starts aus dem Kern (Abzweigung, Übergabe, Unter-Session, Post, Automation, Workflow) können, was der alte Weg konnte: Verweis (`parentLink`) und gleiches Konto. Scheitert der Start, bekommt der Aufrufer den Grund, und die Teamansicht zeigt ihn weiter.
  - Prüfung: critical · Test je Aufrufer; Test der Teamansicht · manual
- [ ] Für den Nutzer ändert sich nichts.
  - Prüfung: standard · Betroffene E2E-Journeys · manual

## Comments

- 2027-01-02 · In Fork #30 gebaut (`94bdcda451`). Über #32 in #30. `native-opening.ts` reserviert das Schreibrecht vor dem ersten Warten und meldet den Start vor `provider.open` an. `remote-control/session-start.test.ts` (26) und `catalog-session-commands.test.ts` (17) bestanden, einschließlich gleichzeitiger Wiederholungen und Kontoprüfung. Offen bleibt der Vergleich der Fensterabläufe mit Anhängen, geteiltem Ordner und Arbeitsstand sowie der internen Startwege bei Abbruch. Der Nachweis der grünen PR-CI für diesen Stand steht aus.
