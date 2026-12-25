# 30: Der Autopilot läuft im Kern; `minimap autopilot` startet ihn oder verbindet sich

**What to build:** Der Autopilot je Ordner nutzt das Session-Register des Kerns statt eines eigenen Prozesses, und `minimap autopilot <Ordner>` startet den Kern oder schaltet den Autopiloten in einem laufenden Kern ein.

**Type:** task

**Blocked by:** sessions/73, sessions/74, agenten-zugriff/33, agenten-zugriff/66

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 5 · Entscheidungen 73, 98, 105, 143, 285, 286

**Anforderungen:** A1, A9, A25

Im ersten Inkrement bleibt `minimap autopilot`, wie er ist (E14, agenten-zugriff/32). Die Sperre je Ordner wirkt nach Pull Request #333 auch in `src/main/workflows/triggers/`; dieses Ticket baut auf dessen Stand.

**Wartet auf:** Pull Request #333 (Autopiloten) in `main` (E143)

## Abnahmekriterien

- [ ] Der Autopilot führt seine Sessions über das Register; einen eigenen Prozess mit eigenem Register und die Sperre je Ordner gibt es nicht mehr.
  - Prüfung: standard · Die bestehenden Tests des Autopiloten laufen gegen den Kern · manual
- [ ] Ohne laufenden Kern startet `minimap autopilot <Ordner>` ihn im Vordergrund wie `minimap serve --folder <Ordner>` und schaltet den Autopiloten ein. Läuft schon ein Kern, schaltet der Befehl ihn dort für den Ordner ein und meldet das als Wort.
  - Prüfung: standard · E2E beider Wege gegen ein eigenes Profil · manual
- [ ] Nach einem Neustart beginnt der Autopilot erst, wenn der Abgleich aus sessions/74 für seinen Ordner fertig ist (E105).
  - Prüfung: critical · Test: offener Eintrag `unclear`, kein neuer Start · manual
- [ ] Ausgabe und Exitcodes des Befehls bleiben, wie ADR `0030-minimap-ohne-fenster` sie nennt; jede Abweichung steht in einem Nachtrag zum ADR.
  - Prüfung: review · Vergleich mit dem ADR · manual
- [ ] Ein eingeschalteter Autopilot, der gerade nichts startet, hält den Kern nicht: `minimap stop`, das erste Strg+C und das geschlossene Terminal beenden ihn dann, auch nach `minimap autopilot <Ordner>` (E285). Eine Session, die er gestartet hat und die läuft, hält ihn wie jede andere (E263). ADR `0059-kern-ohne-fenster-mit-lokaler-tuer` nennt beides.
  - Prüfung: critical · Test je Weg mit eingeschaltetem Autopiloten, ohne und mit laufender Session; Nachtrag im Diff · manual
- [ ] Als root unter Linux startet `minimap autopilot <Ordner>` keinen Kern und legt nichts an: Der Befehl antwortet mit demselben geschlossenen Grund, Exitcode und Satz wie `minimap serve` (E286, agenten-zugriff/66). Der Vergleich mit ADR `0030-minimap-ohne-fenster` nennt das als Abweichung.
  - Prüfung: critical · Test mit root als eingesetzter Angabe: kein Start, Grund, Exitcode und Wortlaut gleich `serve` · manual

## Comments

- 2026-12-25 (Entscheidung des Nutzers, `autopilot-haelt-kern`): E285. Vorletztes Kriterium neu, die übrigen unverändert: Sonst liefe Minimap unbemerkt weiter, nur weil irgendwo ein Autopilot an ist.
- 2026-12-25 (Entscheidung des Nutzers, `serve-als-root`): E286 gilt für Minimap ohne Fenster insgesamt, also auch für den Start über `minimap autopilot`. Letztes Kriterium neu; dazu blockiert von agenten-zugriff/66, das den Grund anlegt.
